import React from 'react';
import { useLocalizedData, useT } from './PortfolioContext';

export const MarqueeBanner: React.FC = () => {
  const data = useLocalizedData();
  const t = useT();
  const displayName = data.profile.name.trim();
  const dynamicTitles = data.profile.titles.filter(Boolean);

  const items =
    displayName || dynamicTitles.length > 0
      ? [
          ...(displayName ? [t('marquee.im', { name: displayName })] : []),
          ...dynamicTitles,
          t('marquee.works'),
          t('marquee.credentials'),
          t('marquee.hire')
        ]
      : [
          t('marquee.portfolio'),
          t('marquee.works'),
          t('marquee.experience'),
          t('marquee.tech'),
          t('marquee.credentials'),
          t('marquee.contact')
        ];

  const renderTickerContent = () => (
    <div className="flex items-center space-x-8 pr-8 shrink-0">
      {items.map((text, i) => (
        <span key={i} className="inline-flex items-center space-x-8">
          <span className="text-lg sm:text-2xl font-black tracking-tight text-slate-500/80 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors uppercase whitespace-nowrap">
            {text}
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400/70 dark:bg-sky-400/60" />
        </span>
      ))}
    </div>
  );

  return (
    <div className="w-full py-5 sm:py-6 liquid-glass border-x-0 overflow-hidden select-none">
      <div className="flex w-max animate-marquee">
        {renderTickerContent()}
        {renderTickerContent()}
      </div>
    </div>
  );
};
