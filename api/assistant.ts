// Vercel Function: POST /api/assistant
// Asisten AI portofolio memakai NVIDIA NIM (OpenAI-compatible). Key hanya ada di server.

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 15;
const hits = new Map<string, { count: number; resetAt: number }>();

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  return (xff ? xff.split(',')[0].trim() : req.headers.get('x-real-ip')) || 'unknown';
}

// Rate limit best-effort per instance. Untuk batas yang ketat, pakai Vercel Firewall (Rate Limiting).
function retryAfterSeconds(ip: string): number {
  const now = Date.now();
  if (hits.size > 1000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return 0;
  }
  entry.count += 1;
  return entry.count > RATE_MAX ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}

// >>> NIM-MODEL-RESOLVER (blok ini identik di api/assistant.ts, api/ai-admin.ts, api/health.ts; ubah di ketiganya sekaligus)
// Model gratis NVIDIA bisa dihentikan sewaktu-waktu (mis. meta/llama-3.1-8b-instruct berakhir 2026-08-26) dan endpoint gratis
// bersifat antrean bersama sehingga kecepatannya naik-turun. Jika NVIDIA_MODEL kosong (atau model itu mati/lambat), server
// memilih model chat yang HIDUP dan PALING CEPAT dari daftar /models berdasarkan uji kecil, lalu meng-cache-nya 10 menit.
const NIM_MODEL_CACHE_MS = 10 * 60_000;
const NIM_BAD_MS = 10 * 60_000;
let nimModelCache: { id: string; ms: number; at: number } | null = null;
const nimBad = new Map<string, number>();
const NIM_NOT_CHAT = /(embed|rerank|guard|safety|reward|parse|vlm|vision|clip|ocr|retriev|riva|speech|tts|asr|image|video|diffusion|flux|sdxl|bge|e5-|code|coder|math|translate|topic-control|jailbreak|pii|reason|r1\b|qwq|thinking|ultra|405b|253b|340b)/i;
const NIM_CHATTY = /(instruct|chat|-it\b|nemotron|llama|mistral|gemma|qwen|phi|granite)/i;
// Hanya untuk pengujian: skala semua batas waktu (mis. 0.01).
const nimMs = (ms: number): number => Math.max(5, Math.round(ms * (Number(process.env.NIM_TIMEOUT_SCALE) || 1)));

function nimBase(): string {
  return (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
}

function markNimBad(id: string): void {
  nimBad.set(id, Date.now() + NIM_BAD_MS);
  if (nimModelCache?.id === id) nimModelCache = null;
}

function isNimBad(id: string): boolean {
  const until = nimBad.get(id);
  if (!until) return false;
  if (until <= Date.now()) {
    nimBad.delete(id);
    return false;
  }
  return true;
}

/** Urutkan id model: hanya yang tampak seperti model chat umum; utamakan keluarga populer dan ukuran 7-14B (ringan & cepat). */
function rankChatModels(ids: string[]): string[] {
  const family = (id: string): number => {
    if (/^meta\//i.test(id)) return 30;
    if (/^mistralai\//i.test(id)) return 25;
    if (/^google\/gemma/i.test(id)) return 25;
    if (/^qwen\//i.test(id)) return 20;
    if (/^microsoft\/phi/i.test(id)) return 15;
    if (/^(ibm|nvidia)\//i.test(id)) return 10;
    return 0;
  };
  const size = (id: string): number => {
    const m = /(\d+(?:\.\d+)?)b\b/i.exec(id);
    if (!m) return 5;
    const n = parseFloat(m[1]);
    if (n >= 7 && n <= 14) return 25;
    if (n >= 3 && n < 7) return 15;
    if (n > 14 && n <= 40) return 15;
    if (n > 40 && n <= 80) return 5;
    return 0;
  };
  return [...new Set(ids)]
    .filter((id) => NIM_CHATTY.test(id) && !NIM_NOT_CHAT.test(id))
    .map((id) => ({ id, score: family(id) + size(id) + (/instruct/i.test(id) ? 5 : 0) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map((x) => x.id);
}

/** Uji kecil (menghasilkan beberapa token) sekaligus mengukur kecepatan respons. */
async function nimProbe(model: string, apiKey: string): Promise<{ status: 'ok' | 'gone' | 'auth' | 'busy' | 'error'; ms: number }> {
  const t0 = Date.now();
  const done = (status: 'ok' | 'gone' | 'auth' | 'busy' | 'error') => ({ status, ms: Date.now() - t0 });
  try {
    const res = await fetch(`${nimBase()}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Balas satu kata: halo' }], max_tokens: 8, stream: false }),
      signal: AbortSignal.timeout(nimMs(7_000)),
    });
    if (res.ok) {
      await res.text().catch(() => '');
      return done('ok');
    }
    if (res.status === 404 || res.status === 410) return done('gone');
    if (res.status === 401 || res.status === 403) return done('auth');
    if (res.status === 429) return done('busy');
    return done('error');
  } catch {
    return done('error');
  }
}

async function discoverNimModel(force = false): Promise<string> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) throw new Error('NVIDIA_API_KEY belum diisi di server.');
  if (!force && nimModelCache && Date.now() - nimModelCache.at < NIM_MODEL_CACHE_MS) return nimModelCache.id;

  const res = await fetch(`${nimBase()}/models`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(nimMs(8_000)) });
  if (res.status === 401 || res.status === 403) throw new Error('NVIDIA menolak API key (HTTP 401/403).');
  if (!res.ok) throw new Error(`Gagal mengambil daftar model NVIDIA (HTTP ${res.status}).`);
  const data: any = await res.json();
  const ids: string[] = (Array.isArray(data?.data) ? data.data : []).map((m: any) => String(m?.id || '')).filter(Boolean);
  const ranked = rankChatModels(ids).filter((id) => !isNimBad(id));

  for (let i = 0; i < ranked.length && i < 12; i += 6) {
    const group = ranked.slice(i, i + 6);
    const results = await Promise.all(group.map((m) => nimProbe(m, apiKey)));
    if (results.some((r) => r.status === 'auth')) throw new Error('NVIDIA menolak API key (HTTP 401/403).');
    const alive = group
      .map((id, k) => ({ id, status: results[k].status, ms: results[k].ms }))
      .filter((x) => x.status === 'ok' || x.status === 'busy')
      .sort((a, b) => Number(a.status === 'busy') - Number(b.status === 'busy') || a.ms - b.ms);
    if (alive.length > 0) {
      nimModelCache = { id: alive[0].id, ms: alive[0].ms, at: Date.now() };
      return alive[0].id;
    }
  }
  throw new Error('Tidak ada model chat NVIDIA yang bisa dipakai saat ini. Isi NVIDIA_MODEL manual dengan model yang statusnya Available di build.nvidia.com.');
}
// <<< NIM-MODEL-RESOLVER

// >>> NIM-CHAT (blok ini identik di api/assistant.ts dan api/ai-admin.ts; membutuhkan NIM-MODEL-RESOLVER)
/**
 * Panggil chat/completions NVIDIA dengan batas waktu per percobaan. Jika model hilang (404/410), error server (5xx),
 * atau terlalu lambat (timeout), model itu dihindari 10 menit dan server mencoba satu model pengganti yang lebih cepat.
 * headerMs = batas menunggu respons mulai datang; totalMs = batas total termasuk isi stream.
 */
async function nimChat(
  payload: Record<string, unknown>,
  limits: { headerMs: number; totalMs: number },
): Promise<{ res: Response; model: string }> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) throw new Error('NVIDIA_API_KEY belum diisi di server.');
  const started = Date.now();

  const post = (model: string, headerMs: number, totalMs: number): Promise<Response> => {
    const ctrl = new AbortController();
    const headerTimer = setTimeout(() => ctrl.abort(), nimMs(headerMs));
    const totalTimer: any = setTimeout(() => ctrl.abort(), nimMs(totalMs));
    totalTimer.unref?.();
    return fetch(`${nimBase()}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ ...payload, ...(typeof payload.max_tokens === 'number' ? { max_tokens: Math.max(1, Math.floor(payload.max_tokens)) } : {}), model }),
      signal: ctrl.signal,
    }).then(
      (res) => {
        clearTimeout(headerTimer);
        return res;
      },
      (err) => {
        clearTimeout(headerTimer);
        clearTimeout(totalTimer);
        throw err;
      },
    );
  };

  const configured = (process.env.NVIDIA_MODEL || '').trim();
  let first: string;
  if (configured && !isNimBad(configured)) {
    first = configured;
  } else {
    try {
      first = await discoverNimModel();
    } catch (err) {
      // Pencarian model pengganti gagal: kalau ada model pilihan di env, tetap coba itu daripada gagal total.
      if (!configured) throw err;
      first = configured;
    }
  }

  let failure = '';
  try {
    const res = await post(first, limits.headerMs, limits.totalMs);
    if (res.ok || res.status === 429 || res.status === 401 || res.status === 403 || res.status === 400) return { res, model: first };
    failure = `HTTP ${res.status}`;
  } catch {
    failure = 'timeout atau koneksi putus';
  }

  // Model pertama tidak bisa dipakai: hindari, cari yang lain, coba sekali lagi jika waktu masih cukup.
  markNimBad(first);
  const elapsed = Date.now() - started;
  const remaining = nimMs(limits.totalMs) - elapsed;
  if (remaining < nimMs(8_000)) throw new Error(`Model ${first} bermasalah (${failure}) dan waktu habis untuk mencoba model lain.`);
  let next: string;
  try {
    next = await discoverNimModel(true);
  } catch (err) {
    throw new Error(`Model ${first} bermasalah (${failure}); ${err instanceof Error ? err.message : 'model pengganti tidak ditemukan'}`);
  }
  console.warn(`Model NVIDIA ${first} bermasalah (${failure}); beralih ke ${next}`);
  const left = Math.max(nimMs(6_000), nimMs(limits.totalMs) - (Date.now() - started));
  const leftUnscaled = Math.round(left / (Number(process.env.NIM_TIMEOUT_SCALE) || 1));
  try {
    return { res: await post(next, leftUnscaled, leftUnscaled), model: next };
  } catch {
    markNimBad(next);
    throw new Error(`Model ${first} (${failure}) dan model pengganti ${next} sama-sama tidak merespons tepat waktu. Endpoint AI gratis sedang padat; coba lagi sebentar atau ganti penyedia (lihat README).`);
  }
}
// <<< NIM-CHAT

const EMPTY_REPLY = 'Maaf, saya tidak dapat memproses jawaban saat ini.';

// Ubah stream SSE NVIDIA NIM (format OpenAI) menjadi stream teks polos berisi potongan jawaban saja.
function streamFromNim(upstream: Response, model: string): Response {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body!.getReader();
  let buffer = '';
  let emitted = false;

  const extract = (lines: string[]): string => {
    let out = '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const delta = JSON.parse(payload)?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string') out += delta;
      } catch {
        /* abaikan baris yang bukan JSON */
      }
    }
    return out;
  };

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            const rest = extract(buffer.split('\n'));
            if (rest) {
              emitted = true;
              controller.enqueue(encoder.encode(rest));
            }
            if (!emitted) controller.enqueue(encoder.encode(EMPTY_REPLY));
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          const out = extract(lines);
          if (out) {
            emitted = true;
            controller.enqueue(encoder.encode(out));
            return;
          }
        }
      } catch (err) {
        console.error('assistant stream error:', err);
        try {
          if (!emitted) controller.enqueue(encoder.encode(EMPTY_REPLY));
          controller.close();
        } catch {
          /* stream sudah ditutup */
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
      'X-NIM-Model': model,
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const retry = retryAfterSeconds(clientIp(request));
  if (retry > 0) {
    return json(
      { error: 'Too many requests', fallback: 'Terlalu banyak permintaan. Coba lagi sebentar lagi ya.' },
      429,
      { 'Retry-After': String(retry) },
    );
  }

  try {
    const raw = await request.text();
    if (raw.length > 100_000) return json({ error: 'Payload too large' }, 413);

    let body: any;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }

    const { message, history = [], portfolioContext, stream: wantStream = false, lang } = body ?? {};
    if (!message || typeof message !== 'string') return json({ error: 'Message is required' }, 400);
    if (message.length > 1000) return json({ error: 'Message too long' }, 400);

    const contextPrompt =
      (typeof portfolioContext === 'string' ? portfolioContext.slice(0, 8000) : '') ||
      'Database portofolio saat ini masih kosong dan belum diisi melalui Admin Dashboard.';

    const systemInstruction = `Anda adalah asisten AI resmi untuk website portofolio ini.
Gaya bicara: Ramah, santun, natural, profesional, ringkas, dan to the point.
Bahasa jawaban: ${lang === 'en' ? 'English' : 'Indonesia'} secara default, tetapi jika pengunjung jelas menulis dalam bahasa lain, jawab dalam bahasa pengunjung.
Format: boleh memakai markdown ringan (**tebal**, daftar dengan tanda -) bila membantu; hindari tabel dan judul besar.
Tugas Anda:
1. Menjawab pertanyaan pengunjung HANYA berdasarkan konteks portofolio berikut. Jangan mengarang proyek, nama, email, atau keahlian yang tidak tercantum dalam konteks.
2. Jika suatu bagian masih "Belum diisi" atau kosong, beri tahu dengan jujur bahwa data tersebut belum ditambahkan oleh pemilik portofolio di Admin Dashboard.
3. Konteks Portofolio Saat Ini:
${contextPrompt}
`;

    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      return json({
        reply: 'Silakan tinjau informasi langsung pada halaman portofolio atau kirim pesan melalui formulir Contact Me.',
      });
    }


    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: systemInstruction },
    ];
    if (Array.isArray(history)) {
      for (const item of history.slice(-6)) {
        if (!item || typeof item.text !== 'string') continue;
        messages.push({ role: item.role === 'user' ? 'user' : 'assistant', content: item.text.slice(0, 1000) });
      }
    }
    messages.push({ role: 'user', content: message });

    // Jawaban chat dibuat ringkas (max_tokens 600) supaya cepat selesai di endpoint gratis yang antreannya bersama.
    const { res: nimRes, model: usedModel } = await nimChat(
      { messages, temperature: 0.5, max_tokens: 600, stream: wantStream === true },
      wantStream === true ? { headerMs: 12_000, totalMs: 52_000 } : { headerMs: 22_000, totalMs: 50_000 },
    );

    if (!nimRes.ok) {
      const errText = await nimRes.text().catch(() => '');
      throw new Error(`NVIDIA NIM ${nimRes.status}: ${errText.slice(0, 300)}`);
    }

    if (wantStream === true && nimRes.body) return streamFromNim(nimRes, usedModel);

    const data: any = await nimRes.json();
    const reply = data?.choices?.[0]?.message?.content?.trim() || EMPTY_REPLY;
    return json({ reply, model: usedModel });
  } catch (err) {
    console.error('Error in /api/assistant:', err);
    return json(
      {
        error: 'Terjadi kendala pada asisten AI',
        fallback: 'Maaf, asisten sedang tidak dapat memproses permintaan. Silakan kirim pesan lewat formulir Contact Me.',
        detail: (err instanceof Error ? err.message : 'kesalahan tak dikenal').slice(0, 240),
      },
      500,
    );
  }
}
