import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ExternalLink, Award, Calendar, Building2, Hash } from 'lucide-react';
import { usePortfolio, useT } from './PortfolioContext';
import { isPdfUrl } from './imageUpload';
import { PdfViewer } from './PdfViewer';

export const CertificateModal: React.FC = () => {
  const { selectedCertificate, setSelectedCertificate } = usePortfolio();
  const t = useT();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedCertificate(null);
      }
    };
    if (selectedCertificate) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCertificate, setSelectedCertificate]);

  return (
    <AnimatePresence>
      {selectedCertificate && (
        <motion.div
          key="cert-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setSelectedCertificate(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xl"
        >
          <motion.div
            key="cert-modal-card"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl liquid-glass p-6 sm:p-8"
          >
            <button
              onClick={() => setSelectedCertificate(null)}
              className="absolute top-5 right-5 z-20 p-2 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer"
              aria-label={t('modal.closeCert')}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-6">
              {selectedCertificate.image ? (
                isPdfUrl(selectedCertificate.image) ? (
                  <PdfViewer
                    file={selectedCertificate.image}
                    title={selectedCertificate.title}
                    mode="viewer"
                  />
                ) : (
                  <div className="w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/20 dark:border-white/10 flex items-center justify-center max-h-[60vh]">
                    <img
                      src={selectedCertificate.image}
                      alt={selectedCertificate.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full max-h-[58vh] object-contain"
                    />
                  </div>
                )
              ) : (
                <div className="w-full rounded-2xl bg-slate-950 border border-white/20 dark:border-white/10 py-20 flex flex-col items-center text-slate-500">
                  <Award className="w-12 h-12 mb-2" />
                  <span className="text-sm">{selectedCertificate.title}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400">
                  <Building2 className="w-3.5 h-3.5" />
                  {selectedCertificate.issuer}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  {selectedCertificate.date}
                </span>
                {selectedCertificate.credentialId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Hash className="w-3.5 h-3.5" />
                      {selectedCertificate.credentialId}
                    </span>
                  </>
                )}
              </div>

              {selectedCertificate.credentialUrl && selectedCertificate.credentialUrl !== '#' && (
                <a
                  href={selectedCertificate.credentialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-semibold hover:opacity-90 transition-opacity shadow-md shadow-sky-500/20 whitespace-nowrap"
                >
                  {t('cert.verifyCredential')} <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-2">
              {selectedCertificate.title}
            </h3>

            {selectedCertificate.description && (
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-200/90 leading-relaxed">
                {selectedCertificate.description}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
