import React from 'react';
import { ArrowUp, Linkedin, Github, Twitter, Instagram, Mail } from 'lucide-react';
import { usePortfolio, useT } from './PortfolioContext';
import { resolveContactEmail } from './contact';

export const Footer: React.FC = () => {
  const { data } = usePortfolio();
  const t = useT();
  const year = new Date().getFullYear();
  const { socialLinks } = data.profile;
  const contactEmail = resolveContactEmail(data);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full liquid-glass border-x-0 border-b-0 py-12 px-4 sm:px-6 mt-8">
      <div className="max-w-6xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
        {/* Left: Brand & Copyright */}
        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 text-center sm:text-left">
          <span className="text-base font-black tracking-tight text-slate-900 dark:text-white">
            {data.profile.name || 'PORTFOLIO'}
            <span className="text-sky-500">.</span>
          </span>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            © {year} {data.about.personalDetails.name || data.profile.name || 'Portfolio'}. {t('footer.rights')}
          </span>
        </div>

        {/* Center: Social Media Links */}
        {socialLinks && (
          <div className="flex items-center gap-3">
            {socialLinks.linkedin && (
              <a
                href={socialLinks.linkedin}
                target="_blank"
                rel="noreferrer"
                title="LinkedIn"
                aria-label="LinkedIn"
                className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all hover:-translate-y-0.5"
              >
                <Linkedin className="w-4 h-4" />
              </a>
            )}

            {socialLinks.github && (
              <a
                href={socialLinks.github}
                target="_blank"
                rel="noreferrer"
                title="GitHub"
                aria-label="GitHub"
                className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all hover:-translate-y-0.5"
              >
                <Github className="w-4 h-4" />
              </a>
            )}

            {socialLinks.twitter && (
              <a
                href={socialLinks.twitter}
                target="_blank"
                rel="noreferrer"
                title="Twitter / X"
                aria-label="Twitter / X"
                className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all hover:-translate-y-0.5"
              >
                <Twitter className="w-4 h-4" />
              </a>
            )}

            {socialLinks.instagram && (
              <a
                href={socialLinks.instagram}
                target="_blank"
                rel="noreferrer"
                title="Instagram"
                aria-label="Instagram"
                className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all hover:-translate-y-0.5"
              >
                <Instagram className="w-4 h-4" />
              </a>
            )}

            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                title="Email"
                aria-label="Email"
                className="p-2.5 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all hover:-translate-y-0.5"
              >
                <Mail className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {/* Right: Back to Top */}
        <button
          onClick={scrollToTop}
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>{t('footer.top')}</span>
          <div className="p-1.5 rounded-full liquid-glass-pill">
            <ArrowUp className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    </footer>
  );
};
