import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { usePortfolio, useT } from './PortfolioContext';

/** Banner non-blokir saat data publik gagal dimuat (koneksi/izin), dengan tombol coba lagi dan detail teknis. */
export const DataErrorBanner: React.FC = () => {
  const { dataError, retryDataLoad } = usePortfolio();
  const t = useT();
  if (!dataError) return null;
  const message =
    dataError.kind === 'network' ? t('data.error.network') : dataError.kind === 'permission' ? t('data.error.permission') : t('data.error.other');

  return (
    <div role="alert" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md rounded-2xl liquid-glass p-4 shadow-xl">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{t('data.error.title')}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{message}</p>
          <details className="mt-1.5">
            <summary className="text-[11px] text-slate-500 cursor-pointer">{t('data.error.details')}</summary>
            <p className="text-[11px] text-slate-500 mt-1 break-words">{dataError.summary}</p>
          </details>
          <button
            type="button"
            onClick={retryDataLoad}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-[11px] font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('data.error.retry')}
          </button>
        </div>
      </div>
    </div>
  );
};
