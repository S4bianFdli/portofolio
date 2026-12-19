import React, { useState } from 'react';
import {
  X,
  Lock,
  Key,
  Copy,
  Check,
  RotateCcw,
  Download,
  Upload,
  User,
  FileText,
  Briefcase,
  Layers,
  FolderGit2,
  Award,
  Mail,
  Settings,
  Plus,
  Trash2,
  Eye,
  Clock,
  Globe,
  AlertCircle,
  Database,
  LogOut,
  Loader2
} from 'lucide-react';
import { usePortfolio } from './PortfolioContext';
import { EmailSyncHint } from './EmailSyncHint';
import { setContactEmail } from './contact';
import {
  PortfolioData,
  ExperienceItem,
  ProjectItem,
  CertificateItem,
  TechCategory
} from './portfolio';
import { emptyPortfolioData } from './defaultPortfolio';
import { BOOTSTRAPPED_ADMIN_EMAIL } from './firebase';
import { ImageUploader } from './ImageUploader';

export const AdminDashboard: React.FC = () => {
  const {
    data,
    updateData,
    resetData,
    isAdminOpen,
    setIsAdminOpen,
    isAdminAuthenticated,
    loginAdmin,
    logoutAdmin,
    firebaseUser,
    isAuthReady,
    isFirebaseAdmin,
    authError,
    dbInitialized,
    signInWithGoogle,
    messages,
    markMessageRead,
    deleteMessage,
    secretUrl
  } = usePortfolio();

  // Pin authentication form
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Active tab inside CMS
  const [activeTab, setActiveTab] = useState<
    'profile' | 'about' | 'experience' | 'tech' | 'projects' | 'certificates' | 'messages' | 'seo' | 'settings'
  >('profile');

  // Form local state copy for safe editing
  const [formData, setFormData] = useState<PortfolioData>(data);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sync formData when data changes externally
  React.useEffect(() => {
    setFormData(data);
  }, [data]);

  if (!isAdminOpen) return null;

  // Handle Google Sign-In
  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSigningIn(false);
    }
  };

  // Handle PIN submission
  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = loginAdmin(pinInput);
    if (success) {
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN salah! Silakan coba lagi.');
    }
  };

  // Copy secret admin link
  const handleCopySecretLink = () => {
    navigator.clipboard.writeText(secretUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Save changes to Firebase Firestore
  const handleSaveChanges = async () => {
    setIsSaving(true);
    try {
      const saved = await updateData(formData);
      if (saved) {
        showToast('Perubahan tersimpan ke Firebase & live untuk semua pengunjung!', 'ok');
      } else {
        showToast('Gagal menyimpan ke Firebase. Periksa ukuran file/PDF (maks ~650 KB) atau koneksi.', 'err');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Export data as JSON
  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(formData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `portfolio_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import JSON backup
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed.profile && parsed.about && Array.isArray(parsed.experiences)) {
            const merged: PortfolioData = {
              ...emptyPortfolioData,
              ...parsed,
              certificates: Array.isArray(parsed.certificates)
                ? parsed.certificates
                : emptyPortfolioData.certificates
            };
            setFormData(merged);
            setIsSaving(true);
            const saved = await updateData(merged);
            setIsSaving(false);
            if (saved) {
              showToast('Data backup berhasil diimpor ke Firestore!', 'ok');
            } else {
              showToast('Backup terbaca namun gagal disimpan ke Firestore.', 'err');
            }
          } else {
            showToast('Format file JSON tidak sesuai struktur portfolio.', 'err');
          }
        } catch {
          showToast('Gagal membaca file JSON.', 'err');
        }
      };
    }
  };

  // ===================== AUTH LOADING SCREEN =====================
  if (!isAuthReady) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xl">
        <div className="w-full max-w-sm rounded-3xl liquid-glass p-8 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-sky-500 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Menghubungkan ke Firebase...
          </p>
        </div>
      </div>
    );
  }

  // ===================== FIREBASE GOOGLE AUTH GATE =====================
  if (!isFirebaseAdmin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xl">
        <div className="w-full max-w-md rounded-3xl liquid-glass p-8 relative">
          <button
            onClick={() => setIsAdminOpen(false)}
            className="absolute top-5 right-5 p-2 rounded-full liquid-glass-pill text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl liquid-glass-pill flex items-center justify-center mb-4 text-sky-600 dark:text-sky-300">
            <Database className="w-6 h-6" />
          </div>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
            Login Admin Firebase
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
            Masuk dengan akun Google admin (<code className="font-mono font-semibold">{BOOTSTRAPPED_ADMIN_EMAIL}</code>). Database Firestore kosong akan dibuat otomatis saat Anda berhasil masuk.
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSigningIn}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:opacity-95 text-white font-bold text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 disabled:opacity-50"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menghubungkan...</span>
                </>
              ) : (
                <span>Masuk dengan Google</span>
              )}
            </button>

            {firebaseUser && (
              <button
                type="button"
                onClick={logoutAdmin}
                className="w-full py-2.5 px-4 rounded-xl liquid-glass-pill text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Ganti Akun Google ({firebaseUser.email})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ===================== LOCK SCREEN (If PIN required and not yet logged in) =====================
  if (!isAdminAuthenticated && formData.adminSettings.enablePin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xl">
        <div className="w-full max-w-md rounded-3xl liquid-glass p-8 relative">
          <button
            onClick={() => setIsAdminOpen(false)}
            className="absolute top-5 right-5 p-2 rounded-full liquid-glass-pill text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl liquid-glass-pill flex items-center justify-center mb-4 text-sky-600 dark:text-sky-300">
            <Lock className="w-6 h-6" />
          </div>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
            Akses Panel Admin
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-6">
            Dashboard ini khusus untuk mengelola konten website portofolio. Masukkan PIN keamanan untuk masuk.
          </p>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
                PIN Keamanan
              </label>
              <input
                type="password"
                placeholder="Masukkan PIN..."
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 rounded-xl liquid-input text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {pinError && <p className="text-xs text-rose-500 font-medium mt-1.5">{pinError}</p>}
            </div>

            <div className="p-3 rounded-xl liquid-glass-card text-[11px] text-slate-500 dark:text-slate-300 flex items-center justify-between">
              <span>PIN Bawaan (Default):</span>
              <code className="font-mono font-bold text-slate-900 dark:text-white">admin123</code>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 dark:hover:bg-sky-50 font-bold text-xs uppercase tracking-wider cursor-pointer transition-all"
            >
              Buka Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ===================== FULL ADMIN DASHBOARD =====================
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#eff4fb]/95 dark:bg-[#050811]/95 backdrop-blur-2xl overflow-hidden">
      {/* Top Bar */}
      <header className="h-16 border-b border-white/60 dark:border-white/10 bg-white/65 dark:bg-white/[0.04] backdrop-blur-2xl px-4 sm:px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 flex items-center justify-center font-black text-xs">
            CMS
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold text-neutral-900 dark:text-white leading-tight">
              Portfolio Admin Portal
            </h1>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium">
              Kelola Proyek, Sertifikat &amp; Konten
            </span>
          </div>
        </div>

        {/* Center / Right controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Secret Link Copy Button */}
          <button
            onClick={handleCopySecretLink}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Salin Link Rahasia Dashboard"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Link Tersalin!' : 'Salin Link Khusus'}</span>
          </button>

          {/* Toast Notification */}
          {toast && (
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                toast.type === 'ok'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
              }`}
            >
              {toast.type === 'ok' ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {toast.text}
            </span>
          )}

          {/* Save Button */}
          <button
            onClick={handleSaveChanges}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-50 text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm transition-all whitespace-nowrap flex items-center gap-1.5"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>

          {/* Close & Return to site */}
          <button
            onClick={() => setIsAdminOpen(false)}
            className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            title="Tutup dan Lihat Website"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Logout */}
          <button
            onClick={() => void logoutAdmin()}
            className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            title="Keluar (Logout)"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Tabs */}
        <aside className="w-20 sm:w-64 border-r border-white/60 dark:border-white/10 bg-white/55 dark:bg-white/[0.03] backdrop-blur-xl flex flex-col justify-between p-3 sm:p-4 shrink-0 overflow-y-auto">
          <nav className="space-y-1.5">
            {[
              { id: 'profile', label: 'Profil & Hero', icon: User },
              { id: 'about', label: 'About & Biodata', icon: FileText },
              { id: 'experience', label: 'Pengalaman', icon: Briefcase },
              { id: 'tech', label: 'Tech Stack', icon: Layers },
              { id: 'projects', label: `Projects (${formData.projects.length})`, icon: FolderGit2 },
              { id: 'certificates', label: `Sertifikat (${(formData.certificates || []).length})`, icon: Award },
              { id: 'messages', label: `Pesan Masuk (${messages.filter((m) => !m.read).length})`, icon: Mail },
              { id: 'seo', label: 'SEO & Metadata', icon: Globe },
              { id: 'settings', label: 'Link & Keamanan', icon: Settings }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Firebase status & secret link indicator */}
          <div className="hidden sm:block p-3 rounded-xl liquid-glass-card mt-4 space-y-2">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                Firestore Database:
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                {dbInitialized ? 'Aktif & Tersinkron' : 'Menginisialisasi...'}
              </span>
              {firebaseUser?.email && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                  {firebaseUser.email}
                </span>
              )}
            </div>
            <div className="pt-2 border-t border-slate-200/60 dark:border-white/10">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                Link Rahasia:
              </span>
              <code className="text-[11px] font-mono text-slate-800 dark:text-sky-200 break-all block">
                #{formData.adminSettings.secretSlug}
              </code>
            </div>
          </div>
        </aside>

        {/* Tab Content Panes */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8 bg-transparent">
          <div className="max-w-4xl mx-auto pb-20">
            {toast && (
              <div
                className={`md:hidden mb-4 p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  toast.type === 'ok'
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                }`}
              >
                {toast.type === 'ok' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {toast.text}
              </div>
            )}
            {/* ===================== TAB 1: PROFIL & HERO ===================== */}
            {activeTab === 'profile' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                    Pengaturan Profil &amp; Hero
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Sesuaikan judul nama, teks typewriter, biodata singkat, dan foto avatar profil.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Greeting */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Teks Greeting
                    </label>
                    <input
                      type="text"
                      value={formData.profile.greeting}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          profile: { ...formData.profile, greeting: e.target.value }
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                    />
                  </div>

                  {/* Name */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Nama Panggilan (Hero)
                    </label>
                    <input
                      type="text"
                      value={formData.profile.name}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          profile: { ...formData.profile, name: e.target.value }
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                    />
                  </div>
                </div>

                {/* Typewriter Titles */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Judul Typewriter Berputar (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={formData.profile.titles.join(', ')}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        profile: {
                          ...formData.profile,
                          titles: e.target.value.split(',').map((t) => t.trim()).filter(Boolean)
                        }
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                  />
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Contoh: Frontend Developer, Fullstack Developer, Bot Specialist
                  </p>
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Bio Singkat Hero
                  </label>
                  <textarea
                    rows={4}
                    value={formData.profile.bio}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        profile: { ...formData.profile, bio: e.target.value }
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                  />
                </div>

                {/* CV PDF Uploader (Cloudinary or URL) */}
                <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <ImageUploader
                    label="File CV PDF (Upload ke Cloudinary atau Tempel URL)"
                    value={formData.profile.cvUrl}
                    onChange={(val) =>
                      setFormData({
                        ...formData,
                        profile: { ...formData.profile, cvUrl: val }
                      })
                    }
                    aspectHint="PDF ≤ 10 MB"
                    mode="cv"
                    storageFolder="cv"
                  />
                </div>

                {/* Avatar Image Uploader */}
                <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <ImageUploader
                    label="Foto Profil (Upload JPG/PNG atau Tempel URL)"
                    value={formData.profile.avatarUrl}
                    onChange={(val) =>
                      setFormData({
                        ...formData,
                        profile: { ...formData.profile, avatarUrl: val }
                      })
                    }
                    aspectHint="Rasio 1:1"
                    storageFolder="avatars"
                  />
                </div>

                {/* Stat Badges */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                      Floating Badges di Avatar
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          profile: {
                            ...formData.profile,
                            badges: [
                              ...formData.profile.badges,
                              { id: 'b-' + Date.now(), icon: 'sparkles', text: 'New Badge' }
                            ]
                          }
                        })
                      }
                      className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Badge
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {formData.profile.badges.length === 0 ? (
                      <p className="text-xs text-neutral-400 italic">
                        Belum ada badge. Klik &quot;Tambah Badge&quot; jika ingin menampilkan badge di sekitar foto profil.
                      </p>
                    ) : (
                      formData.profile.badges.map((b, idx) => (
                        <div key={b.id || idx} className="flex gap-2 items-center">
                          <select
                            value={b.icon}
                            onChange={(e) => {
                              const newBadges = [...formData.profile.badges];
                              newBadges[idx].icon = e.target.value as 'clock' | 'code' | 'terminal' | 'sparkles';
                              setFormData({
                                ...formData,
                                profile: { ...formData.profile, badges: newBadges }
                              });
                            }}
                            className="px-2.5 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                          >
                            <option value="sparkles">Sparkles</option>
                            <option value="clock">Clock</option>
                            <option value="code">Code</option>
                            <option value="terminal">Terminal</option>
                          </select>
                          <input
                            type="text"
                            value={b.text}
                            onChange={(e) => {
                              const newBadges = [...formData.profile.badges];
                              newBadges[idx].text = e.target.value;
                              setFormData({
                                ...formData,
                                profile: { ...formData.profile, badges: newBadges }
                              });
                            }}
                            className="flex-1 px-4 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setFormData({
                                ...formData,
                                profile: {
                                  ...formData.profile,
                                  badges: formData.profile.badges.filter((_, i) => i !== idx)
                                }
                              });
                            }}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Hapus Badge"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Social Links */}
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-4">
                    Media Sosial &amp; Kontak Connect
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Instagram URL</label>
                      <input
                        type="text"
                        value={formData.profile.socialLinks.instagram}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            profile: {
                              ...formData.profile,
                              socialLinks: { ...formData.profile.socialLinks, instagram: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">GitHub URL</label>
                      <input
                        type="text"
                        value={formData.profile.socialLinks.github}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            profile: {
                              ...formData.profile,
                              socialLinks: { ...formData.profile.socialLinks, github: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">LinkedIn URL</label>
                      <input
                        type="text"
                        value={formData.profile.socialLinks.linkedin}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            profile: {
                              ...formData.profile,
                              socialLinks: { ...formData.profile.socialLinks, linkedin: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Twitter / X URL</label>
                      <input
                        type="text"
                        placeholder="https://twitter.com/username"
                        value={formData.profile.socialLinks.twitter || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            profile: {
                              ...formData.profile,
                              socialLinks: { ...formData.profile.socialLinks, twitter: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Email Publik</label>
                      <input
                        type="text"
                        value={formData.profile.socialLinks.email}
                        onChange={(e) => setFormData(setContactEmail(formData, e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                      />
                      <EmailSyncHint data={formData} setData={setFormData} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 2: ABOUT & BIODATA ===================== */}
            {activeTab === 'about' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                    Data Diri (About Me)
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Perbarui cerita latar belakang, filosofi kerja (My Approach), dan rincian kontak biodata.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Who Am I
                    </label>
                    <textarea
                      rows={5}
                      value={formData.about.whoAmI}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          about: { ...formData.about, whoAmI: e.target.value }
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                      My Approach
                    </label>
                    <textarea
                      rows={5}
                      value={formData.about.myApproach}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          about: { ...formData.about, myApproach: e.target.value }
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
                  </div>
                </div>

                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-4">
                    Personal Details Grid
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.name}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            about: {
                              ...formData.about,
                              personalDetails: { ...formData.about.personalDetails, name: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Tempat Lahir / Lokasi</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.placeOfBirth}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            about: {
                              ...formData.about,
                              personalDetails: { ...formData.about.personalDetails, placeOfBirth: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Nomor Telepon / WhatsApp</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.phone}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            about: {
                              ...formData.about,
                              personalDetails: { ...formData.about.personalDetails, phone: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">IPK / GPA</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.gpa}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            about: {
                              ...formData.about,
                              personalDetails: { ...formData.about.personalDetails, gpa: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Email Resmi</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.email}
                        onChange={(e) => setFormData(setContactEmail(formData, e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                      <EmailSyncHint data={formData} setData={setFormData} />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Universitas / Pendidikan</label>
                      <input
                        type="text"
                        value={formData.about.personalDetails.education}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            about: {
                              ...formData.about,
                              personalDetails: { ...formData.about.personalDetails, education: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 3: PENGALAMAN (EXPERIENCES) ===================== */}
            {activeTab === 'experience' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                      Timeline Pengalaman Kerja
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Kelola daftar milestone karir yang tampil di timeline interaktif.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const newExp: ExperienceItem = {
                        id: 'exp-' + Date.now(),
                        year: '2026',
                        role: 'Fullstack Developer',
                        company: 'NAMA PERUSAHAAN / PROYEK',
                        description: 'Deskripsi singkat pekerjaan dan kontribusi yang dilakukan.',
                        skills: ['REACT', 'NODE.JS', 'TYPESCRIPT']
                      };
                      setFormData({
                        ...formData,
                        experiences: [newExp, ...formData.experiences]
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Pengalaman
                  </button>
                </div>

                <div className="space-y-4">
                  {formData.experiences.length === 0 ? (
                    <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                      <Briefcase className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                      <p className="text-sm font-semibold text-neutral-500">
                        Belum ada data pengalaman. Klik &quot;Tambah Pengalaman&quot; untuk menambahkan.
                      </p>
                    </div>
                  ) : (
                    formData.experiences.map((exp, idx) => (
                      <div
                        key={exp.id || idx}
                        className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3 relative group"
                      >
                        <button
                          onClick={() => {
                            const updated = formData.experiences.filter((_, i) => i !== idx);
                            setFormData({ ...formData, experiences: updated });
                          }}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pr-10">
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">Tahun / Periode</label>
                            <input
                              type="text"
                              value={exp.year}
                              onChange={(e) => {
                                const updated = [...formData.experiences];
                                updated[idx].year = e.target.value;
                                setFormData({ ...formData, experiences: updated });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">Posisi / Role</label>
                            <input
                              type="text"
                              value={exp.role}
                              onChange={(e) => {
                                const updated = [...formData.experiences];
                                updated[idx].role = e.target.value;
                                setFormData({ ...formData, experiences: updated });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">Perusahaan / Platform</label>
                            <input
                              type="text"
                              value={exp.company}
                              onChange={(e) => {
                                const updated = [...formData.experiences];
                                updated[idx].company = e.target.value;
                                setFormData({ ...formData, experiences: updated });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-bold"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-neutral-400 mb-1">Deskripsi Pekerjaan</label>
                          <textarea
                            rows={2}
                            value={exp.description}
                            onChange={(e) => {
                              const updated = [...formData.experiences];
                              updated[idx].description = e.target.value;
                              setFormData({ ...formData, experiences: updated });
                            }}
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-neutral-400 mb-1">
                            Skills / Tags (Pisahkan dengan koma)
                          </label>
                          <input
                            type="text"
                            value={exp.skills.join(', ')}
                            onChange={(e) => {
                              const updated = [...formData.experiences];
                              updated[idx].skills = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                              setFormData({ ...formData, experiences: updated });
                            }}
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ===================== TAB 4: TECH STACK ===================== */}
            {activeTab === 'tech' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                      Tech Stack &amp; Tools
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Kelola kategori teknologi dan daftar skill yang dikuasai.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const newCat: TechCategory = {
                        id: 'cat-' + Date.now(),
                        category: 'Kategori Baru',
                        description: 'Deskripsi singkat keahlian pada kategori ini.',
                        items: [{ name: 'React' }]
                      };
                      setFormData({
                        ...formData,
                        techStack: [...formData.techStack, newCat]
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Kategori Tech
                  </button>
                </div>

                {formData.techStack.length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <Layers className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada kategori tech stack. Klik &quot;Tambah Kategori Tech&quot; untuk memulai.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {formData.techStack.map((cat, cIdx) => (
                      <div
                        key={cat.id || cIdx}
                        className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4 relative"
                      >
                        <button
                          onClick={() => {
                            setFormData({
                              ...formData,
                              techStack: formData.techStack.filter((_, i) => i !== cIdx)
                            });
                          }}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus Kategori"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pr-10">
                          <div>
                            <label className="block text-xs text-neutral-400 mb-1">Nama Kategori</label>
                            <input
                              type="text"
                              value={cat.category}
                              onChange={(e) => {
                                const updated = [...formData.techStack];
                                updated[cIdx].category = e.target.value;
                                setFormData({ ...formData, techStack: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-neutral-400 mb-1">Deskripsi Singkat</label>
                            <input
                              type="text"
                              value={cat.description}
                              onChange={(e) => {
                                const updated = [...formData.techStack];
                                updated[cIdx].description = e.target.value;
                                setFormData({ ...formData, techStack: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                            />
                          </div>
                        </div>

                        {/* Items */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                              Daftar Teknologi
                            </label>
                            <button
                              onClick={() => {
                                const updated = [...formData.techStack];
                                updated[cIdx].items.push({ name: 'New Skill' });
                                setFormData({ ...formData, techStack: updated });
                              }}
                              className="text-[11px] font-bold text-neutral-800 dark:text-neutral-200 hover:underline cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" /> Tambah Item
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {cat.items.map((item, iIdx) => (
                              <div
                                key={iIdx}
                                className="flex items-center gap-2 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800"
                              >
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) => {
                                    const updated = [...formData.techStack];
                                    updated[cIdx].items[iIdx].name = e.target.value;
                                    setFormData({ ...formData, techStack: updated });
                                  }}
                                  className="flex-1 bg-transparent text-xs font-semibold focus:outline-none min-w-0"
                                />
                                <button
                                  onClick={() => {
                                    const updated = [...formData.techStack];
                                    updated[cIdx].items = updated[cIdx].items.filter((_, i) => i !== iIdx);
                                    setFormData({ ...formData, techStack: updated });
                                  }}
                                  className="text-neutral-400 hover:text-rose-500 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB 5: PROJECTS / WORKS ===================== */}
            {activeTab === 'projects' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                      Upload &amp; Kelola Projects
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Unggah screenshot karya langsung dari perangkat atau masukkan URL, lalu klik Simpan Perubahan.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const newProj: ProjectItem = {
                        id: 'proj-' + Date.now(),
                        title: 'Nama Proyek Baru',
                        category: 'Web App',
                        shortDescription: 'Ringkasan singkat tentang tujuan dan fungsi aplikasi ini.',
                        fullDescription: 'Uraian mendalam tentang arsitektur, tantangan yang diselesaikan, dan dampak dari pembuatan proyek ini.',
                        image: '',
                        pdfUrl: '',
                        videoUrl: '',
                        tags: ['React', 'Tailwind CSS', 'TypeScript'],
                        demoUrl: '',
                        githubUrl: '',
                        features: ['Desain responsif & modern', 'Performa cepat']
                      };
                      setFormData({
                        ...formData,
                        projects: [newProj, ...formData.projects]
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Proyek
                  </button>
                </div>

                {formData.projects.length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <FolderGit2 className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada proyek. Klik &quot;Tambah Proyek&quot; untuk mulai mengunggah karya atau PDF.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {formData.projects.map((proj, pIdx) => (
                    <div
                      key={proj.id || pIdx}
                      className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-5 relative group"
                    >
                      <button
                        onClick={() => {
                          const updated = formData.projects.filter((_, i) => i !== pIdx);
                          setFormData({ ...formData, projects: updated });
                        }}
                        className="absolute top-4 right-4 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Hapus Proyek"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pr-12">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Judul Proyek
                          </label>
                          <input
                            type="text"
                            value={proj.title}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].title = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Kategori
                          </label>
                          <input
                            type="text"
                            value={proj.category}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].category = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                          />
                        </div>
                      </div>

                      <ImageUploader
                        label="Gambar / Thumbnail Proyek (Bisa JPG/PNG/WebP/PDF)"
                        value={proj.image}
                        onChange={(val) => {
                          const updated = [...formData.projects];
                          updated[pIdx].image = val;
                          setFormData({ ...formData, projects: updated });
                        }}
                        aspectHint="Disarankan 16:9 atau PDF"
                        storageFolder="projects"
                      />

                      <ImageUploader
                        label="Dokumen PDF Proyek Resolusi Penuh (Opsional — Scrollable Viewer)"
                        value={proj.pdfUrl || ''}
                        onChange={(val) => {
                          const updated = [...formData.projects];
                          updated[pIdx].pdfUrl = val;
                          setFormData({ ...formData, projects: updated });
                        }}
                        aspectHint="PDF HD ≤ 10 MB"
                        mode="pdf-only"
                        storageFolder="projects"
                      />

                      <ImageUploader
                        label="Video Demo Proyek (Opsional — MP4/WebM Cloudinary)"
                        value={proj.videoUrl || ''}
                        onChange={(val) => {
                          const updated = [...formData.projects];
                          updated[pIdx].videoUrl = val;
                          setFormData({ ...formData, projects: updated });
                        }}
                        aspectHint="Video ≤ 100 MB"
                        mode="video"
                        storageFolder="projects"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Deskripsi Singkat (Kartu)
                          </label>
                          <textarea
                            rows={3}
                            value={proj.shortDescription}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].shortDescription = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Deskripsi Lengkap (Modal Detail)
                          </label>
                          <textarea
                            rows={3}
                            value={proj.fullDescription}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].fullDescription = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs resize-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Live Demo URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://..."
                            value={proj.demoUrl || ''}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].demoUrl = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            GitHub Repository URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://github.com/..."
                            value={proj.githubUrl || ''}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].githubUrl = e.target.value;
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Tags Teknologi (Pisahkan dengan koma)
                          </label>
                          <input
                            type="text"
                            value={proj.tags.join(', ')}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean);
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                            Fitur Unggulan (Pisahkan dengan koma)
                          </label>
                          <input
                            type="text"
                            value={(proj.features || []).join(', ')}
                            onChange={(e) => {
                              const updated = [...formData.projects];
                              updated[pIdx].features = e.target.value.split(',').map((f) => f.trim()).filter(Boolean);
                              setFormData({ ...formData, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB: CERTIFICATES (UPLOAD & CRUD) ===================== */}
            {activeTab === 'certificates' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                      Upload &amp; Kelola Sertifikat
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Unggah foto/scan sertifikat atau penghargaan Anda. Pengunjung dapat memperbesarnya di halaman utama.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const newCert: CertificateItem = {
                        id: 'cert-' + Date.now(),
                        title: 'Sertifikat Kompetensi Baru',
                        issuer: 'Nama Lembaga / Penyelenggara',
                        date: '2026',
                        category: 'Web Engineering',
                        credentialId: '',
                        credentialUrl: '',
                        image: '',
                        description: 'Deskripsi singkat materi atau pencapaian sertifikat ini.'
                      };
                      setFormData({
                        ...formData,
                        certificates: [newCert, ...(formData.certificates || [])]
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Sertifikat
                  </button>
                </div>

                {(formData.certificates || []).length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <Award className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada sertifikat. Klik &quot;Tambah Sertifikat&quot; untuk mulai mengunggah.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {(formData.certificates || []).map((cert, cIdx) => (
                      <div
                        key={cert.id || cIdx}
                        className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-5 relative"
                      >
                        <button
                          onClick={() => {
                            setFormData({
                              ...formData,
                              certificates: (formData.certificates || []).filter((_, i) => i !== cIdx)
                            });
                          }}
                          className="absolute top-5 right-5 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus Sertifikat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pr-12">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Judul Sertifikat
                            </label>
                            <input
                              type="text"
                              value={cert.title}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].title = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Kategori
                            </label>
                            <input
                              type="text"
                              placeholder="Web Engineering / Award"
                              value={cert.category || ''}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].category = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                            />
                          </div>
                        </div>

                        <ImageUploader
                          label="File Sertifikat HD (JPG / PNG / WebP / PDF)"
                          value={cert.image}
                          onChange={(val) => {
                            const updated = [...(formData.certificates || [])];
                            updated[cIdx].image = val;
                            setFormData({ ...formData, certificates: updated });
                          }}
                          aspectHint="HD ≤ 10 MB"
                          storageFolder="certificates"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Lembaga Penerbit
                            </label>
                            <input
                              type="text"
                              value={cert.issuer}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].issuer = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Tahun / Tanggal Terbit
                            </label>
                            <input
                              type="text"
                              value={cert.date}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].date = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Credential ID (Opsional)
                            </label>
                            <input
                              type="text"
                              placeholder="DCD-2026-XXXX"
                              value={cert.credentialId || ''}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].credentialId = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Link Verifikasi Sertifikat (Opsional)
                            </label>
                            <input
                              type="text"
                              placeholder="https://dicoding.com/certificates/..."
                              value={cert.credentialUrl || ''}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].credentialUrl = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-neutral-400 mb-1">
                              Deskripsi Singkat
                            </label>
                            <input
                              type="text"
                              value={cert.description || ''}
                              onChange={(e) => {
                                const updated = [...(formData.certificates || [])];
                                updated[cIdx].description = e.target.value;
                                setFormData({ ...formData, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB 6: PESAN MASUK (INBOX) ===================== */}
            {activeTab === 'messages' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                    Pesan Masuk Pengunjung ({messages.length})
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Pesan yang dikirimkan klien/pengunjung melalui formulir &quot;Contact Me&quot;.
                  </p>
                </div>

                {messages.length === 0 ? (
                  <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800">
                    <Mail className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">Belum ada pesan masuk.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-6 rounded-2xl border transition-all ${
                          msg.read
                            ? 'bg-white dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800'
                            : 'bg-white dark:bg-neutral-900 border-neutral-900 dark:border-white/50 shadow-md'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                              {msg.name}
                            </h3>
                            <span className="text-xs text-neutral-400">({msg.email})</span>
                            {!msg.read && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase">
                                Baru
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-neutral-400 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(msg.date).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>

                        <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed mb-4 bg-neutral-50 dark:bg-neutral-950 p-4 rounded-xl font-normal">
                          {msg.message}
                        </p>

                        <div className="flex items-center gap-3">
                          <a
                            href={`mailto:${msg.email}?subject=Balasan Portofolio ${encodeURIComponent(formData.profile.name || 'Owner')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold"
                          >
                            <Mail className="w-3.5 h-3.5" /> Balas Email
                          </a>

                          {!msg.read && (
                            <button
                              onClick={() => markMessageRead(msg.id)}
                              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            >
                              Tandai Sudah Dibaca
                            </button>
                          )}

                          <button
                            onClick={() => deleteMessage(msg.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 ml-auto"
                            title="Hapus Pesan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB: SEO & METADATA ===================== */}
            {activeTab === 'seo' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Globe className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                      SEO &amp; Social Sharing Metadata
                    </h2>
                  </div>
                  <p className="text-xs text-neutral-500">
                    Konfigurasi meta description, keywords, dan og:image untuk meningkatkan visibilitas di Google Search dan tampilan kartu pratinjau media sosial.
                  </p>
                </div>

                <div className="space-y-6">
                  {/* Meta Page Title */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                        Meta Page Title (&lt;title&gt; &amp; og:title)
                      </label>
                      <span className={`text-[11px] font-mono font-bold ${
                        (formData.seo?.metaTitle?.length || 0) >= 30 && (formData.seo?.metaTitle?.length || 0) <= 60
                          ? 'text-emerald-500'
                          : 'text-neutral-400'
                      }`}>
                        {formData.seo?.metaTitle?.length || 0} / 60 karakter
                      </span>
                    </div>
                    <input
                      type="text"
                      placeholder="Nama – Profesi & Keahlian Utama"
                      value={formData.seo?.metaTitle || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          seo: {
                            ...(formData.seo || { metaTitle: '', metaDescription: '', keywords: '', ogImage: '', author: '' }),
                            metaTitle: e.target.value
                          }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-semibold"
                    />
                  </div>

                  {/* Meta Description */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                        Meta Description (&lt;meta name=&quot;description&quot;&gt;)
                      </label>
                      <span className={`text-[11px] font-mono font-bold ${
                        (formData.seo?.metaDescription?.length || 0) >= 120 && (formData.seo?.metaDescription?.length || 0) <= 160
                          ? 'text-emerald-500'
                          : 'text-amber-500'
                      }`}>
                        {formData.seo?.metaDescription?.length || 0} / 160 karakter
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Ringkasan informatif 1-2 kalimat untuk hasil pencarian Google..."
                      value={formData.seo?.metaDescription || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          seo: {
                            ...(formData.seo || { metaTitle: '', metaDescription: '', keywords: '', ogImage: '', author: '' }),
                            metaDescription: e.target.value
                          }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
                  </div>

                  {/* Keywords */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      Target Keywords / Kata Kunci (Pisahkan dengan koma)
                    </label>
                    <input
                      type="text"
                      placeholder="Fullstack Developer, React, Next.js, Node.js, Surakarta"
                      value={formData.seo?.keywords || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          seo: {
                            ...(formData.seo || { metaTitle: '', metaDescription: '', keywords: '', ogImage: '', author: '' }),
                            keywords: e.target.value
                          }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                    />
                  </div>

                  {/* OG Image */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      OpenGraph Image URL (og:image &amp; twitter:image)
                    </label>
                    <input
                      type="text"
                      placeholder="https://domain-anda.com/og-cover.jpg"
                      value={formData.seo?.ogImage || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          seo: {
                            ...(formData.seo || { metaTitle: '', metaDescription: '', keywords: '', ogImage: '', author: '' }),
                            ogImage: e.target.value
                          }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-mono"
                    />
                  </div>
                </div>

                {/* Live Google & Social Preview */}
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6 space-y-4">
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                    Pratinjau di Google Search
                  </h3>
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 max-w-xl shadow-xs">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-200">
                        {formData.about.personalDetails.name || formData.profile.name || 'Portfolio'}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {formData.seo?.canonicalUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://portfolio.app')}
                      </span>
                    </div>
                    <h4 className="text-base font-medium text-blue-700 dark:text-blue-400 hover:underline line-clamp-1 mb-1">
                      {formData.seo?.metaTitle || formData.profile.name || 'Portfolio'}
                    </h4>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                      {formData.seo?.metaDescription || formData.profile.bio || 'Belum ada deskripsi meta.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 7: SETTINGS & LINK RAHASIA ===================== */}
            {activeTab === 'settings' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                    Link Khusus &amp; Keamanan Admin
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Atur URL link rahasia untuk membuka dashboard ini dan PIN password proteksi.
                  </p>
                </div>

                {/* Secret Link Configuration */}
                <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Key className="w-4 h-4 text-amber-500" />
                    Slug URL Akses Khusus
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Website ini dapat membuka admin panel secara otomatis ketika URL hash cocok. Contoh: jika slug adalah{' '}
                    <code className="text-xs font-bold text-neutral-800 dark:text-neutral-200">admin</code>, Anda dapat
                    mengaksesnya lewat <code className="text-xs font-bold">#admin</code>.
                  </p>

                  <div className="flex gap-2 items-center">
                    <span className="text-xs text-neutral-400 font-mono">#</span>
                    <input
                      type="text"
                      value={formData.adminSettings.secretSlug}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          adminSettings: {
                            ...formData.adminSettings,
                            secretSlug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '')
                          }
                        })
                      }
                      className="w-64 px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-mono font-bold"
                    />
                    <button
                      onClick={handleCopySecretLink}
                      className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      Salin URL Lengkap
                    </button>
                  </div>
                </div>

                {/* PIN Code Configuration */}
                <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Lock className="w-4 h-4 text-emerald-500" />
                    PIN Keamanan
                  </h3>

                  <div className="flex items-center gap-3 mb-2">
                    <input
                      type="checkbox"
                      id="enablePin"
                      checked={formData.adminSettings.enablePin}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          adminSettings: {
                            ...formData.adminSettings,
                            enablePin: e.target.checked
                          }
                        })
                      }
                      className="w-4 h-4 accent-neutral-900"
                    />
                    <label htmlFor="enablePin" className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      Wajibkan memasukkan PIN saat mengakses dashboard
                    </label>
                  </div>

                  {formData.adminSettings.enablePin && (
                    <div className="w-64">
                      <label className="block text-xs text-neutral-400 mb-1">Ubah PIN (saat ini)</label>
                      <input
                        type="text"
                        value={formData.adminSettings.pinCode}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            adminSettings: {
                              ...formData.adminSettings,
                              pinCode: e.target.value
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-mono font-bold"
                      />
                    </div>
                  )}
                </div>

                {/* Backup & Restore */}
                <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Backup &amp; Restore Data
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Unduh file JSON konfigurasi website portofolio Anda sebagai cadangan, atau unggah cadangan yang sudah ada.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={handleExportJSON}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 text-xs font-bold"
                    >
                      <Download className="w-4 h-4" /> Ekspor Backup JSON
                    </button>

                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 text-xs font-bold cursor-pointer">
                      <Upload className="w-4 h-4" /> Impor Backup JSON
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportJSON}
                        className="hidden"
                      />
                    </label>

                    {!confirmReset ? (
                      <button
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold ml-auto cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" /> Kosongkan Database
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          onClick={async () => {
                            setIsSaving(true);
                            try {
                              await resetData();
                              setFormData(emptyPortfolioData);
                              setConfirmReset(false);
                              showToast('Database Firestore berhasil dikosongkan.', 'ok');
                            } catch {
                              showToast('Gagal mengosongkan database Firestore.', 'err');
                            } finally {
                              setIsSaving(false);
                            }
                          }}
                          disabled={isSaving}
                          className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Ya, Kosongkan Semua
                        </button>
                        <button
                          onClick={() => setConfirmReset(false)}
                          className="px-3 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-800 text-xs font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
