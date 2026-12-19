// Klien untuk /api/ai-admin (khusus admin). Pesan error dari server ditampilkan apa adanya.
import { auth } from './firebase';

export type WriteMode = 'polish' | 'shorten' | 'expand' | 'draft';
export type WriteKind = 'bio' | 'about' | 'experience' | 'project-short' | 'project-full' | 'seo' | 'generic';

async function callAiAdmin<T>(payload: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai Admin (Google Sign-In) dulu.');
  const idToken = await user.getIdToken();

  let res: Response;
  try {
    res = await fetch('/api/ai-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('Tidak dapat menghubungi server (/api/ai-admin). Periksa koneksi internet.');
  }
  if (res.status === 404) {
    throw new Error('Endpoint /api/ai-admin tidak ditemukan. Jalankan lewat `npm run dev` atau deploy ke Vercel.');
  }
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    /* bukan JSON */
  }
  if (!res.ok) throw new Error(`${body?.message || `Permintaan AI gagal (HTTP ${res.status}).`} (Diagnosis: buka /api/health)`);
  return body as T;
}

export async function aiWrite(text: string, mode: WriteMode, kind: WriteKind, context?: string): Promise<string> {
  const out = await callAiAdmin<{ text: string }>({ action: 'write', text, mode, kind, context });
  return out.text;
}

export async function aiTranslate(texts: Record<string, string>): Promise<{ translations: Record<string, string>; missing: string[] }> {
  return callAiAdmin({ action: 'translate', texts });
}
