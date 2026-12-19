import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, FolderGit2 } from 'lucide-react';
import { usePortfolio, useLocalizedData, useT } from './PortfolioContext';
import { isPdfUrl } from './imageUpload';
import { PdfViewer } from './PdfViewer';
import { playGlassSound } from './soundEffects';

export const ProjectsSection: React.FC = () => {
  const { setSelectedProject } = usePortfolio();
  const data = useLocalizedData();
  const t = useT();
  const { projects } = data;
  const [activeFilter, setActiveFilter] = useState('All');

  const categories = ['All', ...Array.from(new Set(projects.map((p) => p.category)))];

  // Kategori ikut diterjemahkan, jadi filter yang tidak lagi cocok (mis. setelah ganti bahasa) kembali ke 'All'.
  const effectiveFilter = categories.includes(activeFilter) ? activeFilter : 'All';

  const filteredProjects =
    effectiveFilter === 'All'
      ? projects
      : projects.filter((p) => p.category === effectiveFilter);

  return (
    <section id="projects" className="py-20 sm:py-28 px-4 sm:px-6 relative overflow-hidden">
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
            {t('proj.kicker')}
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('proj.title')}
          </h2>
        </motion.div>

        {/* Centered Filter Pills */}
        {categories.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex flex-wrap items-center justify-center gap-2 mb-12"
          >
            {categories.map((cat) => (
              <motion.button
                key={cat}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  playGlassSound('tap');
                  setActiveFilter(cat);
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  effectiveFilter === cat
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                    : 'liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {cat === 'All' ? t('proj.all') : cat}
              </motion.button>
            ))}
          </motion.div>
        )}

        {/* Uniform 3-Column Liquid Glass Grid */}
        {filteredProjects.length === 0 ? (
          <div className="p-16 text-center rounded-3xl liquid-glass">
            <FolderGit2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {projects.length === 0
                ? t('proj.empty')
                : t('proj.emptyCategory')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredProjects.map((project, idx) => {
              const imageIsPdf = isPdfUrl(project.image);
              const thumbnailPdf = imageIsPdf
                ? project.image
                : !project.image && project.pdfUrl
                  ? project.pdfUrl
                  : '';
              const hasAnyPdf = Boolean(imageIsPdf || project.pdfUrl);
              const hasVideo = Boolean(project.videoUrl);

              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -6 }}
                  onClick={() => setSelectedProject(project)}
                  data-glass-sound="card"
                  className="flex flex-col rounded-3xl liquid-glass-card overflow-hidden group cursor-pointer"
                >
                  {/* Aspect-Video Preview Container (PDF Thumbnail or Image) */}
                  <div className="w-full aspect-video overflow-hidden bg-slate-950 relative border-b border-white/25 dark:border-white/10">
                    {thumbnailPdf ? (
                      <PdfViewer
                        file={thumbnailPdf}
                        title={project.title}
                        mode="thumbnail"
                        className="w-full h-full"
                      />
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-black flex items-center justify-center p-4">
                          <FolderGit2 className="w-8 h-8 text-slate-600" />
                        </div>
                        {project.image && (
                          <img
                            src={project.image}
                            alt={project.title}
                            referrerPolicy="no-referrer"
                            className="relative z-10 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        )}
                      </>
                    )}

                    <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-slate-950/65 backdrop-blur-md text-white border border-white/15">
                        {project.category}
                      </span>
                      {hasAnyPdf && (
                        <span className="px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-lg bg-sky-500/85 backdrop-blur-md text-white border border-white/20">
                          PDF
                        </span>
                      )}
                      {hasVideo && (
                        <span className="px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-lg bg-indigo-500/85 backdrop-blur-md text-white border border-white/20">
                          VIDEO
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                        {project.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed mb-5">
                        {project.shortDescription}
                      </p>
                    </div>

                    {/* View Details Button */}
                    <div className="pt-2">
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProject(project);
                        }}
                        className="w-full py-2.5 rounded-xl liquid-glass-pill hover:bg-gradient-to-r hover:from-sky-500 hover:to-blue-600 hover:text-white dark:hover:text-white text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold tracking-wider uppercase transition-all duration-200 cursor-pointer whitespace-nowrap"
                      >
                        {hasAnyPdf ? t('proj.viewDetailsPdf') : t('proj.viewDetails')}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Centered View More on GitHub Button */}
        {data.profile.socialLinks.github && (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-center mt-12 sm:mt-16"
          >
            <motion.a
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              href={data.profile.socialLinks.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl liquid-glass-pill text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold uppercase tracking-wider hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap"
            >
              {t('proj.moreGithub')}
              <ExternalLink className="w-4 h-4" />
            </motion.a>
          </motion.div>
        )}
      </div>
    </section>
  );
};
