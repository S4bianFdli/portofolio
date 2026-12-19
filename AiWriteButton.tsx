import React, { useState } from 'react';
import { Sparkles, Loader2, Undo2 } from 'lucide-react';
import { aiWrite, WriteKind, WriteMode } from './aiAdmin';

interface AiWriteButtonProps {
  value: string;
  onChange: (text: string) => void;
  kind: WriteKind;
  /** Konteks singkat (mis. judul proyek) agar hasil lebih relevan. */
  context?: string;
}

const MODES: { id: WriteMode; label: string }[] = [
  { id: 'polish', label: 'Rapikan' },
  { id: 'shorten', label: 'Persingkat' },
  { id: 'expand', label: 'Kembangkan' },
  { id: 'draft', label: 'Susun dari poin' }
];

/** Tombol bantu-tulis AI untuk textarea di Admin. Hasil langsung mengisi kolom (bisa diurungkan); tersimpan hanya setelah klik Simpan. */
export const AiWriteButton: React.FC<AiWriteButtonProps> = ({ value, onChange, kind, context }) => {
  const [mode, setMode] = useState<WriteMode>('polish');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previous, setPrevious] = useState<string | null>(null);

  const run = async () => {
    setError('');
    if (!value.trim()) {
      setError('Tulis dulu sesuatu di kolom ini (boleh poin-poin kasar).');
      return;
    }
    setBusy(true);
    try {
      const result = await aiWrite(value, mode, kind, context);
      setPrevious(value);
      onChange(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI gagal memproses.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as WriteMode)}
          disabled={busy}
          className="px-2 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[11px]"
          aria-label="Mode bantuan AI"
        >
          {MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          {busy ? 'Menulis...' : 'Bantu tulis (AI)'}
        </button>
        {previous !== null && !busy && (
          <button
            type="button"
            onClick={() => {
              onChange(previous);
              setPrevious(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 text-[11px] font-semibold cursor-pointer"
          >
            <Undo2 className="w-3 h-3" />
            Urungkan
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
