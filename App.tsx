/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PortfolioProvider } from './PortfolioContext';
import { ErrorBoundary } from './ErrorBoundary';
import { SafeBoundary } from './SafeBoundary';
import { DataErrorBanner } from './DataErrorBanner';
import { Loader } from './Loader';
import { Navbar } from './Navbar';
import { Hero } from './Hero';
import { MarqueeBanner } from './MarqueeBanner';
import { AboutSection } from './AboutSection';
import { ExperienceSection } from './ExperienceSection';
import { TechStackSection } from './TechStackSection';
import { ProjectsSection } from './ProjectsSection';
import { CertificatesSection } from './CertificatesSection';
import { ProjectModal } from './ProjectModal';
import { CertificateModal } from './CertificateModal';
import { ContactSection } from './ContactSection';
import { AIAssistant } from './AIAssistant';
import { Footer } from './Footer';
import { AdminDashboard } from './AdminDashboard';
import { LiquidCursorField } from './LiquidCursorField';
import { CvGeneratorModal } from './CvGeneratorModal';

export default function App() {
  return (
    <ErrorBoundary>
      <PortfolioProvider>
        <div className="min-h-screen relative bg-[#eff4fb] text-slate-900 dark:bg-[#050811] dark:text-slate-100 selection:bg-sky-500 selection:text-white transition-colors duration-300">
          {/* Global Liquid Light Caustic Field for Real Backdrop Refraction */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 print:hidden" aria-hidden="true">
            <div className="absolute -top-[18%] -left-[12%] w-[58vw] h-[58vw] max-w-[780px] max-h-[780px] rounded-full bg-sky-300/35 dark:bg-sky-500/14 blur-[120px] animate-liquid-a" />
            <div className="absolute top-[28%] -right-[14%] w-[52vw] h-[52vw] max-w-[720px] max-h-[720px] rounded-full bg-indigo-200/45 dark:bg-blue-600/14 blur-[130px] animate-liquid-b" />
            <div className="absolute -bottom-[15%] left-[22%] w-[48vw] h-[48vw] max-w-[660px] max-h-[660px] rounded-full bg-cyan-200/35 dark:bg-indigo-500/12 blur-[125px] animate-liquid-a" />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:4.5rem_4.5rem]" />
          </div>

          <div className="print:hidden">
            <SafeBoundary label="kursor">
              <LiquidCursorField />
            </SafeBoundary>
          </div>

          <div className="relative z-10 print:hidden">
            <Loader />
            <SafeBoundary label="banner data">
              <DataErrorBanner />
            </SafeBoundary>
            <SafeBoundary label="navbar">
              <Navbar />
            </SafeBoundary>
            <SafeBoundary label="hero">
              <Hero />
            </SafeBoundary>
            <SafeBoundary label="about">
              <AboutSection />
            </SafeBoundary>
            <SafeBoundary label="marquee">
              <MarqueeBanner />
            </SafeBoundary>
            <SafeBoundary label="pengalaman">
              <ExperienceSection />
            </SafeBoundary>
            <SafeBoundary label="tech stack">
              <TechStackSection />
            </SafeBoundary>
            <SafeBoundary label="proyek">
              <ProjectsSection />
            </SafeBoundary>
            <SafeBoundary label="sertifikat">
              <CertificatesSection />
            </SafeBoundary>
            <SafeBoundary label="modal proyek">
              <ProjectModal />
            </SafeBoundary>
            <SafeBoundary label="modal sertifikat">
              <CertificateModal />
            </SafeBoundary>
            <SafeBoundary label="kontak">
              <ContactSection />
            </SafeBoundary>
            <SafeBoundary label="asisten AI">
              <AIAssistant />
            </SafeBoundary>
            <SafeBoundary label="footer">
              <Footer />
            </SafeBoundary>
            <SafeBoundary label="admin overlay">
              <AdminDashboard />
            </SafeBoundary>
          </div>

          <SafeBoundary label="CV generator">
            <CvGeneratorModal />
          </SafeBoundary>
        </div>
      </PortfolioProvider>
    </ErrorBoundary>
  );
}
