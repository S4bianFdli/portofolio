import React, { useEffect, useRef } from 'react';
import { playGlassSound } from './soundEffects';

export const LiquidCursorField: React.FC = () => {
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || prefersReducedMotion) return;

    let rafId: number | null = null;
    let pointerX = -999;
    let pointerY = -999;
    let currentX = -999;
    let currentY = -999;
    let activeCard: HTMLElement | null = null;
    let isVisible = false;

    const clearCardHighlight = (card: HTMLElement | null) => {
      if (!card) return;
      card.style.setProperty('--spot-opacity', '0');
    };

    const updateFrame = () => {
      rafId = null;

      if (auraRef.current && isVisible) {
        currentX += (pointerX - currentX) * 0.22;
        currentY += (pointerY - currentY) * 0.22;
        auraRef.current.style.transform = `translate3d(${currentX - 240}px, ${currentY - 240}px, 0)`;
        auraRef.current.style.opacity = '1';
      }

      if (activeCard) {
        const rect = activeCard.getBoundingClientRect();
        const relX = pointerX - rect.left;
        const relY = pointerY - rect.top;
        activeCard.style.setProperty('--mx', `${relX}px`);
        activeCard.style.setProperty('--my', `${relY}px`);
        activeCard.style.setProperty('--spot-opacity', '1');
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;

      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!isVisible) {
        currentX = pointerX;
        currentY = pointerY;
        isVisible = true;
      }

      const target = e.target as HTMLElement | null;
      const hoveredCard = target?.closest<HTMLElement>('.liquid-glass-card') ?? null;

      if (hoveredCard !== activeCard) {
        clearCardHighlight(activeCard);
        activeCard = hoveredCard;
        if (activeCard && activeCard.dataset.glassSound === 'card') {
          playGlassSound('hover');
        }
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateFrame);
      }
    };

    const handlePointerLeave = () => {
      isVisible = false;
      if (auraRef.current) {
        auraRef.current.style.opacity = '0';
      }
      clearCardHighlight(activeCard);
      activeCard = null;
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('blur', handlePointerLeave);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      clearCardHighlight(activeCard);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={auraRef}
      aria-hidden="true"
      className="fixed top-0 left-0 w-[480px] h-[480px] rounded-full pointer-events-none z-[1] opacity-0 transition-opacity duration-500 hidden md:block"
      style={{
        background:
          'radial-gradient(circle at center, rgba(56, 189, 248, 0.12) 0%, rgba(99, 102, 241, 0.05) 36%, transparent 70%)',
        willChange: 'transform, opacity'
      }}
    />
  );
};
