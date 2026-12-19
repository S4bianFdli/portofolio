// Vercel Function: GET /api/health
// Mengetes langsung kunci NVIDIA, Firebase, dan Cloudinary ke layanannya dan menjelaskan mana yang bermasalah.
// Tidak pernah menampilkan nilai rahasia. Hasil di-cache 30 detik dan dibatasi per IP.

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 10;
const CACHE_MS = 30_000;
const hits = new Map<string, { count: number; resetAt: number }>();
let cache: { at: number; origin: string; body: HealthBody } | null = null;

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}
interface HealthBody {
  ok: boolean;
  checks: Check[];
  deploy: { environment: string; commit: string };
  checkedAt: string;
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

/** Nilai env yang mencurigakan: kutip di awal/akhir, spasi/baris baru di tepi. Penyebab umum "sudah diisi tapi tetap gagal". */
function shape(name: string): 'missing' | 'suspicious' | 'ok' {
  const v = process.env[name];
  if (v === undefined || v === '') return 'missing';
  if (v !== v.trim() || /^["'`]|["'`]$/.test(v.trim()) || /[\r\n]/.test(v)) return 'suspicious';
  return 'ok';
}

function envProblem(names: string[]): string | null {
  const missing = names.filter((n) => shape(n) === 'missing');
  if (missing.length) return `${missing.join(', ')} belum diisi di environment (atau belum di-redeploy setelah diisi).`;
  const odd = names.filter((n) => shape(n) === 'suspicious');
  if (odd.length) return `${odd.join(', ')} mengandung tanda kutip, spasi, atau baris baru di awal/akhir. Di Vercel isi nilainya TANPA tanda kutip dan tanpa spasi lalu Redeploy.`;
  return null;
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

async function checkNvidia(): Promise<Check> {
  const name = 'NVIDIA NIM (asisten AI & Bantu tulis)';
  const problem = envProblem(['NVIDIA_API_KEY']);
  if (problem) return { name, ok: false, detail: problem };
  const apiKey = process.env.NVIDIA_API_KEY!;
  const configured = (process.env.NVIDIA_MODEL || '').trim();
  try {
    if (configured) {
      const r = await nimProbe(configured, apiKey);
      if (r.status === 'ok') return { name, ok: true, detail: `Key valid, model "${configured}" merespons dalam ${r.ms} ms (uji kecil).${r.ms > 6000 ? ' Lambat! Pertimbangkan mengosongkan NVIDIA_MODEL agar server memilih yang tercepat.' : ''}` };
      if (r.status === 'busy') return { name, ok: true, detail: `Key valid, model "${configured}" ada, tetapi sedang kena batas request (429). Coba lagi sebentar.` };
      if (r.status === 'auth') return { name, ok: false, detail: 'Key ditolak (HTTP 401/403). Buat key baru di build.nvidia.com lalu isi NVIDIA_API_KEY.' };
      if (r.status === 'gone') {
        markNimBad(configured); // jangan pilih model yang sudah mati sebagai pengganti
        let alt: string;
        try {
          alt = await discoverNimModel(true);
        } catch (err) {
          return {
            name,
            ok: false,
            detail: `Model "${configured}" sudah tidak tersedia (dihentikan NVIDIA) dan model pengganti belum ditemukan: ${err instanceof Error ? err.message : 'gagal mencari model'} Hapus NVIDIA_MODEL atau isi dengan model yang berstatus Available di build.nvidia.com.`,
          };
        }
        return {
          name,
          ok: true,
          detail: `Model "${configured}" sudah tidak tersedia (dihentikan NVIDIA). Aplikasi otomatis memakai "${alt}". Sebaiknya hapus NVIDIA_MODEL di environment (atau ganti ke "${alt}") lalu Redeploy.`,
        };
      }
      return { name, ok: false, detail: `Model "${configured}" tidak bisa dites dalam 7 detik (lambat/timeout atau error NVIDIA). Coba buka halaman ini lagi; kalau tetap begitu, kosongkan NVIDIA_MODEL.` };
    }
    const auto = await discoverNimModel(true);
    const ms = nimModelCache?.ms ?? 0;
    return { name, ok: true, detail: `Key valid. NVIDIA_MODEL kosong, jadi dipilih model tercepat saat ini: "${auto}" (uji kecil ${ms} ms).${ms > 6000 ? ' Semua model sedang lambat: antrean endpoint gratis NVIDIA padat.' : ''}` };
  } catch (err) {
    return { name, ok: false, detail: err instanceof Error ? err.message : 'Tidak bisa menghubungi NVIDIA (timeout/jaringan).' };
  }
}

async function checkFirebase(origin: string): Promise<Check> {
  const name = 'Firebase (verifikasi admin)';
  const problem = envProblem(['FIREBASE_API_KEY']);
  if (problem) return { name, ok: false, detail: problem };
  try {
    // Token palsu sengaja: kalau key diterima, Google membalas "token tidak valid" (itu pertanda key-nya sehat).
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(process.env.FIREBASE_API_KEY!)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: `${origin}/` },
      body: JSON.stringify({ idToken: 'health-check' }),
      signal: AbortSignal.timeout(9_000),
    });
    const data: any = await res.json().catch(() => ({}));
    const msg = String(data?.error?.message || '');
    if (/INVALID_ID_TOKEN|MISSING_ID_TOKEN|INVALID_ARGUMENT : Invalid JWT|TOKEN_EXPIRED|CREDENTIAL_TOO_OLD/i.test(msg)) {
      return { name, ok: true, detail: 'Key diterima Google dan bisa dipakai untuk verifikasi login.' };
    }
    if (/api key not valid|API_KEY_INVALID/i.test(msg)) return { name, ok: false, detail: 'Google bilang API key tidak valid. Salin ulang "apiKey" dari firebase-applet-config.json (awalan AIza).' };
    if (/referer|referrer/i.test(msg)) return { name, ok: false, detail: `Key dibatasi HTTP referrer dan menolak server (${msg}). Google Cloud Console → APIs & Services → Credentials → pilih key → Application restrictions: None (atau tambahkan domain situs).` };
    if (/has not been used|disabled|SERVICE_DISABLED/i.test(msg)) return { name, ok: false, detail: 'Identity Toolkit API belum aktif di project Google Cloud Firebase kamu. Aktifkan di APIs & Services → Library.' };
    if (/blocked|permission/i.test(msg)) return { name, ok: false, detail: `Key tidak boleh memakai Identity Toolkit API (${msg}). Di Credentials → API restrictions, izinkan "Identity Toolkit API".` };
    return { name, ok: false, detail: `Respons tak terduga dari Google (HTTP ${res.status}${msg ? `: ${msg}` : ''}).` };
  } catch {
    return { name, ok: false, detail: 'Tidak bisa menghubungi Google (timeout/jaringan).' };
  }
}

async function checkCloudinary(): Promise<Check> {
  const name = 'Cloudinary (upload gambar/PDF/video)';
  const problem = envProblem(['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']);
  if (problem) return { name, ok: false, detail: problem };
  try {
    const basic = btoa(`${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(process.env.CLOUDINARY_CLOUD_NAME!)}/ping`, {
      headers: { Authorization: `Basic ${basic}` },
      signal: AbortSignal.timeout(9_000),
    });
    if (res.ok) return { name, ok: true, detail: 'Cloud name, API key, dan API secret valid.' };
    const data: any = await res.json().catch(() => ({}));
    const msg = String(data?.error?.message || `HTTP ${res.status}`);
    return { name, ok: false, detail: `Cloudinary menolak kredensial (${msg}). Cek CLOUDINARY_CLOUD_NAME, API key, dan secret di Settings → API Keys.` };
  } catch {
    return { name, ok: false, detail: 'Tidak bisa menghubungi Cloudinary (timeout/jaringan).' };
  }
}

/** Panggil rute function di deployment yang sama seperti browser memanggilnya, lalu nilai balasannya. */
async function selfCall(origin: string, path: string, init: RequestInit, timeoutMs: number): Promise<{ status: number; json: any; html: boolean; error?: string }> {
  try {
    const res = await fetch(`${origin}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* bukan JSON */
    }
    return { status: res.status, json, html: json === null && /<html|<!doctype/i.test(text) };
  } catch (err) {
    return { status: 0, json: null, html: false, error: err instanceof Error ? err.message : 'gagal' };
  }
}

const ROUTE_HINT = 'Kalau memakai domain preview *.vercel.app, pastikan Deployment Protection/Vercel Authentication tidak memblokir /api. Kalau di production, cek Vercel -> Project -> Logs.';

async function checkRoutes(origin: string): Promise<Check[]> {
  const json = { 'Content-Type': 'application/json' };
  const [assistant, sign, admin] = await Promise.all([
    selfCall(origin, '/api/assistant', { method: 'POST', headers: json, body: JSON.stringify({ message: 'ping', lang: 'id', stream: false }) }, 22_000),
    selfCall(origin, '/api/upload-sign', { method: 'GET' }, 10_000),
    selfCall(origin, '/api/ai-admin', { method: 'POST', headers: json, body: JSON.stringify({}) }, 10_000),
  ]);

  const checks: Check[] = [];
  const nameA = 'Rute /api/assistant (uji menyeluruh)';
  if (assistant.error) checks.push({ name: nameA, ok: false, detail: `Tidak bisa dipanggil: ${assistant.error}. ${ROUTE_HINT}` });
  else if (assistant.html) checks.push({ name: nameA, ok: false, detail: `Membalas HTML (HTTP ${assistant.status}), bukan JSON: function tidak berjalan atau diblokir. ${ROUTE_HINT}` });
  else if (assistant.status === 200 && typeof assistant.json?.reply === 'string') {
    const reply: string = assistant.json.reply;
    checks.push(/^Silakan tinjau informasi/.test(reply)
      ? { name: nameA, ok: false, detail: 'Function jalan, tetapi NVIDIA_API_KEY tidak terbaca di function ini (balasan generik). Pastikan variabel ada di environment Production lalu Redeploy.' }
      : { name: nameA, ok: true, detail: `Berjalan. Balasan uji: "${reply.slice(0, 80).replace(/\s+/g, ' ')}"` });
  } else if (assistant.status === 429) checks.push({ name: nameA, ok: true, detail: 'Function hidup (kena rate limit sementara).' });
  else checks.push({ name: nameA, ok: false, detail: `HTTP ${assistant.status}: ${String(assistant.json?.error || assistant.json?.message || 'balasan tak terduga')}. Detail ada di Vercel -> Logs ("Error in /api/assistant").` });

  const nameS = 'Rute /api/upload-sign';
  if (sign.error || sign.html || sign.status === 0) checks.push({ name: nameS, ok: false, detail: sign.error ? `Tidak bisa dipanggil: ${sign.error}. ${ROUTE_HINT}` : `Membalas HTML (HTTP ${sign.status}): function tidak berjalan. ${ROUTE_HINT}` });
  else if (sign.json && typeof sign.json.ok === 'boolean') checks.push({ name: nameS, ok: sign.json.ok, detail: sign.json.ok ? 'Berjalan dan semua environment upload terbaca.' : `Berjalan, tetapi env belum terbaca: ${(sign.json.missing || []).join(', ')}.` });
  else checks.push({ name: nameS, ok: false, detail: `HTTP ${sign.status}, balasan tak terduga.` });

  const nameM = 'Rute /api/ai-admin';
  if (admin.error || admin.html || admin.status === 0) checks.push({ name: nameM, ok: false, detail: admin.error ? `Tidak bisa dipanggil: ${admin.error}. ${ROUTE_HINT}` : `Membalas HTML (HTTP ${admin.status}): function tidak berjalan. ${ROUTE_HINT}` });
  else if (admin.json && typeof admin.json.error === 'string') checks.push({ name: nameM, ok: true, detail: `Berjalan (menolak permintaan tanpa login, seperti seharusnya: ${admin.json.error}).` });
  else checks.push({ name: nameM, ok: false, detail: `HTTP ${admin.status}, balasan tak terduga.` });
  return checks;
}

/** Hapus nilai rahasia (dan versi yang sudah di-trim/tanpa kutip) dari teks apa pun yang akan ditampilkan. */
function scrub(text: string): string {
  let out = text;
  for (const name of ['NVIDIA_API_KEY', 'FIREBASE_API_KEY', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
    const raw = process.env[name];
    if (!raw) continue;
    for (const variant of new Set([raw, raw.trim(), raw.trim().replace(/^["'`]+|["'`]+$/g, '')])) {
      if (variant.length >= 4) out = out.split(variant).join('***');
    }
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function renderHtml(b: HealthBody): string {
  const rows = b.checks
    .map((c) => `<tr><td>${c.ok ? '✅' : '❌'}</td><td><b>${esc(c.name)}</b><br><span>${esc(c.detail)}</span></td></tr>`)
    .join('');
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Cek koneksi layanan</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;color:#111}td{padding:.6rem .5rem;vertical-align:top;border-bottom:1px solid #ddd}span{color:#444;font-size:.9rem}small{color:#666}</style></head>
<body><h1>${b.ok ? '✅ Semua layanan siap' : '⚠️ Ada yang bermasalah'}</h1><table>${rows}</table>
<p><small>Deploy: ${esc(b.deploy.environment)} ${b.deploy.commit ? '· commit ' + esc(b.deploy.commit) : ''} · dicek ${esc(b.checkedAt)}</small></p></body></html>`;
}

export async function GET(request: Request): Promise<Response> {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const retry = limited(ip);
  if (retry > 0) return new Response(JSON.stringify({ error: 'rate_limited', message: `Coba lagi ${retry} detik lagi.` }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': String(retry) } });

  let origin = 'https://localhost';
  try {
    origin = request.headers.get('origin') || process.env.APP_URL || new URL(request.url).origin;
  } catch {
    /* pakai default */
  }
  origin = origin.replace(/\/+$/, '');

  const now = Date.now();
  let body: HealthBody;
  if (cache && now - cache.at < CACHE_MS && cache.origin === origin) {
    body = cache.body;
  } else {
    let selfOrigin = origin;
    try {
      selfOrigin = new URL(request.url).origin;
    } catch {
      /* pakai origin dari header */
    }
    const [firebase, cloudinary, nvidia, routes] = await Promise.all([checkFirebase(origin), checkCloudinary(), checkNvidia(), checkRoutes(selfOrigin)]);
    const checks = [firebase, cloudinary, nvidia, ...routes].map((c) => ({ ...c, detail: scrub(c.detail) }));
    body = {
      ok: checks.every((c) => c.ok),
      checks,
      deploy: { environment: process.env.VERCEL_ENV || 'lokal', commit: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) },
      checkedAt: new Date(now).toISOString(),
    };
    cache = { at: now, origin, body };
  }

  const wantsHtml = (request.headers.get('accept') || '').includes('text/html');
  return new Response(wantsHtml ? renderHtml(body) : JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': wantsHtml ? 'text/html; charset=utf-8' : 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}
