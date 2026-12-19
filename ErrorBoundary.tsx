import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { detectLang, translate } from './i18n';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: ''
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan saat memuat aplikasi.'
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const lang = detectLang();
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#eff4fb] dark:bg-[#050811] text-slate-900 dark:text-slate-100">
          <div className="max-w-md w-full rounded-3xl liquid-glass p-8 text-center">
            <div className="w-12 h-12 rounded-2xl liquid-glass-pill text-rose-500 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold mb-2">{translate(lang, 'error.title')}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">{translate(lang, 'error.body')}</p>
            <details className="mb-6 text-left">
              <summary className="text-[11px] text-slate-500 cursor-pointer text-center">{translate(lang, 'data.error.details')}</summary>
              <p className="mt-2 text-[11px] text-slate-500 break-words">{this.state.errorMessage}</p>
            </details>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {translate(lang, 'error.reload')}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
