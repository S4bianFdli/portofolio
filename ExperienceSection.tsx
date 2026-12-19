import React from 'react';
import { motion } from 'motion/react';
import { useLocalizedData, useT } from './PortfolioContext';

export const ExperienceSection: React.FC = () => {
  const data = useLocalizedData();
  const t = useT();
  const { experiences } = data;

  return (
    <section id="experience" className="py-20 sm:py-28 px-4 sm:px-6 relative overflow-hidden">
      <div className="max-w-5xl w-full mx-auto">
        {/* Centered Header */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-16 sm:mb-20"
        >
          <span className="text-xs font-bold tracking-[0.25em] text-sky-600 dark:text-sky-400 uppercase block mb-2">
            {t('exp.kicker')}
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('exp.title')}
          </h2>
        </motion.div>

        {/* Alternating Timeline Container */}
        {experiences.length === 0 ? (
          <div className="p-16 text-center rounded-3xl liquid-glass">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t('exp.empty')}
            </p>
          </div>
        ) : (
        <div className="relative">
          {/* Center Dividing Line */}
          <div className="hidden md:block absolute left-1/2 top-4 bottom-4 -translate-x-1/2 w-[1.5px] bg-gradient-to-b from-sky-300/60 via-slate-300/70 to-indigo-300/60 dark:from-sky-400/35 dark:via-white/15 dark:to-indigo-400/35" />
          {/* Mobile Left Dividing Line */}
          <div className="md:hidden absolute left-4 top-4 bottom-4 w-[1.5px] bg-gradient-to-b from-sky-300/60 via-slate-300/70 to-indigo-300/60 dark:from-sky-400/35 dark:via-white/15 dark:to-indigo-400/35" />

          <div className="space-y-12 sm:space-y-16">
            {experiences.map((exp, index) => {
              const isEven = index % 2 === 0;

              return (
                <div
                  key={exp.id || index}
                  className={`relative flex flex-col md:flex-row items-center ${
                    isEven ? 'md:flex-row-reverse' : ''
                  }`}
                >
                  {/* Timeline Center Glowing Glass Node */}
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                    className="hidden md:flex absolute left-1/2 -translate-x-1/2 w-5 h-5 rounded-full liquid-glass-pill z-10 items-center justify-center"
                  >
                    <div className="w-2 h-2 rounded-full bg-sky-500 dark:bg-sky-400" />
                  </motion.div>

                  {/* Mobile Node Dot */}
                  <div className="md:hidden absolute left-4 -translate-x-1/2 w-4 h-4 rounded-full liquid-glass-pill z-10 top-6 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-400" />
                  </div>

                  {/* Content Card */}
                  <motion.div
                    initial={{ opacity: 0, x: isEven ? 40 : -40 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: '-60px' }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    className={`w-full md:w-[45%] pl-10 md:pl-0 ${
                      isEven ? 'md:pl-10 text-left' : 'md:pr-10 text-left'
                    }`}
                  >
                    <motion.div
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                      className="p-6 sm:p-8 rounded-3xl liquid-glass-card"
                    >
                      <span className="text-xs font-bold tracking-wider text-sky-600 dark:text-sky-400 uppercase block mb-1 tabular-nums">
                        {exp.year}
                      </span>

                      <h3 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
                        {exp.role}
                      </h3>
                      <span className="text-xs font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase block mt-1 mb-4">
                        {exp.company}
                      </span>

                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                        {exp.description}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        {exp.skills.map((skill, sIdx) => (
                          <span
                            key={sIdx}
                            className="px-2.5 py-1 text-[11px] font-semibold tracking-wide rounded-lg liquid-glass-pill text-slate-700 dark:text-slate-200 uppercase"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  </motion.div>

                  {/* Spacer */}
                  <div className="hidden md:block w-[45%]" />
                </div>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </section>
  );
};
