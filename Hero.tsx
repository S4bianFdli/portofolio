import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Download,
  Clock,
  Code,
  Terminal,
  Sparkles,
  Instagram,
  Github,
  Linkedin,
  Twitter,
  Mail
} from 'lucide-react';
import { usePortfolio, useLocalizedData, useT } from './PortfolioContext';
import { resolveContactEmail } from './contact';
import { ThreeHeroScene } from './ThreeHeroScene';
import { SafeBoundary } from './SafeBoundary';
import { playGlassSound } from './soundEffects';

export const Hero: React.FC = () => {
  const { setIsCvGeneratorOpen } = usePortfolio();
  const data = useLocalizedData();
  const t = useT();
  const contactEmail = resolveContactEmail(data);
  const { profile, projects, certificates, experiences, about } = data;

  const [currentTitleIndex, setCurrentTitleIndex] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const titles = profile.titles.filter(Boolean);
    if (titles.length === 0) {
      setDisplayText('');
      return;
    }
    const currentFullTitle = titles[currentTitleIndex % titles.length];

    let timer: ReturnType<typeof setTimeout>;

    if (!isDeleting && displayText === currentFullTitle) {
      timer = setTimeout(() => setIsDeleting(true), 2200);
    } else if (isDeleting && displayText === '') {
      setIsDeleting(false);
      setCurrentTitleIndex((prev) => (prev + 1) % titles.length);
      timer = setTimeout(() => {}, 400);
    } else {
      const speed = isDeleting ? 45 : 85;
      timer = setTimeout(() => {
        setDisplayText(
          isDeleting
            ? currentFullTitle.substring(0, displayText.length - 1)
            : currentFullTitle.substring(0, displayText.length + 1)
        );
      }, speed);
    }

    return () => clearTimeout(timer);
  }, [displayText, isDeleting, currentTitleIndex, profile.titles]);

  const getBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'clock':
        return <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      case 'code':
        return <Code className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      case 'terminal':
        return <Terminal className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      default:
        return <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    }
  };

  const scrollToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    playGlassSound('tap');
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      className="min-h-screen pt-28 sm:pt-36 pb-16 px-4 sm:px-6 flex flex-col justify-center relative overflow-hidden"
    >
      <SafeBoundary label="3D hero">
        <ThreeHeroScene />
      </SafeBoundary>

      <div className="max-w-6xl w-full mx-auto relative z-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Intro & Bio */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 flex flex-col justify-center text-left"
          >
            {profile.greeting && (
              <div className="inline-block mb-3">
                <span className="text-sm font-semibold tracking-wide text-sky-600 dark:text-sky-400">
                  {profile.greeting}
                </span>
              </div>
            )}

            <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.1] mb-2">
              {profile.name ? (
                <>
                  {profile.greeting ? (
                    profile.greeting.includes('Hi') ? '' : `${profile.greeting} `
                  ) : (
                    "Hi, I'm "
                  )}
                  <span className="text-slate-900 dark:text-white">{profile.name}</span>
                </>
              ) : (
                <span className="text-slate-900 dark:text-white">
                  {profile.greeting || t('hero.workspace')}
                </span>
              )}
            </h1>

            {/* Typing Subtitle with animated blinking cursor */}
            {profile.titles.length > 0 && (
              <div className="h-9 sm:h-11 flex items-center mb-5">
                <span className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-slate-200">
                  {displayText}
                </span>
                <span className="inline-block w-[2.5px] h-6 sm:h-7 ml-1 bg-sky-500 dark:bg-sky-400 animate-pulse" />
              </div>
            )}

            {/* Bio text */}
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8 font-normal">
              {profile.bio || t('hero.empty')}
            </p>

            {/* Action CTAs */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <motion.a
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                href="#projects"
                onClick={(e) => scrollToSection(e, 'projects')}
                className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold text-sm transition-all shadow-lg shadow-sky-500/25 hover:shadow-sky-500/35 whitespace-nowrap"
              >
                {t('hero.explore')}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </motion.a>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setIsCvGeneratorOpen(true)}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl liquid-glass-pill text-slate-800 dark:text-slate-100 font-semibold text-sm transition-all hover:opacity-90 whitespace-nowrap cursor-pointer"
              >
                {t('hero.cv')}
                <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              </motion.button>
            </div>

            {/* CONNECT with Social Links */}
            {(profile.socialLinks.instagram ||
              profile.socialLinks.github ||
              profile.socialLinks.linkedin ||
              profile.socialLinks.twitter ||
              contactEmail) && (
              <div className="flex flex-col gap-3 pt-2">
                <span className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase">
                  {t('hero.connect')}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {profile.socialLinks.instagram && (
                    <motion.a
                      whileHover={{ scale: 1.12, y: -2 }}
                      href={profile.socialLinks.instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      aria-label="Instagram"
                    >
                      <Instagram className="w-5 h-5" />
                    </motion.a>
                  )}
                  {profile.socialLinks.github && (
                    <motion.a
                      whileHover={{ scale: 1.12, y: -2 }}
                      href={profile.socialLinks.github}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      aria-label="GitHub"
                    >
                      <Github className="w-5 h-5" />
                    </motion.a>
                  )}
                  {profile.socialLinks.linkedin && (
                    <motion.a
                      whileHover={{ scale: 1.12, y: -2 }}
                      href={profile.socialLinks.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      aria-label="LinkedIn"
                      title="LinkedIn"
                    >
                      <Linkedin className="w-5 h-5" />
                    </motion.a>
                  )}
                  {profile.socialLinks.twitter && (
                    <motion.a
                      whileHover={{ scale: 1.12, y: -2 }}
                      href={profile.socialLinks.twitter}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      aria-label="Twitter"
                      title="Twitter / X"
                    >
                      <Twitter className="w-5 h-5" />
                    </motion.a>
                  )}
                  {contactEmail && (
                    <motion.a
                      whileHover={{ scale: 1.12, y: -2 }}
                      href={`mailto:${contactEmail}`}
                      className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      aria-label="Email"
                    >
                      <Mail className="w-5 h-5" />
                    </motion.a>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {/* Right Column: Circular Liquid Glass Lens Avatar & Floating Badge Cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 flex justify-center items-center relative"
          >
            <div className="relative w-72 sm:w-96 aspect-square max-w-full">
              {/* Glowing caustic aura */}
              <motion.div
                animate={{
                  scale: [1, 1.06, 1],
                  opacity: [0.55, 0.85, 0.55]
                }}
                transition={{
                  duration: 5,
                  repeat: Infinity,
                  ease: 'easeInOut'
                }}
                className="absolute inset-0 rounded-full bg-gradient-to-tr from-sky-400/30 via-blue-300/20 to-transparent dark:from-sky-400/25 dark:via-indigo-500/20 dark:to-transparent blur-3xl -z-10"
              />

              {/* Circular Liquid Glass Frame */}
              <div className="w-full h-full rounded-full p-2.5 liquid-glass relative group">
                <div className="w-full h-full rounded-full overflow-hidden bg-slate-950 flex items-center justify-center relative">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover contrast-110 transition-transform duration-700 group-hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : null}

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent flex items-end justify-center pb-6">
                    <span className="text-xs font-semibold tracking-widest text-slate-200 uppercase">
                      {profile.name || 'Portfolio'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 Floating Oscillating Liquid Glass Skill Cards */}
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-auto sm:-bottom-4 sm:-right-6 flex flex-col gap-2.5 w-64 sm:w-72 z-20">
                {profile.badges.map((badge, idx) => {
                  const floatingDelays = [0, 0.4, 0.8];
                  const floatingDurations = [3.8, 4.4, 4.0];

                  return (
                    <motion.div
                      key={badge.id}
                      animate={{
                        y: [0, -5, 0]
                      }}
                      transition={{
                        duration: floatingDurations[idx % 3],
                        delay: floatingDelays[idx % 3],
                        repeat: Infinity,
                        ease: 'easeInOut'
                      }}
                      whileHover={{ scale: 1.03, y: -6 }}
                      className="flex items-center gap-3 px-4 py-2.5 rounded-2xl liquid-glass-card cursor-default"
                    >
                      <div className="p-1.5 rounded-xl bg-sky-500/10 dark:bg-sky-400/15 border border-sky-400/20 shrink-0">
                        {getBadgeIcon(badge.icon)}
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {badge.text}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom 4-Column Liquid Glass Stats Strip */}
        <div className="mt-20 sm:mt-24 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <a
            href="#projects"
            onClick={(e) => scrollToSection(e, 'projects')}
            className="p-5 sm:p-6 rounded-2xl liquid-glass-card hover:-translate-y-0.5 transition-transform"
          >
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums block">
              {projects.length}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
              {t('hero.stat.projects')}
            </span>
          </a>

          <a
            href="#certificates"
            onClick={(e) => scrollToSection(e, 'certificates')}
            className="p-5 sm:p-6 rounded-2xl liquid-glass-card hover:-translate-y-0.5 transition-transform"
          >
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums block">
              {certificates.length}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
              {t('hero.stat.certs')}
            </span>
          </a>

          <a
            href="#experience"
            onClick={(e) => scrollToSection(e, 'experience')}
            className="p-5 sm:p-6 rounded-2xl liquid-glass-card hover:-translate-y-0.5 transition-transform"
          >
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums block">
              {experiences.length}+
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
              {t('hero.stat.career')}
            </span>
          </a>

          <a
            href="#about"
            onClick={(e) => scrollToSection(e, 'about')}
            className="p-5 sm:p-6 rounded-2xl liquid-glass-card hover:-translate-y-0.5 transition-transform"
          >
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums block">
              {about.personalDetails.gpa || '—'}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
              {t('hero.stat.gpa')}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
};
