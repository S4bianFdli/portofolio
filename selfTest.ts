// Tes menyeluruh alur Admin: menjalankan langkah yang sama seperti saat tombol di Admin diklik dan melaporkan
// langkah mana yang gagal beserta alasannya. Hanya mengirim teks contoh; tidak mengubah data apa pun.

export interface StepResult {
  name: string;
  ok: boolean;
  detail: string;
  ms: number;
}

export interface SelfTestUser {
  email: string | null;
  getIdToken: () => Promise<string>;
}

export interface SelfTestDeps {
  getUser: () => SelfTestUser | null;
  readTranslations: () => Promise<unknown>;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

const short = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n)}...` : s).replace(/\s+/g, ' ');

export async function runAdminSelfTest(deps: SelfTestDeps): Promise<StepResult[]> {
  const doFetch = deps.fetchImpl ?? fetch;
  const now = deps.now ?? (() => Date.now());
  const results: StepResult[] = [];
  let token = '';

  const step = async (name: string, fn: () => Promise<string>): Promise<boolean> => {
    const t0 = now();
    try {
      const detail = await fn();
      const ms = now() - t0;
      results.push({ name, ok: true, detail: ms > 15_000 ? `${detail} (LAMBAT: endpoint AI sedang padat)` : detail, ms });
      return true;
    } catch (err) {
      results.push({ name, ok: false, detail: err instanceof Error ? err.message : String(err), ms: now() - t0 });
      return false;
    }
  };
  const skip = (name: string, why: string) => results.push({ name, ok: false, detail: `Dilewati: ${why}`, ms: 0 });

  async function call(path: string, body: unknown, auth: boolean): Promise<{ res: Response; json: any }> {
    let res: Response;
    try {
      res = await doFetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body)
      });
    } catch {
      throw new Error(`Tidak bisa menghubungi ${path} (koneksi/jaringan).`);
    }
    const text = await res.clone().text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* bukan JSON */
    }
    if (!res.ok) {
      if (json === null && /<html|<!doctype/i.test(text)) {
        throw new Error(`HTTP ${res.status}: ${path} membalas HTML, artinya function tidak berjalan atau rute salah.`);
      }
      throw new Error(`HTTP ${res.status}: ${json?.message || json?.error || '(tanpa pesan)'}${json?.detail ? ` - ${json.detail}` : ''}`);
    }
    return { res, json };
  }

  const user = deps.getUser();
  const loggedIn = await step('1. Login Firebase di browser', async () => {
    if (!user) throw new Error('Belum login Firebase (Google Sign-In). Keluar lalu login ulang dengan akun admin.');
    return `Masuk sebagai ${user.email || '(tanpa email)'}`;
  });

  const hasToken = loggedIn
    ? await step('2. Token login', async () => {
        token = await user!.getIdToken();
        if (!token) throw new Error('Token kosong.');
        return 'Token didapat';
      })
    : false;
  if (!loggedIn) skip('2. Token login', 'butuh login');

  if (hasToken) {
    await step('3. Izin upload (/api/upload-sign)', async () => {
      const { json } = await call('/api/upload-sign', { folder: 'cv', resourceType: 'image' }, true);
      if (!json?.signature || !json?.cloudName) throw new Error('Balasan tidak berisi signature/cloudName.');
      return 'Izin upload diberikan (tanda tangan dibuat)';
    });
    await step('4. Bantu tulis AI (/api/ai-admin)', async () => {
      const { json } = await call('/api/ai-admin', { action: 'write', mode: 'polish', kind: 'generic', text: 'halo, saya developer web' }, true);
      if (!json?.text) throw new Error('AI tidak mengembalikan teks.');
      return `Balasan: "${short(json.text)}"${json.model ? ` [model: ${json.model}]` : ''}`;
    });
    await step('5. Terjemahan AI (/api/ai-admin)', async () => {
      const { json } = await call('/api/ai-admin', { action: 'translate', texts: { 'selftest.a': 'Halo dunia' } }, true);
      const out = json?.translations?.['selftest.a'];
      if (!out) throw new Error('AI tidak mengembalikan terjemahan (coba lagi).');
      return `"Halo dunia" -> "${short(out)}"${json.model ? ` [model: ${json.model}]` : ''}`;
    });
  } else {
    skip('3. Izin upload (/api/upload-sign)', 'butuh login');
    skip('4. Bantu tulis AI (/api/ai-admin)', 'butuh login');
    skip('5. Terjemahan AI (/api/ai-admin)', 'butuh login');
  }

  await step('6. Asisten AI pengunjung (/api/assistant)', async () => {
    const { json } = await call('/api/assistant', { message: 'halo', lang: 'id', stream: false }, false);
    const reply = String(json?.reply || json?.fallback || '');
    if (!reply) throw new Error('Tidak ada balasan.');
    if (/^Silakan tinjau informasi/.test(reply)) throw new Error('Function jalan tetapi NVIDIA_API_KEY tidak terbaca (balasan generik).');
    return `Balasan: "${short(reply)}"${json?.model ? ` [model: ${json.model}]` : ''}`;
  });

  await step('7. Streaming jawaban AI', async () => {
    const t0 = now();
    const { res } = await call('/api/assistant', { message: 'sebutkan satu kata sapaan', lang: 'id', stream: true }, false);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/plain')) throw new Error(`Bukan stream teks (content-type: ${type || 'kosong'}).`);
    if (!res.body) throw new Error('Respons tidak punya body stream.');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let chunks = 0;
    let first = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks += 1;
      if (chunks === 1) first = now() - t0;
      text += decoder.decode(value, { stream: true });
    }
    if (!text.trim()) throw new Error('Stream selesai tanpa teks.');
    const model = res.headers.get('x-nim-model');
    return `${chunks} potongan, potongan pertama ${first} ms: "${short(text, 50)}"${model ? ` [model: ${model}]` : ''}`;
  });

  await step('8. Aturan Firestore: koleksi translations', async () => {
    try {
      await deps.readTranslations();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/permission|insufficient/i.test(msg)) throw new Error('Ditolak Firestore. Deploy rules terbaru: firebase deploy --only firestore:rules');
      throw new Error(`Gagal membaca: ${msg}`);
    }
    return 'Koleksi translations bisa dibaca';
  });

  return results;
}

export function formatReport(results: StepResult[], when: string, host: string): string {
  const lines = results.map((r) => `${r.ok ? 'OK  ' : 'GAGAL'} ${r.name} - ${r.detail}${r.ms ? ` (${r.ms} ms)` : ''}`);
  return [`Tes menyeluruh Admin - ${host} - ${when}`, ...lines].join('\n');
}
