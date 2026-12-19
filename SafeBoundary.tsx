import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Nama bagian (untuk log di Console). */
  label?: string;
  /** Tampilan pengganti jika bagian ini gagal; default: tidak menampilkan apa pun. */
  fallback?: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * Pembatas error per bagian: kalau satu bagian gagal dirender (mis. animasi 3D di HP tanpa WebGL),
 * hanya bagian itu yang disembunyikan; sisa halaman tetap tampil. ErrorBoundary global hanya jadi pelindung terakhir.
 */
export class SafeBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn(`[${this.props.label || 'bagian'}] gagal dirender dan disembunyikan:`, error, info.componentStack);
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
