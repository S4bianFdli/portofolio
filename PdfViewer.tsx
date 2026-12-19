import React, { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { Download, FileText, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useT } from './PortfolioContext';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  file: string;
  title?: string;
  mode?: 'thumbnail' | 'viewer';
  className?: string;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  file,
  title = 'PDF Document',
  mode = 'thumbnail',
  className = ''
}) => {
  const t = useT();
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(mode === 'thumbnail' ? 420 : 680);
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [loadError, setLoadError] = useState<boolean>(false);

  useEffect(() => {
    setLoadError(false);
    setNumPages(0);
    setScale(1);
  }, [file]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = el.clientWidth;
      if (next > 0) {
        setContainerWidth(next);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleLoadSuccess = ({ numPages: total }: { numPages: number }) => {
    setNumPages(total);
    setLoadError(false);
  };

  const handleLoadError = () => {
    setLoadError(true);
  };

  if (mode === 'thumbnail') {
    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-950 flex items-start justify-center ${className}`}
      >
        {loadError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-400">
            <FileText className="w-7 h-7 mb-1.5 text-slate-400" />
            <span className="text-xs font-medium text-slate-300 truncate max-w-full">
              {title}
            </span>
          </div>
        ) : (
          <Document
            file={file}
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleLoadError}
            loading={
              <div className="w-full h-full min-h-[160px] flex flex-col items-center justify-center text-slate-400 p-4">
                <FileText className="w-6 h-6 mb-1.5 animate-pulse" />
                <span className="text-[11px] font-mono">{t('pdf.rendering')}</span>
              </div>
            }
            className="w-full flex justify-center"
          >
            <Page
              pageNumber={1}
              width={Math.max(containerWidth, 200)}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              className="shadow-sm pointer-events-none select-none"
            />
          </Document>
        )}

        {numPages > 0 && (
          <span className="absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-mono tabular-nums backdrop-blur-md">
            PDF · {numPages} {t('pdf.pageShort')}
          </span>
        )}
      </div>
    );
  }

  // Full scrollable multi-page viewer
  const pageWidth = Math.max(Math.round((containerWidth - 32) * scale), 260);

  return (
    <div
      className={`w-full rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-100/80 dark:bg-slate-950/90 flex flex-col ${className}`}
    >
      {/* Top Viewer Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 min-w-0">
          <FileText className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          <span className="font-medium truncate max-w-[200px] sm:max-w-xs">{title}</span>
          {numPages > 0 && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              · {numPages} {numPages === 1 ? 'page' : 'pages'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
            className="p-1.5 rounded-lg liquid-glass-pill text-slate-700 dark:text-slate-200 hover:opacity-80 cursor-pointer"
            aria-label={t('pdf.zoomOut')}
            title={t('pdf.zoomOut')}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setScale(1)}
            className="px-2 py-1 rounded-lg liquid-glass-pill font-mono text-[11px] text-slate-700 dark:text-slate-200 tabular-nums cursor-pointer inline-flex items-center gap-1"
            title={t('pdf.resetZoom')}
          >
            {Math.round(scale * 100)}%
            {scale !== 1 && <RotateCcw className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.0, +(s + 0.15).toFixed(2)))}
            className="p-1.5 rounded-lg liquid-glass-pill text-slate-700 dark:text-slate-200 hover:opacity-80 cursor-pointer"
            aria-label={t('pdf.zoomIn')}
            title={t('pdf.zoomIn')}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <a
            href={file}
            download={`${title.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`}
            target="_blank"
            rel="noreferrer"
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-medium text-[11px] hover:opacity-90 whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            PDF
          </a>
        </div>
      </div>

      {/* Scrollable Pages Area */}
      <div
        ref={containerRef}
        className="w-full h-[54vh] max-h-[54vh] overflow-y-auto overflow-x-auto p-4 flex flex-col items-center gap-4"
      >
        {loadError ? (
          <div className="w-full h-full flex flex-col items-center justify-center py-12 text-center">
            <FileText className="w-8 h-8 text-slate-400 mb-2" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-3">
              {t('pdf.blocked')}
            </p>
            <a
              href={file}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-semibold"
            >
              {t('pdf.openNew')}
            </a>
          </div>
        ) : (
          <Document
            file={file}
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleLoadError}
            loading={
              <div className="py-16 flex flex-col items-center text-slate-500 dark:text-slate-400">
                <FileText className="w-7 h-7 mb-2 animate-pulse" />
                <span className="text-xs font-mono">{t('pdf.loadingPages')}</span>
              </div>
            }
            className="flex flex-col items-center gap-4"
          >
            {Array.from({ length: numPages }, (_, index) => (
              <div
                key={`pdf-page-${index + 1}`}
                className="rounded-lg overflow-hidden shadow-md border border-slate-200/80 dark:border-white/10 bg-white"
              >
                <Page
                  pageNumber={index + 1}
                  width={pageWidth}
                  renderTextLayer={true}
                  renderAnnotationLayer={true}
                />
              </div>
            ))}
          </Document>
        )}
      </div>
    </div>
  );
};
