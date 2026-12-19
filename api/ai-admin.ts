// Vercel Function: POST /api/ai-admin  (khusus admin yang login Firebase)
//  - action "write"     : bantu menulis/merapikan teks portofolio
//  - action "translate" : terjemahkan banyak teks sekaligus (ID -> EN) dan balas sebagai JSON
// NOTE: pengecekan admin di bawah sama dengan api/upload-sign.ts (sengaja diduplikasi agar tiap function berdiri sendiri).

const MAX_TEXT = 4000;
const MAX_ITEMS = 30;
const MAX_TOTAL_CHARS = 12_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const hits = new Map<string, { count: number; resetAt: number }>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function limited(ip: string): number {
  const now = Date.now();
  if (hits.size > 500) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  const e = hits.get(ip);
  if (!e || e.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return 0;
  }
  e.count += 1;
  return e.count > RATE_MAX ? Math.ceil((e.resetAt - now) / 1000) : 0;
}

type Verdict = { ok: true } | { ok: false; status: number; error: string; message: string };

async function checkAdmin(idToken: string, origin: string): Promise<Verdict> {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) return { ok: false, status: 500, error: 'server_config', message: 'FIREBASE_API_KEY belum diisi di server.' };

  let res: Response;
  try {
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: `${origin}/` },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { ok: false, status: 502, error: 'verify_unreachable', message: 'Server tidak bisa menghubungi Google untuk verifikasi login.' };
  }
  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    const detail = String(data?.error?.message || res.status);
    if (/api key|api_key|referer|referrer|blocked|permission|not valid/i.test(detail)) {
      return { ok: false, status: 502, error: 'api_key_rejected', message: `Google menolak FIREBASE_API_KEY di server (${detail}).` };
    }
    return { ok: false, status: 401, error: 'invalid_token', message: 'Sesi login tidak valid atau kedaluwarsa. Keluar, lalu login ulang.' };
  }
  const data: any = await res.json();
  const user = data?.users?.[0];
  if (!user) return { ok: false, status: 401, error: 'invalid_token', message: 'Akun login tidak ditemukan. Keluar, lalu login ulang.' };
  if (user.emailVerified !== true) return { ok: false, status: 403, error: 'email_not_verified', message: 'Email akun login belum terverifikasi.' };
  const adminEmail = (process.env.ADMIN_EMAIL || 'ynnzstore@gmail.com').toLowerCase();
  if (String(user.email || '').toLowerCase() !== adminEmail) {
    return { ok: false, status: 403, error: 'not_admin', message: `Akun ${user.email || '(tanpa email)'} bukan admin.` };
  }
  return { ok: true };
}

function originOf(request: Request): string {
  const origin = request.headers.get('origin');
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/+$/, '');
  const app = process.env.APP_URL;
  if (app && /^https?:\/\//.test(app)) return app.replace(/\/+$/, '');
  try {
    return new URL(request.url).origin;
  } catch {
    return 'https://localhost';
  }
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

async function chat(system: string, user: string, maxTokens: number, temperature: number): Promise<{ text: string; model: string }> {
  const { res, model } = await nimChat(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature,
      max_tokens: maxTokens,
      stream: false,
    },
    { headerMs: 22_000, totalMs: 52_000 },
  );
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`NVIDIA NIM ${res.status}: ${t.slice(0, 200)}`);
  }
  const data: any = await res.json();
  return { text: String(data?.choices?.[0]?.message?.content || '').trim(), model };
}

/** Perkiraan token keluaran dari panjang teks (Indonesia/Inggris ~ 3 karakter per token), dibatasi agar cepat selesai. */
const tokensFor = (chars: number, factor: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.ceil(Math.ceil(chars / 3) * factor + 60))); // HARUS bilangan bulat: NVIDIA menolak max_tokens desimal (HTTP 400)

const KIND_HINT: Record<string, string> = {
  bio: 'Ini bio singkat di bagian hero: 1-2 kalimat, maksimal sekitar 200 karakter.',
  about: 'Ini paragraf perkenalan diri di halaman About: 2-4 kalimat.',
  experience: 'Ini deskripsi pengalaman kerja: 2-3 kalimat yang menonjolkan tanggung jawab dan hasil.',
  'project-short': 'Ini deskripsi singkat proyek di kartu: maksimal sekitar 160 karakter.',
  'project-full': 'Ini deskripsi lengkap proyek: 1-2 paragraf pendek yang menjelaskan masalah, solusi, dan teknologinya.',
  seo: 'Ini meta description SEO: maksimal 160 karakter, informatif, tanpa tanda kutip.',
  generic: 'Ini teks untuk website portofolio profesional.',
};

const MODE_HINT: Record<string, string> = {
  polish: 'Perbaiki tata bahasa, ejaan, dan alur kalimat agar profesional dan enak dibaca. Panjang kira-kira sama.',
  shorten: 'Ringkas menjadi sekitar setengah panjang aslinya, pertahankan poin terpenting.',
  expand: 'Kembangkan sedikit (maksimal 50% lebih panjang) dengan memperjelas kalimat yang ada, TANPA menambah fakta baru.',
  draft: 'Teks di bawah berupa poin-poin kasar. Susun menjadi teks yang mengalir dan profesional, hanya dari poin yang diberikan.',
};

function cleanOutput(s: string): string {
  let t = s.trim();
  t = t.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/, '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith('“') && t.endsWith('”'))) t = t.slice(1, -1).trim();
  return t;
}

function extractJsonObject(s: string): Record<string, unknown> | null {
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(s.slice(start, end + 1));
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
  } catch {
    return null;
  }
}

async function doWrite(body: any): Promise<Response> {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return json({ error: 'bad_request', message: 'Teks kosong. Tulis dulu sesuatu (boleh poin-poin kasar).' }, 400);
  if (text.length > MAX_TEXT) return json({ error: 'bad_request', message: `Teks terlalu panjang (maks ${MAX_TEXT} karakter).` }, 400);
  const mode = MODE_HINT[body?.mode] ? body.mode : 'polish';
  const kind = KIND_HINT[body?.kind] ? body.kind : 'generic';
  const context = typeof body?.context === 'string' ? body.context.slice(0, 300) : '';

  const system = `Kamu editor tulisan untuk website portofolio developer.
Aturan:
- Balas HANYA dengan teks hasil akhir. Tanpa pembuka, penutup, penjelasan, tanda kutip pembungkus, atau markdown.
- Pertahankan semua fakta, angka, nama, dan istilah teknis. Jangan mengarang informasi, klaim, atau pencapaian baru.
- Gunakan bahasa yang sama dengan teks asli (Indonesia tetap Indonesia, Inggris tetap Inggris).
- ${KIND_HINT[kind]}
- Tugas: ${MODE_HINT[mode]}`;
  const user = `${context ? `Konteks: ${context}\n\n` : ''}Teks:\n${text}`;

  const factor = mode === 'expand' ? 1.7 : mode === 'shorten' ? 0.8 : 1.2;
  const result = await chat(system, user, tokensFor(text.length, factor, 120, 650), 0.5);
  const out = cleanOutput(result.text);
  if (!out) return json({ error: 'empty', message: 'AI tidak menghasilkan teks. Coba lagi.' }, 502);
  return json({ text: out, model: result.model });
}

async function doTranslate(body: any): Promise<Response> {
  const texts = body?.texts;
  if (!texts || typeof texts !== 'object' || Array.isArray(texts)) {
    return json({ error: 'bad_request', message: 'Field "texts" harus berupa objek {key: teks}.' }, 400);
  }
  const entries = Object.entries(texts as Record<string, unknown>).filter(
    ([k, v]) => typeof v === 'string' && (v as string).trim() && /^[A-Za-z0-9_.\-]{1,160}$/.test(k),
  ) as [string, string][];
  if (entries.length === 0) return json({ translations: {}, missing: [] });
  if (entries.length > MAX_ITEMS) return json({ error: 'bad_request', message: `Maksimal ${MAX_ITEMS} teks per permintaan.` }, 400);
  if (entries.some(([, v]) => v.length > MAX_TEXT)) return json({ error: 'bad_request', message: `Ada teks lebih dari ${MAX_TEXT} karakter.` }, 400);
  if (entries.reduce((n, [, v]) => n + v.length, 0) > MAX_TOTAL_CHARS) {
    return json({ error: 'bad_request', message: 'Total teks terlalu besar untuk satu permintaan.' }, 400);
  }

  const system = `You are a professional translator for a software developer's portfolio website.
Translate every value from Indonesian to natural, professional English. If a value is already English, keep it as is.
Keep proper nouns, product and brand names, technology names, URLs, numbers, and code unchanged.
Respond with ONLY one valid JSON object that has exactly the same keys as the input and string values. No commentary, no markdown fences.`;
  const totalChars = entries.reduce((n, [, v]) => n + v.length, 0);
  const result = await chat(system, JSON.stringify(Object.fromEntries(entries)), tokensFor(totalChars, 1.3, 200, 1800), 0.2);
  const obj = extractJsonObject(result.text);
  if (!obj) return json({ error: 'bad_output', message: 'AI tidak mengembalikan JSON yang valid. Coba lagi.' }, 502);

  const translations: Record<string, string> = {};
  const missing: string[] = [];
  for (const [k] of entries) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) translations[k] = v.trim();
    else missing.push(k);
  }
  return json({ translations, missing, model: result.model });
}

export async function POST(request: Request): Promise<Response> {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const retry = limited(ip);
  if (retry > 0) return json({ error: 'rate_limited', message: `Terlalu banyak permintaan. Coba lagi ${retry} detik lagi.` }, 429);

  if (!process.env.NVIDIA_API_KEY) {
    return json({ error: 'not_configured', message: 'NVIDIA_API_KEY belum diisi di server (isi lalu redeploy).' }, 503);
  }

  const auth = request.headers.get('authorization') || '';
  const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!idToken) return json({ error: 'unauthorized', message: 'Token login tidak ada. Login sebagai Admin dulu.' }, 401);

  let body: any;
  try {
    const raw = await request.text();
    if (raw.length > 60_000) return json({ error: 'bad_request', message: 'Permintaan terlalu besar.' }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'bad_request', message: 'Body harus JSON.' }, 400);
  }

  try {
    const verdict = await checkAdmin(idToken, originOf(request));
    if (!verdict.ok) return json({ error: verdict.error, message: verdict.message }, verdict.status);

    if (body?.action === 'write') return await doWrite(body);
    if (body?.action === 'translate') return await doTranslate(body);
    return json({ error: 'bad_request', message: 'Action tidak dikenal.' }, 400);
  } catch (err) {
    console.error('ai-admin error:', err);
    const msg = err instanceof Error ? err.message : 'kesalahan server';
    return json({ error: 'server_error', message: `AI gagal memproses: ${msg}` }, 502);
  }
}
