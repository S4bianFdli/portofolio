import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Award, Maximize2, ExternalLink } from 'lucide-react';
import { usePortfolio, useLocalizedData, useT } from './PortfolioContext';
import { isPdfUrl } from './imageUpload';
import { PdfViewer } from './PdfViewer';
import { playGlassSound } from './soundEffects';

export const CertificatesSection: React.FC = () => {
  const { setSelectedCertificate } = usePortfolio();
  const data = useLocalizedData();
  const t = useT();
  const certificates = data.certificates || [];
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = [
    'All',
    ...Array.from(
      new Set(certificates.map((c) => c.category || 'Certification').filter(Boolean))
    )
  ];

  // Kategori ikut diterjemahkan, jadi filter yang tidak lagi cocok (mis. setelah ganti bahasa) kembali ke 'All'.
  const effectiveCategory = categories.includes(activeCategory) ? activeCategory : 'All';

  const filteredCertificates =
    effectiveCategory === 'All'
      ? certificates
      : certificates.filter((c) => (c.category || 'Certification') === effectiveCategory);

  return (
    <section id="certificates" className="py-20 sm:py-28 px-4 sm:px-6 relative overflow-hidden">
      <div className="max-w-6xl w-full mx-auto">
        {/* Centered Header */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs font-bold tracking-[0.25em] text-sky-600 dark:text-sky-400 uppercase block mb-2">
            {t('cert.kicker')}
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('cert.title')}
          </h2>
        </motion.div>

        {/* Centered Category Filter Pills */}
        {categories.length > 2 && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  playGlassSound('tap');
                  setActiveCategory(cat);
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  effectiveCategory === cat
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                    : 'liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {cat === 'All' ? t('cert.all') : cat}
              </button>
            ))}
          </div>
        )}

        {filteredCertificates.length === 0 ? (
          <div className="p-16 text-center rounded-3xl liquid-glass">
            <Award className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t('cert.empty')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredCertificates.map((cert, idx) => (
              <motion.article
                key={cert.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -5 }}
                onClick={() => setSelectedCertificate(cert)}
                data-glass-sound="card"
                className="flex flex-col rounded-3xl liquid-glass-card overflow-hidden group cursor-pointer"
              >
                <div className="w-full aspect-[4/3] overflow-hidden bg-slate-950 relative border-b border-white/25 dark:border-white/10">
                  {cert.image && isPdfUrl(cert.image) ? (
                    <PdfViewer
                      file={cert.image}
                      title={cert.title}
                      mode="thumbnail"
                      className="w-full h-full"
                    />
                  ) : (
                    <>
                      <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-black flex flex-col items-center justify-center p-4 text-center">
                        <Award className="w-8 h-8 text-slate-500 mb-2" />
                        <span className="text-xs font-medium text-slate-300">{cert.title}</span>
                      </div>
                      {cert.image && (
                        <img
                          src={cert.image}
                          alt={cert.title}
                          referrerPolicy="no-referrer"
                          className="relative z-10 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      )}
                    </>
                  )}
                  <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 flex items-end justify-between p-4">
                    <span className="text-xs font-semibold text-white">{t('cert.openPreview')}</span>
                    <Maximize2 className="w-4 h-4 text-white" />
                  </div>
                </div>

                <div className="p-6 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2 tabular-nums">
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        {cert.issuer}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{cert.date}</span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug mb-2 line-clamp-2 min-h-[3.1rem]">
                      {cert.title}
                    </h3>

                    {cert.description && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed mb-4">
                        {cert.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400 truncate max-w-[65%]">
                      {cert.credentialId || cert.category || t('cert.verified')}
                    </span>
                    {cert.credentialUrl && cert.credentialUrl !== '#' ? (
                      <a
                        href={cert.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        {t('cert.verify')} <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        {t('cert.inspect')}
                      </span>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
