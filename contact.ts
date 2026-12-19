// Satu sumber email kontak. Sebelumnya ada dua kolom terpisah (Profil -> socialLinks.email untuk ikon Hero/Footer,
// About -> personalDetails.email untuk teks About/Contact/CV/chat AI), sehingga mengubah satu tidak mengubah yang lain.
import type { PortfolioData } from './portfolio';

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Email yang dipakai di seluruh tampilan publik: kolom Profil dulu, jika kosong pakai kolom About. */
export function resolveContactEmail(data: PortfolioData): string {
  return clean(data.profile?.socialLinks?.email) || clean(data.about?.personalDetails?.email);
}

/** Set email di KEDUA kolom sekaligus (dipakai Admin agar keduanya selalu sama). */
export function setContactEmail(data: PortfolioData, email: string): PortfolioData {
  return {
    ...data,
    profile: { ...data.profile, socialLinks: { ...data.profile.socialLinks, email } },
    about: { ...data.about, personalDetails: { ...data.about.personalDetails, email } }
  };
}

/** True jika kedua kolom terisi tetapi berbeda (data lama yang belum disamakan). */
export function emailsDiffer(data: PortfolioData): boolean {
  const a = clean(data.profile?.socialLinks?.email);
  const b = clean(data.about?.personalDetails?.email);
  return a !== '' && b !== '' && a.toLowerCase() !== b.toLowerCase();
}
