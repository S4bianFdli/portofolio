import React, { useState, useEffect } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { Sun, Moon, Menu, X, Volume2, VolumeX } from 'lucide-react';
import { usePortfolio, useT } from './PortfolioContext';
import { playGlassSound } from './soundEffects';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme, soundEnabled, toggleSound, lang, setLang } = usePortfolio();
  const t = useT();
  const [activeSection, setActiveSection] = useState('home');
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  const navItems = [
    { label: t('nav.home'), href: '#home' },
    { label: t('nav.about'), href: '#about' },
    { label: t('nav.experience'), href: '#experience' },
    { label: t('nav.works'), href: '#projects' },
    { label: t('nav.certificates'), href: '#certificates' },
    { label: t('nav.contact'), href: '#contacts' }
  ];

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);

      const sections = ['home', 'about', 'experience', 'tech-stack', 'projects', 'certificates', 'contacts'];
      const scrollPosition = window.scrollY + 180;

      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(sectionId === 'tech-stack' ? 'experience' : sectionId);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    playGlassSound('tap');
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* Liquid Glass Top Reading Progress Rail */}
      <div
        className="fixed top-0 left-0 right-0 h-[3.5px] bg-white/45 dark:bg-white/10 backdrop-blur-md z-50 pointer-events-none"
        aria-hidden="true"
      >
        <motion.div
          className="h-full w-full bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500 origin-left shadow-[0_0_12px_rgba(56,189,248,0.75)]"
          style={{ scaleX }}
        />
      </div>

      <header className="fixed top-0 left-0 right-0 z-40 flex justify-center px-4 pt-4 sm:pt-5 pointer-events-none">
        <div
          className={`pointer-events-auto w-full max-w-5xl flex items-center justify-between gap-8 px-5 sm:px-7 py-3 rounded-2xl liquid-glass transition-all duration-300 ${
            isScrolled ? 'scale-[0.99]' : ''
          }`}
        >
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => handleNavClick(e, '#home')}
            className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            PORTFOLIO<span className="text-sky-500">.</span>
          </a>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold">
            {navItems.map((item) => {
              const isActive = activeSection === item.href.replace('#', '');
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] bg-gradient-to-r from-sky-500 to-indigo-500 dark:from-sky-400 dark:to-cyan-300 rounded-full"
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Sound Toggle, Theme Toggle & Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                playGlassSound('tap');
                setLang(lang === 'id' ? 'en' : 'id');
              }}
              aria-label={t('nav.switchLang')}
              title={t('nav.switchLang')}
              className="px-2.5 py-2 rounded-xl liquid-glass-pill text-[11px] font-bold tracking-wider hover:scale-105 transition-transform cursor-pointer"
            >
              <span className={lang === 'id' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'}>ID</span>
              <span className="text-slate-300 dark:text-slate-600 mx-0.5">/</span>
              <span className={lang === 'en' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'}>EN</span>
            </button>

            <button
              onClick={toggleSound}
              aria-label={soundEnabled ? t('nav.muteSound') : t('nav.enableSound')}
              title={soundEnabled ? t('nav.soundOn') : t('nav.soundOff')}
              className="p-2 rounded-xl liquid-glass-pill text-slate-700 dark:text-slate-200 hover:scale-105 transition-transform cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
            </button>

            <button
              onClick={toggleTheme}
              aria-label={t('nav.toggleTheme')}
              className="p-2 rounded-xl liquid-glass-pill text-slate-700 dark:text-slate-200 hover:scale-105 transition-transform cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            <button
              onClick={() => {
                playGlassSound('tap');
                setMobileMenuOpen(!mobileMenuOpen);
              }}
              className="md:hidden p-2 rounded-xl liquid-glass-pill text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label={t('nav.menu')}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed top-20 left-4 right-4 z-50 p-4 rounded-2xl liquid-glass pointer-events-auto flex flex-col gap-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>
    </>
  );
};
