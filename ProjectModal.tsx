import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ExternalLink,
  Github,
  CheckCircle2,
  FolderGit2,
  Image as ImageIcon,
  FileText,
  Film
} from 'lucide-react';
import { usePortfolio, useT } from './PortfolioContext';
import { isPdfUrl } from './imageUpload';
import { PdfViewer } from './PdfViewer';
import { playGlassSound } from './soundEffects';

export const ProjectModal: React.FC = () => {
  const { selectedProject, setSelectedProject } = usePortfolio();
  const t = useT();
  const [activeTab, setActiveTab] = useState<'image' | 'pdf' | 'video'>('image');

  useEffect(() => {
    if (!selectedProject) return;
    const imageIsPdf = isPdfUrl(selectedProject.image);
    const hasCoverImage = Boolean(selectedProject.image && !imageIsPdf);
    const hasVideo = Boolean(selectedProject.videoUrl);
    setActiveTab(hasVideo && !hasCoverImage ? 'video' : hasCoverImage ? 'image' : 'pdf');
  }, [selectedProject]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProject(null);
    };
    if (selectedProject) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProject, setSelectedProject]);

  const imageIsPdf = isPdfUrl(selectedProject?.image);
  const hasCoverImage = Boolean(selectedProject?.image && !imageIsPdf);
  const pdfSource = imageIsPdf
    ? selectedProject?.image || ''
    : selectedProject?.pdfUrl || '';
  const videoSource = selectedProject?.videoUrl || '';
  const availableMediaCount =
    (hasCoverImage ? 1 : 0) + (pdfSource ? 1 : 0) + (videoSource ? 1 : 0);

  return (
    <AnimatePresence>
      {selectedProject && (
        <motion.div
          key="project-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setSelectedProject(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xl"
        >
          <motion.div
            key="project-modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl liquid-glass p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedProject(null)}
              className="absolute top-5 right-5 z-20 p-2 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer"
              aria-label={t('modal.close')}
            >
              <X className="w-4 h-4" />
            </button>

            {availableMediaCount > 1 && (
              <div className="mb-4 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl liquid-glass-pill">
                {hasCoverImage && (
                  <button
                    type="button"
                    onClick={() => {
                      playGlassSound('tap');
                      setActiveTab('image');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'image'
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {t('modal.image')}
                  </button>
                )}
                {videoSource && (
                  <button
                    type="button"
                    onClick={() => {
                      playGlassSound('tap');
                      setActiveTab('video');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'video'
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    {t('modal.video')}
                  </button>
                )}
                {pdfSource && (
                  <button
                    type="button"
                    onClick={() => {
                      playGlassSound('tap');
                      setActiveTab('pdf');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'pdf'
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {t('modal.pdf')}
                  </button>
                )}
              </div>
            )}

            <div className="mb-6">
              {videoSource && (activeTab === 'video' || (!hasCoverImage && !pdfSource)) ? (
                <div className="w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/20 dark:border-white/10">
                  <video
                    src={videoSource}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[60vh] object-contain mx-auto"
                  />
                </div>
              ) : pdfSource && (activeTab === 'pdf' || !hasCoverImage) ? (
                <PdfViewer
                  file={pdfSource}
                  title={selectedProject.title}
                  mode="viewer"
                />
              ) : (
                <div className="w-full h-56 sm:h-72 rounded-2xl overflow-hidden bg-slate-950 border border-white/20 dark:border-white/10 relative flex items-center justify-center">
                  <FolderGit2 className="w-10 h-10 text-slate-700" />
                  {selectedProject.image && (
                    <img
                      src={selectedProject.image}
                      alt={selectedProject.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="px-2.5 py-1 rounded-lg liquid-glass-pill font-semibold text-sky-600 dark:text-sky-400">
                  {selectedProject.category}
                </span>
                {selectedProject.tags.length > 0 && (
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {selectedProject.tags.join(' · ')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedProject.demoUrl && (
                  <a
                    href={selectedProject.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:opacity-90 transition-opacity shadow-md shadow-sky-500/20 whitespace-nowrap"
                  >
                    {t('modal.live')}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {selectedProject.githubUrl && (
                  <a
                    href={selectedProject.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl liquid-glass-pill text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap"
                  >
                    {t('modal.github')}
                    <Github className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-4">
              {selectedProject.title}
            </h3>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-200/90 leading-relaxed mb-6">
              {selectedProject.fullDescription || selectedProject.shortDescription}
            </p>

            {selectedProject.features && selectedProject.features.length > 0 && (
              <div className="pt-5 border-t border-slate-200/70 dark:border-white/10">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                  {t('modal.features')}
                </h4>
                <div className="space-y-2">
                  {selectedProject.features.map((feat, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
