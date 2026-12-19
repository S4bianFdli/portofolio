import React, { useEffect, useMemo, useState } from 'react';
import { Languages, Loader2, Save, Trash2, Sparkles, AlertCircle } from 'lucide-react';
import { PortfolioData } from './portfolio';
import {
  RowStatus,
  TranslationBundle,
  TranslationRow,
  buildRows,
  emptyBundle,
  makeBatches,
  pruneBundle,
  setTranslation
} from './translations';
import { deleteTranslationBundle, fetchTranslationBundle, saveTranslationBundle } from './firebase';
import { aiTranslate } from './aiAdmin';

interface Props {
  data: PortfolioData;
  showToast: (text: string, type?: 'ok' | 'err') => void;
}

type Filter = 'all' | RowStatus;

const STATUS_STYLE: Record<RowStatus, string> = {
  ok: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  missing: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  stale: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
};
const STATUS_LABEL: Record<RowStatus, string> = { ok: 'Selesai', missing: 'Belum', stale: 'Usang' };

export const TranslationManager: React.FC<Props> = ({ data, showToast }) => {
  const [bundle, setBundle] = useState<TranslationBundle | null>(null);
  const [loadError, setLoadError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [runError, setRunError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchTranslationBundle('en')
      .then((b) => alive && setBundle(b || emptyBundle('en')))
      .catch((err) => {
        if (!alive) return;
        setLoadError(
          err instanceof Error && /permission|insufficient/i.test(err.message)
            ? 'Firestore menolak akses ke koleksi "translations". Deploy rules terbaru: firebase deploy --only firestore:rules'
            : 'Gagal memuat terjemahan. Periksa koneksi lalu muat ulang halaman.'
        );
        setBundle(emptyBundle('en'));
      });
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => buildRows(data, bundle), [data, bundle]);
  const counts = useMemo(() => {
    const c = { ok: 0, missing: 0, stale: 0 };
    rows.forEach((r) => (c[r.status] += 1));
    return c;
  }, [rows]);
  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const persist = async (b: TranslationBundle, message = 'Terjemahan tersimpan.') => {
    await saveTranslationBundle(pruneBundle(b, data));
    setDirty(false);
    showToast(message, 'ok');
  };

  const translate = async (targets: TranslationRow[]) => {
    if (!bundle || targets.length === 0) return;
    setBusy(true);
    setRunError('');
    const items = Object.fromEntries(targets.map((r) => [r.key, r.source]));
    // Batch kecil (keluaran pendek) dan 3 permintaan sekaligus: endpoint AI gratis bisa lambat, jadi jangan satu permintaan besar.
    const batches = makeBatches(items, 6, 1600);
    let working = bundle;
    let changed = 0;
    let notReturned = 0;
    let firstError = '';
    for (let i = 0; i < batches.length; i += 3) {
      const group = batches.slice(i, i + 3);
      setProgress(`Menerjemahkan bagian ${i + 1}-${i + group.length} dari ${batches.length}...`);
      const results = await Promise.allSettled(group.map((batch) => aiTranslate(batch)));
      let failedInGroup = 0;
      results.forEach((r) => {
        if (r.status === 'fulfilled') {
          for (const [k, v] of Object.entries(r.value.translations)) {
            working = setTranslation(working, k, items[k], v);
            changed += 1;
          }
          notReturned += r.value.missing.length;
        } else {
          failedInGroup += 1;
          if (!firstError) firstError = r.reason instanceof Error ? r.reason.message : 'Terjemahan gagal.';
        }
      });
      if (failedInGroup === group.length) break; // semua gagal: hentikan, jangan menghabiskan kuota
    }
    if (firstError) setRunError(firstError);
    setBundle(working);
    setProgress('');
    if (changed > 0) {
      try {
        await persist(working, `${changed} teks diterjemahkan dan disimpan.${notReturned ? ` ${notReturned} belum dikembalikan AI, coba lagi.` : ''}`);
      } catch {
        setDirty(true);
        setRunError('Terjemahan selesai tetapi gagal disimpan. Klik "Simpan perubahan".');
      }
    }
    setBusy(false);
  };

  const saveNow = async () => {
    if (!bundle) return;
    setBusy(true);
    try {
      await persist(bundle);
    } catch {
      showToast('Gagal menyimpan terjemahan. Periksa koneksi dan rules Firestore.', 'err');
    }
    setBusy(false);
  };

  const removeAll = async () => {
    setBusy(true);
    try {
      await deleteTranslationBundle('en');
      setBundle(emptyBundle('en'));
      setDirty(false);
      setConfirmDelete(false);
      showToast('Semua terjemahan dihapus.', 'ok');
    } catch {
      showToast('Gagal menghapus terjemahan.', 'err');
    }
    setBusy(false);
  };

  if (bundle === null) {
    return (
      <div className="flex items-center gap-2 text-sm text-neutral-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Memuat terjemahan...
      </div>
    );
  }

  const todo = rows.filter((r) => r.status !== 'ok');

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <Languages className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
          <h2 className="text-xl font-bold">Terjemahan English</h2>
        </div>
        <p className="text-xs text-neutral-500 max-w-2xl">
          Bahasa asli situs tetap Indonesia. Di sini kamu membuat versi English yang tampil saat pengunjung memilih EN. Nama,
          perusahaan, tag, dan tautan tidak diterjemahkan. Kalau teks asli diubah setelah diterjemahkan, statusnya jadi{' '}
          <b>Usang</b> dan situs menampilkan teks aslinya sampai diterjemahkan ulang.
        </p>
      </div>

      {loadError && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {loadError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold">{counts.ok} selesai</span>
        <span className="px-2.5 py-1 rounded-full bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 font-bold">{counts.missing} belum</span>
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">{counts.stale} usang</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || todo.length === 0}
          onClick={() => translate(todo)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          Terjemahkan yang belum &amp; usang ({todo.length})
        </button>
        <button
          type="button"
          disabled={busy || rows.length === 0}
          onClick={() => translate(rows)}
          className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          Terjemahkan ulang semua
        </button>
        <button
          type="button"
          disabled={busy || !dirty}
          onClick={saveNow}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> Simpan perubahan{dirty ? ' *' : ''}
        </button>
        {!confirmDelete ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus semua
          </button>
        ) : (
          <span className="inline-flex items-center gap-2 text-xs">
            Yakin hapus semua terjemahan?
            <button type="button" onClick={removeAll} className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer">Ya, hapus</button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 font-bold cursor-pointer">Batal</button>
          </span>
        )}
      </div>

      {progress && (
        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {progress}
        </p>
      )}
      {runError && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {runError}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {(['all', 'missing', 'stale', 'ok'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
              filter === f ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950' : 'border border-neutral-200 dark:border-neutral-800'
            }`}
          >
            {f === 'all' ? 'Semua' : STATUS_LABEL[f]}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Belum ada teks yang bisa diterjemahkan. Isi dulu konten di tab lain.</p>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div key={r.key} className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-neutral-500 truncate">{r.label}</span>
                <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap mb-2">{r.source}</p>
              <textarea
                rows={Math.min(6, Math.max(2, Math.ceil((r.translation || r.source).length / 90)))}
                value={r.translation}
                placeholder="English translation..."
                onChange={(e) => {
                  setBundle((prev) => (prev ? setTranslation(prev, r.key, r.source, e.target.value) : prev));
                  setDirty(true);
                }}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-y"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
