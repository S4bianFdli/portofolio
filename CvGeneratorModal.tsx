import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Printer, Download, Globe, FileText } from 'lucide-react';
import { usePortfolio, useLocalizedData } from './PortfolioContext';
import { resolveContactEmail } from './contact';
import { playGlassSound } from './soundEffects';

export const CvGeneratorModal: React.FC = () => {
  // Bahasa CV mengikuti bahasa situs (tombol ID/EN di modal ini ikut mengganti bahasa situs).
  const { isCvGeneratorOpen, setIsCvGeneratorOpen, lang, setLang } = usePortfolio();
  const data = useLocalizedData();

  const { profile, about, experiences, techStack, projects, certificates } = data;
  const { personalDetails, whoAmI, myApproach } = about;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCvGeneratorOpen(false);
      }
    };
    if (isCvGeneratorOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCvGeneratorOpen, setIsCvGeneratorOpen]);

  const labels =
    lang === 'id'
      ? {
          title: 'Generator CV Otomatis',
          subtitle: 'Disusun langsung dari data portofolio Firestore Anda',
          printBtn: 'Cetak / Simpan PDF',
          originalCvBtn: 'Unduh File CV Asli',
          summary: 'Ringkasan Profil',
          experience: 'Pengalaman Kerja',
          education: 'Pendidikan',
          projects: 'Proyek Pilihan',
          skills: 'Keahlian Teknis',
          certificates: 'Sertifikasi & Penghargaan',
          emptyNotice:
            'Data portofolio masih kosong. Isi Profil, Pengalaman, Tech Stack, Proyek, atau Sertifikat di Admin Dashboard agar CV otomatis tersusun di sini.',
          gpa: 'IPK / Nilai'
        }
      : {
          title: 'Auto CV Generator',
          subtitle: 'Generated automatically from your live Firestore portfolio data',
          printBtn: 'Print / Save PDF',
          originalCvBtn: 'Download Original CV',
          summary: 'Professional Summary',
          experience: 'Work Experience',
          education: 'Education',
          projects: 'Selected Projects',
          skills: 'Technical Skills',
          certificates: 'Certifications & Awards',
          emptyNotice:
            'Portfolio data is currently empty. Add Profile, Experience, Tech Stack, Projects, or Certificates in the Admin Dashboard to populate this CV.',
          gpa: 'GPA'
        };

  const displayName = personalDetails.name || profile.name || 'Portfolio Candidate';
  const contactEmail = resolveContactEmail(data);
  const hasAnyContent = Boolean(
    profile.name ||
      personalDetails.name ||
      whoAmI ||
      profile.bio ||
      experiences.length > 0 ||
      projects.length > 0 ||
      techStack.length > 0 ||
      certificates.length > 0 ||
      personalDetails.education
  );

  const handlePrint = () => {
    playGlassSound('tap');
    window.print();
  };

  return (
    <AnimatePresence>
      {isCvGeneratorOpen && (
        <motion.div
          id="cv-generator-overlay"
          key="cv-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setIsCvGeneratorOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto p-4 sm:p-6 bg-slate-950/75 backdrop-blur-xl print:static print:block print:bg-white print:p-0 print:overflow-visible"
        >
          {/* Floating Liquid Glass Action Toolbar (hidden on print) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[840px] mb-4 px-5 py-3.5 rounded-2xl liquid-glass flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  {labels.title}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {labels.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playGlassSound('tap');
                  setLang(lang === 'id' ? 'en' : 'id');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl liquid-glass-pill text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                {lang === 'id' ? 'ID' : 'EN'}
              </button>

              {profile.cvUrl && profile.cvUrl !== '#' && (
                <a
                  href={profile.cvUrl}
                  target="_blank"
                  rel="noreferrer"
                  download={`CV_${displayName.replace(/\s+/g, '_')}.pdf`}
                  onClick={() => playGlassSound('tap')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl liquid-glass-pill text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {labels.originalCvBtn}
                </a>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-bold shadow-md shadow-sky-500/25 hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {labels.printBtn}
              </button>

              <button
                type="button"
                onClick={() => setIsCvGeneratorOpen(false)}
                className="p-2 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-200 hover:opacity-80 cursor-pointer"
                aria-label="Close CV preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable A4 CV Sheet */}
          <motion.article
            id="cv-printable-sheet"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[840px] bg-white text-slate-900 rounded-2xl shadow-2xl p-8 sm:p-12 print:shadow-none print:rounded-none print:p-0 print:max-w-none print:w-full"
          >
            {!hasAnyContent ? (
              <div className="py-16 text-center border border-dashed border-slate-300 rounded-xl p-8">
                <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  {labels.emptyNotice}
                </p>
              </div>
            ) : (
              <div className="space-y-6 text-slate-800">
                {/* CV Header */}
                <header className="border-b-2 border-slate-900 pb-5">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                    {displayName}
                  </h1>
                  {profile.titles.length > 0 && (
                    <p className="text-sm font-semibold text-sky-700 mt-1">
                      {profile.titles.join(' · ')}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-3">
                    {contactEmail && <span>{contactEmail}</span>}
                    {personalDetails.phone && (
                      <>
                        {contactEmail && <span aria-hidden="true">·</span>}
                        <span className="tabular-nums">{personalDetails.phone}</span>
                      </>
                    )}
                    {personalDetails.placeOfBirth && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{personalDetails.placeOfBirth}</span>
                      </>
                    )}
                    {profile.socialLinks.linkedin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{profile.socialLinks.linkedin.replace(/^https?:\/\//, '')}</span>
                      </>
                    )}
                    {profile.socialLinks.github && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{profile.socialLinks.github.replace(/^https?:\/\//, '')}</span>
                      </>
                    )}
                  </div>
                </header>

                {/* Summary */}
                {(whoAmI || profile.bio || myApproach) && (
                  <section className="break-inside-avoid">
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-2.5">
                      {labels.summary}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                      {whoAmI || profile.bio}
                    </p>
                    {myApproach && whoAmI && (
                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-2">
                        {myApproach}
                      </p>
                    )}
                  </section>
                )}

                {/* Work Experience */}
                {experiences.length > 0 && (
                  <section>
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-3">
                      {labels.experience}
                    </h2>
                    <div className="space-y-4">
                      {experiences.map((exp, idx) => (
                        <div key={exp.id || idx} className="break-inside-avoid">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-sm font-bold text-slate-950">
                              {exp.role}{' '}
                              {exp.company && (
                                <span className="font-semibold text-slate-600">
                                  — {exp.company}
                                </span>
                              )}
                            </h3>
                            <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                              {exp.year}
                            </span>
                          </div>
                          {exp.description && (
                            <p className="text-xs text-slate-700 leading-relaxed mt-1">
                              {exp.description}
                            </p>
                          )}
                          {exp.skills.length > 0 && (
                            <p className="text-[11px] font-medium text-slate-500 mt-1">
                              {exp.skills.join(' · ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Selected Projects */}
                {projects.length > 0 && (
                  <section>
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-3">
                      {labels.projects}
                    </h2>
                    <div className="space-y-3">
                      {projects.slice(0, 6).map((proj, idx) => (
                        <div key={proj.id || idx} className="break-inside-avoid">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-sm font-bold text-slate-950">{proj.title}</h3>
                            {proj.category && (
                              <span className="text-[11px] font-semibold text-sky-700">
                                {proj.category}
                              </span>
                            )}
                          </div>
                          {(proj.shortDescription || proj.fullDescription) && (
                            <p className="text-xs text-slate-700 leading-relaxed mt-0.5">
                              {proj.shortDescription || proj.fullDescription}
                            </p>
                          )}
                          {proj.tags.length > 0 && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              {proj.tags.join(' · ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Technical Skills */}
                {techStack.length > 0 && (
                  <section className="break-inside-avoid">
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-2.5">
                      {labels.skills}
                    </h2>
                    <div className="space-y-1.5 text-xs">
                      {techStack.map((cat, idx) => (
                        <div key={cat.id || idx}>
                          <span className="font-bold text-slate-900">{cat.category}: </span>
                          <span className="text-slate-700">
                            {cat.items.map((item) => item.name).join(', ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Education */}
                {(personalDetails.education || personalDetails.gpa) && (
                  <section className="break-inside-avoid">
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-2.5">
                      {labels.education}
                    </h2>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {personalDetails.education || '—'}
                      </span>
                      {personalDetails.gpa && (
                        <span className="font-mono text-slate-600 tabular-nums">
                          {labels.gpa}: {personalDetails.gpa}
                        </span>
                      )}
                    </div>
                  </section>
                )}

                {/* Certificates */}
                {certificates.length > 0 && (
                  <section>
                    <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-1.5 mb-2.5">
                      {labels.certificates}
                    </h2>
                    <div className="space-y-1.5 text-xs">
                      {certificates.map((cert, idx) => (
                        <div
                          key={cert.id || idx}
                          className="flex flex-wrap items-baseline justify-between gap-2 break-inside-avoid"
                        >
                          <div>
                            <span className="font-bold text-slate-900">{cert.title}</span>
                            {cert.issuer && (
                              <span className="text-slate-600"> · {cert.issuer}</span>
                            )}
                            {cert.credentialId && (
                              <span className="text-slate-500 font-mono text-[11px]">
                                {' '}
                                ({cert.credentialId})
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500 font-mono tabular-nums">{cert.date}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
