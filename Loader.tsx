import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { usePortfolio, useT } from './PortfolioContext';

export const Loader: React.FC = () => {
  const { data, isLoadingScreen, setIsLoadingScreen } = usePortfolio();
  const t = useT();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isLoadingScreen) return;

    setProgress(0);
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setIsLoadingScreen(false), 260);
          return 100;
        }
        const increment = prev < 50 ? 14 : prev < 85 ? 9 : 5;
        return Math.min(prev + increment, 100);
      });
    }, 65);

    return () => clearInterval(interval);
  }, [isLoadingScreen, setIsLoadingScreen]);

  return (
    <AnimatePresence mode="wait">
      {isLoadingScreen && (
        <motion.div
          key="loader-overlay"
          initial={{ y: 0 }}
          exit={{
            y: '-100%',
            transition: {
              duration: 0.75,
              ease: [0.76, 0, 0.24, 1]
            }
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050811] text-white select-none overflow-hidden px-4"
        >
          {/* Ambient refractive light orbs */}
          <div className="absolute top-1/4 left-1/3 w-96 h-96 rounded-full bg-sky-500/20 blur-[120px] pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/3 w-96 h-96 rounded-full bg-indigo-500/15 blur-[130px] pointer-events-none" />

          {/* Liquid Glass Prism Container */}
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-sm rounded-3xl p-8 sm:p-10 text-center border border-white/15 bg-white/[0.05] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_30px_60px_-20px_rgba(0,0,0,0.75)]"
          >
            <motion.h1
              initial={{ letterSpacing: '0.08em', opacity: 0 }}
              animate={{ letterSpacing: '-0.02em', opacity: 1 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="text-4xl sm:text-5xl font-black tracking-tight text-white mb-2"
            >
              {data.profile.name || 'PORTFOLIO'}
              <span className="text-sky-400">.</span>
            </motion.h1>

            <p className="text-[11px] font-mono font-semibold tracking-[0.28em] text-slate-300/80 uppercase mb-8">
              {t('loader.title')}
            </p>

            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden relative border border-white/10">
              <motion.div
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-200 to-white rounded-full shadow-[0_0_12px_rgba(56,189,248,0.6)]"
                style={{ width: `${progress}%` }}
                transition={{ ease: 'easeOut', duration: 0.12 }}
              />
            </div>

            <div className="mt-3 flex justify-between items-center text-[11px] font-mono text-slate-400 tabular-nums">
              <span>{t('loader.loading')}</span>
              <span className="text-white font-bold">{progress}%</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
