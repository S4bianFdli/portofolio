// Vercel Function: /api/upload-sign
//  - GET  : cek konfigurasi server (hanya menampilkan true/false, tidak pernah nilai rahasia)
//  - POST : beri tanda tangan upload Cloudinary HANYA untuk admin yang login Firebase
// API secret Cloudinary tidak pernah keluar dari server.
import { createHash } from 'node:crypto';

const ALLOWED_FOLDERS = ['projects', 'certificates', 'cv', 'avatars'];
const ALLOWED_RESOURCES = ['image', 'video'];
const REQUIRED_ENV = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'FIREBASE_API_KEY'];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

type Verdict = { ok: true } | { ok: false; status: number; error: string; message: string };

async function checkAdmin(idToken: string, origin: string): Promise<Verdict> {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) {
    return { ok: false, status: 500, error: 'server_config', message: 'FIREBASE_API_KEY belum diisi di server.' };
  }

  let res: Response;
  try {
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      // Referer dikirim supaya key yang dibatasi "HTTP referrer" tetap bisa dipakai dari server.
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
      return {
        ok: false,
        status: 502,
        error: 'api_key_rejected',
        message: `Google menolak FIREBASE_API_KEY di server (${detail}). Cek nilainya dan pembatasan key di Google Cloud Console → Credentials.`,
      };
    }
    return { ok: false, status: 401, error: 'invalid_token', message: 'Sesi login tidak valid atau kedaluwarsa. Keluar, lalu login ulang.' };
  }

  const data: any = await res.json();
  const user = data?.users?.[0];
  if (!user) {
    return { ok: false, status: 401, error: 'invalid_token', message: 'Akun login tidak ditemukan. Keluar, lalu login ulang.' };
  }
  if (user.emailVerified !== true) {
    return { ok: false, status: 403, error: 'email_not_verified', message: 'Email akun login belum terverifikasi.' };
  }
  const adminEmail = (process.env.ADMIN_EMAIL || 'ynnzstore@gmail.com').toLowerCase();
  if (String(user.email || '').toLowerCase() !== adminEmail) {
    return {
      ok: false,
      status: 403,
      error: 'not_admin',
      message: `Akun ${user.email || '(tanpa email)'} bukan admin. Login memakai akun admin yang terdaftar.`,
    };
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

export async function GET(): Promise<Response> {
  const configured: Record<string, boolean> = {};
  for (const name of REQUIRED_ENV) configured[name] = Boolean(process.env[name]);
  const missing = REQUIRED_ENV.filter((n) => !configured[n]);
  return json({ ok: missing.length === 0, configured, missing });
}

export async function POST(request: Request): Promise<Response> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return json({ error: 'not_configured', message: 'Cloudinary belum dikonfigurasi di server (isi CLOUDINARY_* di environment lalu redeploy).' }, 503);
  }

  const auth = request.headers.get('authorization') || '';
  const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!idToken) return json({ error: 'unauthorized', message: 'Token login tidak ada. Login sebagai Admin dulu.' }, 401);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request', message: 'Body harus JSON.' }, 400);
  }
  const folder = String(body?.folder || '');
  const resourceType = String(body?.resourceType || 'image');
  if (!ALLOWED_FOLDERS.includes(folder) || !ALLOWED_RESOURCES.includes(resourceType)) {
    return json({ error: 'bad_request', message: 'Folder atau tipe file tidak valid.' }, 400);
  }

  try {
    const verdict = await checkAdmin(idToken, originOf(request));
    if (!verdict.ok) return json({ error: verdict.error, message: verdict.message }, verdict.status);
  } catch (err) {
    console.error('upload-sign verify error:', err);
    return json({ error: 'server_error', message: 'Gagal memverifikasi admin (kesalahan server).' }, 500);
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cloudFolder = `portfolio/${folder}`;
  const signature = signParams({ folder: cloudFolder, timestamp }, apiSecret);
  return json({ cloudName, apiKey, timestamp, folder: cloudFolder, signature, resourceType });
}
