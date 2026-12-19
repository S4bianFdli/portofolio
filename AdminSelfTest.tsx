import React, { useState } from 'react';
import { Activity, Check, Copy, Loader2, X } from 'lucide-react';
import { auth, fetchTranslationBundle } from './firebase';
import { StepResult, formatReport, runAdminSelfTest } from './selfTest';

/** Kartu "Tes menyeluruh": menjalankan alur Admin yang sebenarnya dan menunjukkan langkah mana yang gagal. */
export const AdminSelfTest: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<StepResult[] | null>(null);
  const [copied, setCopied] = useState(false);

  const run = async () => {
    setRunning(true);
    setCopied(false);
    setResults(null);
    try {
      setResults(
        await runAdminSelfTest({
          getUser: () => auth.currentUser,
          readTranslations: () => fetchTranslationBundle('en')
        })
      );
    } finally {
      setRunning(false);
    }
  };

  const copy = async () => {
    if (!results) return;
    try {
      await navigator.clipboard.writeText(formatReport(results, new Date().toISOString(), window.location.host));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const failed = results ? results.filter((r) => !r.ok).length : 0;

  return (
    <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4" />
        <h3 className="text-sm font-bold">Tes menyeluruh (diagnosis)</h3>
      </div>
      <p className="text-xs text-neutral-500">
        Menjalankan alur yang sama seperti saat kamu klik upload, Bantu tulis, terjemahan, dan chat AI, lalu menunjukkan langkah mana yang gagal.
        Hanya mengirim teks contoh dan tidak mengubah data.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
          {running ? 'Menjalankan tes...' : 'Jalankan tes menyeluruh'}
        </button>
        {results && (
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-bold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> {copied ? 'Tersalin' : 'Salin hasil'}
          </button>
        )}
      </div>

      {results && (
        <div className="space-y-2">
          <p className={`text-xs font-bold ${failed === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {failed === 0 ? 'Semua langkah berhasil.' : `${failed} langkah gagal. Salin hasilnya dan kirim ke pengembang.`}
          </p>
          <ul className="space-y-1.5">
            {results.map((r) => (
              <li key={r.name} className="flex items-start gap-2 text-xs">
                {r.ok ? <Check className="w-3.5 h-3.5 mt-0.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 mt-0.5 text-red-600 shrink-0" />}
                <span>
                  <b>{r.name}</b>
                  {r.ms ? <span className="text-neutral-400"> ({r.ms} ms)</span> : null}
                  <br />
                  <span className="text-neutral-600 dark:text-neutral-400">{r.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
