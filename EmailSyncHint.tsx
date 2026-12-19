import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { PortfolioData } from './portfolio';
import { emailsDiffer, setContactEmail } from './contact';

interface Props {
  data: PortfolioData;
  setData: (d: PortfolioData) => void;
}

/** Keterangan di bawah kolom Email + peringatan jika email di Profil dan About berbeda (data lama). */
export const EmailSyncHint: React.FC<Props> = ({ data, setData }) => {
  const profileEmail = (data.profile.socialLinks?.email || '').trim();
  const aboutEmail = (data.about.personalDetails.email || '').trim();
  return (
    <div className="mt-1.5 space-y-1.5">
      <p className="text-[11px] text-neutral-500">
        Satu email untuk semua: ikon di Hero &amp; Footer, teks di About &amp; Contact, CV, dan chat AI. Mengubahnya di sini atau di tab lain otomatis sama.
      </p>
      {emailsDiffer(data) && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] space-y-2">
          <p className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Email di Profil (<b>{profileEmail}</b>) dan di About (<b>{aboutEmail}</b>) berbeda. Situs memakai email Profil. Pilih satu agar sama:
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setData(setContactEmail(data, profileEmail))} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold cursor-pointer">
              Pakai email Profil
            </button>
            <button type="button" onClick={() => setData(setContactEmail(data, aboutEmail))} className="px-2.5 py-1 rounded-lg border border-amber-600 font-bold cursor-pointer">
              Pakai email About
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
