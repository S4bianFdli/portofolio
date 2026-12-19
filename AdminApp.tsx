import React, { useState, useEffect } from 'react';
import {
  Lock,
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
  Check,
  Download,
  Upload,
  RotateCcw,
  Sun,
  Moon,
  Eye,
  LogOut,
  Linkedin,
  Github,
  Twitter,
  Instagram,
  Globe,
  AlertCircle,
  Database,
  Loader2,
  Languages
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { emptyPortfolioData } from './defaultPortfolio';
import {
  PortfolioData,
  ContactMessage,
  ExperienceItem,
  ProjectItem,
  CertificateItem,
  TechCategory
} from './portfolio';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  checkIsAdminUser,
  deleteContactMessageInFirestore,
  ensureEmptyDatabaseInitialized,
  markContactMessageReadInFirestore,
  resetPortfolioInFirestore,
  savePortfolioToFirestore,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAdminData,
  subscribePublicPortfolio
} from './firebase';
import { ImageUploader } from './ImageUploader';
import { AiWriteButton } from './AiWriteButton';
import { TranslationManager } from './TranslationManager';
import { AdminSelfTest } from './AdminSelfTest';
import { EmailSyncHint } from './EmailSyncHint';
import { setContactEmail } from './contact';

const ADMIN_AUTH_KEY = 'ryhar_admin_standalone_auth';
const THEME_KEY = 'ryhar_portfolio_theme';

export const AdminApp: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [data, setData] = useState<PortfolioData>(emptyPortfolioData);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [dbInitialized, setDbInitialized] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem(ADMIN_AUTH_KEY) === 'true';
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<
    'profile' | 'about' | 'experience' | 'tech' | 'projects' | 'certificates' | 'messages' | 'translation' | 'seo' | 'settings'
  >('profile');

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const unsubPublic = subscribePublicPortfolio({
      onProfileChange: (partial, existsInDb) => {
        setDbInitialized(existsInDb);
        setData((prev) => ({
          ...prev,
          profile: partial.profile,
          about: partial.about,
          seo: partial.seo
        }));
      },
      onExperiencesChange: (experiences) => {
        setData((prev) => ({ ...prev, experiences }));
      },
      onTechStackChange: (techStack) => {
        setData((prev) => ({ ...prev, techStack }));
      },
      onProjectsChange: (projects) => {
        setData((prev) => ({ ...prev, projects }));
      },
      onCertificatesChange: (certificates) => {
        setData((prev) => ({ ...prev, certificates }));
      }
    });

    return () => unsubPublic();
  }, []);

  useEffect(() => {
    let unsubAdmin: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError('');

      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }

      if (user) {
        const adminOk = await checkIsAdminUser(user);
        setIsFirebaseAdmin(adminOk);

        if (adminOk) {
          try {
            await ensureEmptyDatabaseInitialized(user);
            setDbInitialized(true);
            unsubAdmin = subscribeAdminData(
              (adminSettings) => {
                setData((prev) => ({ ...prev, adminSettings }));
              },
              (inboxMessages) => {
                setMessages(inboxMessages);
              }
            );
          } catch (err) {
            setAuthError(err instanceof Error ? err.message : 'Gagal inisialisasi database Firestore.');
          }
        } else {
          setMessages([]);
          setAuthError(`Akun ${user.email || ''} bukan admin terdaftar (${BOOTSTRAPPED_ADMIN_EMAIL}).`);
        }
      } else {
        setIsFirebaseAdmin(false);
        setMessages([]);
      }

      setIsAuthReady(true);
    });

    return () => {
      unsubAuth();
      if (unsubAdmin) unsubAdmin();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      const user = await signInAdminWithGoogle();
      const adminOk = await checkIsAdminUser(user);
      if (!adminOk) {
        setAuthError(`Akun ${user.email || ''} bukan admin terdaftar (${BOOTSTRAPPED_ADMIN_EMAIL}).`);
      } else {
        await ensureEmptyDatabaseInitialized(user);
        setDbInitialized(true);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data.adminSettings.enablePin || pinInput === data.adminSettings.pinCode) {
      setIsAuthenticated(true);
      sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
      setPinError('');
    } else {
      setPinError('PIN salah! Silakan coba lagi.');
    }
  };

  const handleLogout = async () => {
    await signOutAdmin();
    setIsAuthenticated(false);
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
  };

  const persistData = async (
    nextData: PortfolioData,
    msg = 'Perubahan tersimpan ke Firebase & live untuk semua pengunjung!'
  ) => {
    setIsSaving(true);
    try {
      await savePortfolioToFirestore(nextData);
      showToast(msg, 'ok');
    } catch {
      showToast('Gagal menyimpan ke Firebase. Periksa ukuran file/PDF (maks ~650 KB) atau koneksi.', 'err');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    void persistData(data);
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `portfolio_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed.profile && parsed.about && Array.isArray(parsed.experiences)) {
            const merged = {
              ...emptyPortfolioData,
              ...parsed,
              certificates: Array.isArray(parsed.certificates)
                ? parsed.certificates
                : emptyPortfolioData.certificates
            };
            setData(merged);
            await persistData(merged, 'Data backup berhasil diimpor ke Firestore!');
          } else {
            showToast('Format JSON tidak sesuai struktur portfolio.', 'err');
          }
        } catch {
          showToast('Gagal membaca file JSON.', 'err');
        }
      };
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      await resetPortfolioInFirestore();
      setData(emptyPortfolioData);
      setConfirmReset(false);
      showToast('Database Firestore berhasil dikosongkan.', 'ok');
    } catch {
      showToast('Gagal mengosongkan database Firestore.', 'err');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteMessage = async (id: string) => {
    await deleteContactMessageInFirestore(id);
  };

  const markMessageRead = async (id: string) => {
    await markContactMessageReadInFirestore(id);
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 bg-[#eff4fb] dark:bg-[#050811]">
        <div className="w-full max-w-sm rounded-3xl liquid-glass p-8 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-sky-500 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Menghubungkan ke Firebase...
          </p>
        </div>
      </div>
    );
  }

  if (!isFirebaseAdmin) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 bg-[#eff4fb] dark:bg-[#050811] overflow-hidden">
        <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-300/35 dark:bg-sky-500/15 blur-[110px]" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-200/40 dark:bg-blue-600/15 blur-[120px]" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl liquid-glass p-8 sm:p-10">
          <div className="flex items-center justify-between mb-6">
            <div className="w-12 h-12 rounded-2xl liquid-glass-pill text-sky-600 dark:text-sky-300 flex items-center justify-center">
              <Database className="w-6 h-6" />
            </div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <h1 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
            Login Admin Firebase
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
            Masuk dengan akun Google admin (<code className="font-mono font-semibold">{BOOTSTRAPPED_ADMIN_EMAIL}</code>). Database Firestore kosong akan dibuat otomatis saat login pertama.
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
                onClick={handleLogout}
                className="w-full py-2.5 px-4 rounded-xl liquid-glass-pill text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Ganti Akun Google ({firebaseUser.email})</span>
              </button>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-200/70 dark:border-white/10 text-center">
            <a
              href="/"
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              ← Kembali ke Website Utama
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && data.adminSettings.enablePin) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 bg-[#eff4fb] dark:bg-[#050811] overflow-hidden">
        <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-300/35 dark:bg-sky-500/15 blur-[110px]" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-200/40 dark:bg-blue-600/15 blur-[120px]" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl liquid-glass p-8 sm:p-10">
          <div className="flex items-center justify-between mb-6">
            <div className="w-12 h-12 rounded-2xl liquid-glass-pill text-sky-600 dark:text-sky-300 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl liquid-glass-pill text-slate-600 dark:text-slate-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <h1 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
            Admin Control Center
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
            Halaman khusus admin (terpisah dari web utama). Masukkan PIN untuk mengelola konten, unggah proyek, dan sertifikat.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
                PIN Akses
              </label>
              <input
                type="password"
                placeholder="Masukkan PIN..."
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 rounded-xl liquid-input text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {pinError && <p className="text-xs text-rose-500 font-semibold mt-1.5">{pinError}</p>}
            </div>

            <div className="p-3 rounded-xl liquid-glass-card text-[11px] text-slate-500 dark:text-slate-300 flex items-center justify-between">
              <span>PIN Bawaan (Default):</span>
              <code className="font-mono font-bold text-slate-900 dark:text-white">admin123</code>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer transition-all"
            >
              Masuk Dashboard
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200/70 dark:border-white/10 text-center">
            <a
              href="/"
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              ← Kembali ke Website Utama
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#eff4fb] dark:bg-[#050811] text-slate-900 dark:text-slate-100 font-sans relative">
      <div className="fixed inset-0 pointer-events-none z-0" aria-hidden="true">
        <div className="absolute -top-32 -left-24 w-[42vw] h-[42vw] rounded-full bg-sky-300/30 dark:bg-sky-500/12 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[38vw] h-[38vw] rounded-full bg-indigo-200/35 dark:bg-blue-600/12 blur-[120px]" />
      </div>
      <header className="h-16 border-b border-white/60 dark:border-white/10 bg-white/65 dark:bg-white/[0.04] backdrop-blur-2xl px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 flex items-center justify-center font-black text-xs">
            CMS
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold leading-tight">
              Portfolio Admin Dashboard
            </h1>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
              Kelola Proyek, Sertifikat &amp; Konten
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {toast && (
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                toast.type === 'ok'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
              }`}
            >
              {toast.type === 'ok' ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {toast.text}
            </span>
          )}

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-50 text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm transition-all whitespace-nowrap flex items-center gap-1.5"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>

          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
            title="Lihat Website Utama"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lihat Web</span>
          </a>

          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 cursor-pointer"
            title="Ganti Tema"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => void handleLogout()}
            className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            title="Keluar (Logout)"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative z-10">
        <aside className="w-20 sm:w-64 border-r border-white/60 dark:border-white/10 bg-white/55 dark:bg-white/[0.03] backdrop-blur-xl p-3 sm:p-4 shrink-0 flex flex-col justify-between overflow-y-auto">
          <nav className="space-y-1.5">
            {[
              { id: 'profile', label: 'Profil & Hero', icon: User },
              { id: 'about', label: 'About & Biodata', icon: FileText },
              { id: 'experience', label: 'Pengalaman', icon: Briefcase },
              { id: 'tech', label: 'Tech Stack', icon: Layers },
              { id: 'projects', label: `Projects (${data.projects.length})`, icon: FolderGit2 },
              { id: 'certificates', label: `Sertifikat (${(data.certificates || []).length})`, icon: Award },
              { id: 'messages', label: `Pesan Masuk (${messages.filter((m) => !m.read).length})`, icon: Mail },
              { id: 'translation', label: 'Terjemahan (EN)', icon: Languages },
              { id: 'seo', label: 'SEO & Metadata', icon: Globe },
              { id: 'settings', label: 'Pengaturan & Backup', icon: Settings }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden sm:block p-3 rounded-xl liquid-glass-card text-[11px] text-neutral-400 mt-4 space-y-1">
            <span className="block font-bold text-neutral-700 dark:text-neutral-300">
              Firestore Database:
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              {dbInitialized ? 'Aktif & Tersinkron' : 'Menginisialisasi...'}
            </span>
            {firebaseUser?.email && (
              <span className="block text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {firebaseUser.email}
              </span>
            )}
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="max-w-4xl mx-auto pb-20">
            {toast && (
              <div
                className={`sm:hidden mb-4 p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  toast.type === 'ok'
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                }`}
              >
                {toast.type === 'ok' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {toast.text}
              </div>
            )}

            {/* TAB 1: PROFILE & HERO */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold">Profil &amp; Hero</h2>
                  <p className="text-xs text-neutral-500">
                    Atur nama tampilan, variasi ketikan typewriter, bio, CV URL, dan unggah foto profil.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                      Teks Greeting
                    </label>
                    <input
                      type="text"
                      value={data.profile.greeting}
                      onChange={(e) =>
                        setData({
                          ...data,
                          profile: { ...data.profile, greeting: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                      Nama Panggilan (Hero)
                    </label>
                    <input
                      type="text"
                      value={data.profile.name}
                      onChange={(e) =>
                        setData({
                          ...data,
                          profile: { ...data.profile, name: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Judul Typewriter Berputar (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={data.profile.titles.join(', ')}
                    onChange={(e) =>
                      setData({
                        ...data,
                        profile: {
                          ...data.profile,
                          titles: e.target.value.split(',').map((t) => t.trim()).filter(Boolean)
                        }
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Bio Singkat Hero
                  </label>
                  <textarea
                    rows={4}
                    value={data.profile.bio}
                    onChange={(e) =>
                      setData({
                        ...data,
                        profile: { ...data.profile, bio: e.target.value }
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                  />
<AiWriteButton
  value={data.profile.bio}
  onChange={(__t: string) => (((e) =>
                      setData({
                        ...data,
                        profile: { ...data.profile, bio: e.target.value }
                      })
                    ) as (e: any) => void)({ target: { value: __t } })}
  kind="bio"
/>
                </div>

                {/* CV PDF Uploader */}
                <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <ImageUploader
                    label="File CV PDF (Upload ke Cloudinary atau Tempel URL)"
                    value={data.profile.cvUrl}
                    onChange={(val) =>
                      setData({
                        ...data,
                        profile: { ...data.profile, cvUrl: val }
                      })
                    }
                    aspectHint="PDF ≤ 10 MB"
                    mode="cv"
                    storageFolder="cv"
                  />
                </div>

                {/* Profile Photo Uploader */}
                <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <ImageUploader
                    label="Foto Profil (Upload JPG/PNG atau Tempel URL)"
                    value={data.profile.avatarUrl}
                    onChange={(val) =>
                      setData({
                        ...data,
                        profile: { ...data.profile, avatarUrl: val }
                      })
                    }
                    aspectHint="Rasio 1:1"
                    storageFolder="avatars"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Floating Badges Avatar
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setData({
                          ...data,
                          profile: {
                            ...data.profile,
                            badges: [
                              ...data.profile.badges,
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
                  <div className="space-y-2">
                    {data.profile.badges.length === 0 ? (
                      <p className="text-xs text-neutral-400 italic">
                        Belum ada badge. Klik &quot;Tambah Badge&quot; untuk menambahkan.
                      </p>
                    ) : (
                      data.profile.badges.map((b, idx) => (
                        <div key={b.id || idx} className="flex gap-2 items-center">
                          <select
                            value={b.icon}
                            onChange={(e) => {
                              const newBadges = [...data.profile.badges];
                              newBadges[idx].icon = e.target.value as 'clock' | 'code' | 'terminal' | 'sparkles';
                              setData({
                                ...data,
                                profile: { ...data.profile, badges: newBadges }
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
                              const newBadges = [...data.profile.badges];
                              newBadges[idx].text = e.target.value;
                              setData({
                                ...data,
                                profile: { ...data.profile, badges: newBadges }
                              });
                            }}
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setData({
                                ...data,
                                profile: {
                                  ...data.profile,
                                  badges: data.profile.badges.filter((_, i) => i !== idx)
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

                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                      Social Media Links
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Tautan profil sosial media otomatis tampil di Hero &amp; Footer.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Linkedin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>LinkedIn URL</span>
                      </label>
                      <input
                        type="url"
                        value={data.profile.socialLinks?.linkedin || ''}
                        onChange={(e) =>
                          setData({
                            ...data,
                            profile: {
                              ...data.profile,
                              socialLinks: { ...data.profile.socialLinks, linkedin: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Github className="w-4 h-4" />
                        <span>GitHub URL</span>
                      </label>
                      <input
                        type="url"
                        value={data.profile.socialLinks?.github || ''}
                        onChange={(e) =>
                          setData({
                            ...data,
                            profile: {
                              ...data.profile,
                              socialLinks: { ...data.profile.socialLinks, github: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Twitter className="w-4 h-4 text-sky-500" />
                        <span>Twitter / X URL</span>
                      </label>
                      <input
                        type="url"
                        value={data.profile.socialLinks?.twitter || ''}
                        onChange={(e) =>
                          setData({
                            ...data,
                            profile: {
                              ...data.profile,
                              socialLinks: { ...data.profile.socialLinks, twitter: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Instagram className="w-4 h-4 text-pink-500" />
                        <span>Instagram URL</span>
                      </label>
                      <input
                        type="url"
                        value={data.profile.socialLinks?.instagram || ''}
                        onChange={(e) =>
                          setData({
                            ...data,
                            profile: {
                              ...data.profile,
                              socialLinks: { ...data.profile.socialLinks, instagram: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5 sm:col-span-2">
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-amber-500" />
                        <span>Email Publik</span>
                      </label>
                      <input
                        type="email"
                        value={data.profile.socialLinks?.email || ''}
                        onChange={(e) => setData(setContactEmail(data, e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                      />
                      <EmailSyncHint data={data} setData={setData} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ABOUT */}
            {activeTab === 'about' && (
              <div className="space-y-6">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold">About &amp; Biodata</h2>
                  <p className="text-xs text-neutral-500">
                    Kelola cerita Who Am I, pendekatan koding, dan rincian kontak.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 mb-1">Who Am I</label>
                    <textarea
                      rows={5}
                      value={data.about.whoAmI}
                      onChange={(e) =>
                        setData({
                          ...data,
                          about: { ...data.about, whoAmI: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
<AiWriteButton
  value={data.about.whoAmI}
  onChange={(__t: string) => (((e) =>
                        setData({
                          ...data,
                          about: { ...data.about, whoAmI: e.target.value }
                        })
                      ) as (e: any) => void)({ target: { value: __t } })}
  kind="about"
/>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 mb-1">My Approach</label>
                    <textarea
                      rows={5}
                      value={data.about.myApproach}
                      onChange={(e) =>
                        setData({
                          ...data,
                          about: { ...data.about, myApproach: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
<AiWriteButton
  value={data.about.myApproach}
  onChange={(__t: string) => (((e) =>
                        setData({
                          ...data,
                          about: { ...data.about, myApproach: e.target.value }
                        })
                      ) as (e: any) => void)({ target: { value: __t } })}
  kind="about"
/>
                  </div>
                </div>

                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4">
                  <h3 className="text-sm font-bold mb-4">Personal Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        value={data.about.personalDetails.name}
                        onChange={(e) =>
                          setData({
                            ...data,
                            about: {
                              ...data.about,
                              personalDetails: { ...data.about.personalDetails, name: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Tempat Lahir</label>
                      <input
                        type="text"
                        value={data.about.personalDetails.placeOfBirth}
                        onChange={(e) =>
                          setData({
                            ...data,
                            about: {
                              ...data.about,
                              personalDetails: { ...data.about.personalDetails, placeOfBirth: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Telepon / WhatsApp</label>
                      <input
                        type="text"
                        value={data.about.personalDetails.phone}
                        onChange={(e) =>
                          setData({
                            ...data,
                            about: {
                              ...data.about,
                              personalDetails: { ...data.about.personalDetails, phone: e.target.value }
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
                        value={data.about.personalDetails.gpa}
                        onChange={(e) =>
                          setData({
                            ...data,
                            about: {
                              ...data.about,
                              personalDetails: { ...data.about.personalDetails, gpa: e.target.value }
                            }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Email</label>
                      <input
                        type="text"
                        value={data.about.personalDetails.email}
                        onChange={(e) => setData(setContactEmail(data, e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm"
                      />
                      <EmailSyncHint data={data} setData={setData} />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-500 mb-1">Pendidikan</label>
                      <input
                        type="text"
                        value={data.about.personalDetails.education}
                        onChange={(e) =>
                          setData({
                            ...data,
                            about: {
                              ...data.about,
                              personalDetails: { ...data.about.personalDetails, education: e.target.value }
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

            {/* TAB 3: EXPERIENCE */}
            {activeTab === 'experience' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold">Pengalaman Kerja</h2>
                    <p className="text-xs text-neutral-500">Timeline karir di website.</p>
                  </div>
                  <button
                    onClick={() => {
                      const newExp: ExperienceItem = {
                        id: 'exp-' + Date.now(),
                        year: '2026',
                        role: 'Fullstack Developer',
                        company: 'PERUSAHAAN / PROYEK BARU',
                        description: 'Deskripsi singkat pekerjaan dan kontribusi.',
                        skills: ['REACT', 'NODE.JS', 'TAILWIND CSS']
                      };
                      setData({ ...data, experiences: [newExp, ...data.experiences] });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Pengalaman
                  </button>
                </div>

                <div className="space-y-4">
                  {data.experiences.length === 0 ? (
                    <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                      <Briefcase className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                      <p className="text-sm font-semibold text-neutral-500">
                        Belum ada data pengalaman. Klik &quot;Tambah Pengalaman&quot; untuk menambahkan.
                      </p>
                    </div>
                  ) : (
                    data.experiences.map((exp, idx) => (
                      <div
                        key={exp.id || idx}
                        className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3 relative"
                      >
                        <button
                          onClick={() => {
                            setData({
                              ...data,
                              experiences: data.experiences.filter((_, i) => i !== idx)
                            });
                          }}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pr-10">
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">Tahun</label>
                            <input
                              type="text"
                              value={exp.year}
                              onChange={(e) => {
                                const updated = [...data.experiences];
                                updated[idx].year = e.target.value;
                                setData({ ...data, experiences: updated });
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
                                const updated = [...data.experiences];
                                updated[idx].role = e.target.value;
                                setData({ ...data, experiences: updated });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">Perusahaan</label>
                            <input
                              type="text"
                              value={exp.company}
                              onChange={(e) => {
                                const updated = [...data.experiences];
                                updated[idx].company = e.target.value;
                                setData({ ...data, experiences: updated });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-bold"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-neutral-400 mb-1">Deskripsi</label>
                          <textarea
                            rows={2}
                            value={exp.description}
                            onChange={(e) => {
                              const updated = [...data.experiences];
                              updated[idx].description = e.target.value;
                              setData({ ...data, experiences: updated });
                            }}
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
<AiWriteButton
  value={exp.description}
  onChange={(__t: string) => (((e) => {
                              const updated = [...data.experiences];
                              updated[idx].description = e.target.value;
                              setData({ ...data, experiences: updated });
                            }) as (e: any) => void)({ target: { value: __t } })}
  kind="experience"
  context={[exp.role, exp.company].filter(Boolean).join(' - ')}
/>
                        </div>

                        <div>
                          <label className="block text-[11px] text-neutral-400 mb-1">Skills Tags</label>
                          <input
                            type="text"
                            value={exp.skills.join(', ')}
                            onChange={(e) => {
                              const updated = [...data.experiences];
                              updated[idx].skills = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                              setData({ ...data, experiences: updated });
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

            {/* TAB 4: TECH STACK */}
            {activeTab === 'tech' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold">Tech Stack</h2>
                    <p className="text-xs text-neutral-500">Kelola kategori dan teknologi (otomatis sinkron dengan 3D Tech Sphere).</p>
                  </div>
                  <button
                    onClick={() => {
                      const newCat: TechCategory = {
                        id: 'cat-' + Date.now(),
                        category: 'Kategori Baru',
                        description: 'Deskripsi singkat keahlian pada kategori ini.',
                        items: [{ name: 'React' }]
                      };
                      setData({ ...data, techStack: [...data.techStack, newCat] });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Kategori Tech
                  </button>
                </div>

                {data.techStack.length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <Layers className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada kategori tech stack. Klik &quot;Tambah Kategori Tech&quot; untuk memulai.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {data.techStack.map((cat, cIdx) => (
                      <div
                        key={cat.id || cIdx}
                        className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3 relative"
                      >
                        <button
                          onClick={() => {
                            setData({
                              ...data,
                              techStack: data.techStack.filter((_, i) => i !== cIdx)
                            });
                          }}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus Kategori"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-10">
                          <input
                            type="text"
                            value={cat.category}
                            onChange={(e) => {
                              const updated = [...data.techStack];
                              updated[cIdx].category = e.target.value;
                              setData({ ...data, techStack: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-bold"
                          />
                          <input
                            type="text"
                            value={cat.description}
                            onChange={(e) => {
                              const updated = [...data.techStack];
                              updated[cIdx].description = e.target.value;
                              setData({ ...data, techStack: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs"
                          />
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Daftar Teknologi</span>
                          <button
                            onClick={() => {
                              const updated = [...data.techStack];
                              updated[cIdx].items.push({ name: 'Skill Baru' });
                              setData({ ...data, techStack: updated });
                            }}
                            className="text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Tambah Item
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                          {cat.items.map((item, iIdx) => (
                            <div
                              key={iIdx}
                              className="flex items-center gap-2 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800"
                            >
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => {
                                  const updated = [...data.techStack];
                                  updated[cIdx].items[iIdx].name = e.target.value;
                                  setData({ ...data, techStack: updated });
                                }}
                                className="flex-1 bg-transparent text-xs font-semibold focus:outline-none min-w-0"
                              />
                              <button
                                onClick={() => {
                                  const updated = [...data.techStack];
                                  updated[cIdx].items = updated[cIdx].items.filter((_, i) => i !== iIdx);
                                  setData({ ...data, techStack: updated });
                                }}
                                className="text-neutral-400 hover:text-rose-500 cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: PROJECTS (WITH IMAGE UPLOADER) */}
            {activeTab === 'projects' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold">Upload &amp; Kelola Projects</h2>
                    <p className="text-xs text-neutral-500">
                      Unggah screenshot karya langsung dari perangkat atau masukkan URL, lalu klik Simpan Perubahan.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const newProj: ProjectItem = {
                        id: 'proj-' + Date.now(),
                        title: 'Proyek Baru',
                        category: 'Web App',
                        shortDescription: 'Ringkasan singkat tujuan dan fungsi aplikasi ini.',
                        fullDescription: 'Penjelasan lengkap mengenai arsitektur, fitur utama, dan teknologi yang digunakan.',
                        image: '',
                        pdfUrl: '',
                        videoUrl: '',
                        tags: ['React', 'TypeScript', 'Tailwind CSS'],
                        demoUrl: '',
                        githubUrl: '',
                        features: ['Desain responsif & modern', 'Performa cepat']
                      };
                      setData({ ...data, projects: [newProj, ...data.projects] });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Proyek
                  </button>
                </div>

                {data.projects.length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <FolderGit2 className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada proyek. Klik &quot;Tambah Proyek&quot; untuk mulai mengunggah karya atau PDF.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {data.projects.map((proj, pIdx) => (
                    <div
                      key={proj.id || pIdx}
                      className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-5 relative"
                    >
                      <button
                        onClick={() => {
                          setData({
                            ...data,
                            projects: data.projects.filter((_, i) => i !== pIdx)
                          });
                        }}
                        className="absolute top-5 right-5 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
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
                              const updated = [...data.projects];
                              updated[pIdx].title = e.target.value;
                              setData({ ...data, projects: updated });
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
                              const updated = [...data.projects];
                              updated[pIdx].category = e.target.value;
                              setData({ ...data, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                          />
                        </div>
                      </div>

                      <ImageUploader
                        label="Gambar / Thumbnail Proyek (Bisa JPG/PNG/WebP/PDF)"
                        value={proj.image}
                        onChange={(val) => {
                          const updated = [...data.projects];
                          updated[pIdx].image = val;
                          setData({ ...data, projects: updated });
                        }}
                        aspectHint="Disarankan 16:9 atau PDF"
                        storageFolder="projects"
                      />

                      <ImageUploader
                        label="Dokumen PDF Proyek Resolusi Penuh (Opsional — Scrollable Viewer)"
                        value={proj.pdfUrl || ''}
                        onChange={(val) => {
                          const updated = [...data.projects];
                          updated[pIdx].pdfUrl = val;
                          setData({ ...data, projects: updated });
                        }}
                        aspectHint="PDF HD ≤ 10 MB"
                        mode="pdf-only"
                        storageFolder="projects"
                      />

                      <ImageUploader
                        label="Video Demo Proyek (Opsional — MP4/WebM Cloudinary)"
                        value={proj.videoUrl || ''}
                        onChange={(val) => {
                          const updated = [...data.projects];
                          updated[pIdx].videoUrl = val;
                          setData({ ...data, projects: updated });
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
                              const updated = [...data.projects];
                              updated[pIdx].shortDescription = e.target.value;
                              setData({ ...data, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs resize-none"
                          />
<AiWriteButton
  value={proj.shortDescription}
  onChange={(__t: string) => (((e) => {
                              const updated = [...data.projects];
                              updated[pIdx].shortDescription = e.target.value;
                              setData({ ...data, projects: updated });
                            }) as (e: any) => void)({ target: { value: __t } })}
  kind="project-short"
  context={proj.title}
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
                              const updated = [...data.projects];
                              updated[pIdx].fullDescription = e.target.value;
                              setData({ ...data, projects: updated });
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs resize-none"
                          />
<AiWriteButton
  value={proj.fullDescription}
  onChange={(__t: string) => (((e) => {
                              const updated = [...data.projects];
                              updated[pIdx].fullDescription = e.target.value;
                              setData({ ...data, projects: updated });
                            }) as (e: any) => void)({ target: { value: __t } })}
  kind="project-full"
  context={proj.title}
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
                              const updated = [...data.projects];
                              updated[pIdx].demoUrl = e.target.value;
                              setData({ ...data, projects: updated });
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
                              const updated = [...data.projects];
                              updated[pIdx].githubUrl = e.target.value;
                              setData({ ...data, projects: updated });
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
                              const updated = [...data.projects];
                              updated[pIdx].tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean);
                              setData({ ...data, projects: updated });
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
                              const updated = [...data.projects];
                              updated[pIdx].features = e.target.value.split(',').map((f) => f.trim()).filter(Boolean);
                              setData({ ...data, projects: updated });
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

            {/* TAB 6: CERTIFICATES (NEW!) */}
            {activeTab === 'certificates' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold">Upload &amp; Kelola Sertifikat</h2>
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
                      setData({ ...data, certificates: [newCert, ...(data.certificates || [])] });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Sertifikat
                  </button>
                </div>

                {(data.certificates || []).length === 0 ? (
                  <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    <Award className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-neutral-500">
                      Belum ada sertifikat. Klik &quot;Tambah Sertifikat&quot; untuk mulai mengunggah.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {(data.certificates || []).map((cert, cIdx) => (
                      <div
                        key={cert.id || cIdx}
                        className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-5 relative"
                      >
                        <button
                          onClick={() => {
                            setData({
                              ...data,
                              certificates: (data.certificates || []).filter((_, i) => i !== cIdx)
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].title = e.target.value;
                                setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].category = e.target.value;
                                setData({ ...data, certificates: updated });
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                            />
                          </div>
                        </div>

                        <ImageUploader
                          label="File Sertifikat HD (JPG / PNG / WebP / PDF)"
                          value={cert.image}
                          onChange={(val) => {
                            const updated = [...(data.certificates || [])];
                            updated[cIdx].image = val;
                            setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].issuer = e.target.value;
                                setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].date = e.target.value;
                                setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].credentialId = e.target.value;
                                setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].credentialUrl = e.target.value;
                                setData({ ...data, certificates: updated });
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
                                const updated = [...(data.certificates || [])];
                                updated[cIdx].description = e.target.value;
                                setData({ ...data, certificates: updated });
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

            {/* TAB 7: INBOX */}
            {activeTab === 'messages' && (
              <div className="space-y-6">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold">Pesan Masuk ({messages.length})</h2>
                  <p className="text-xs text-neutral-500">
                    Pesan pengunjung dari formulir Contact Me di website.
                  </p>
                </div>

                {messages.length === 0 ? (
                  <div className="p-12 text-center bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-neutral-400 text-sm">
                    Belum ada pesan masuk.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">{m.name}</span>
                            <span className="text-xs text-neutral-400">({m.email})</span>
                          </div>
                          <span className="text-xs text-neutral-400">
                            {new Date(m.date).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm bg-neutral-50 dark:bg-neutral-950 p-3 rounded-xl">
                          {m.message}
                        </p>
                        <div className="flex gap-2 pt-1">
                          <a
                            href={`mailto:${m.email}`}
                            className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold"
                          >
                            Balas
                          </a>
                          {!m.read && (
                            <button
                              onClick={() => markMessageRead(m.id)}
                              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-semibold cursor-pointer"
                            >
                              Tandai Dibaca
                            </button>
                          )}
                          <button
                            onClick={() => deleteMessage(m.id)}
                            className="px-3 py-1.5 rounded-lg text-rose-500 hover:bg-rose-50 text-xs font-semibold ml-auto cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: TERJEMAHAN EN */}
            {activeTab === 'translation' && <TranslationManager data={data} showToast={showToast} />}

            {/* TAB 8: SEO */}
            {activeTab === 'seo' && (
              <div className="space-y-6">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Globe className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                    <h2 className="text-xl font-bold">SEO &amp; Social Sharing Metadata</h2>
                  </div>
                  <p className="text-xs text-neutral-500">
                    Konfigurasi meta description, keywords, dan og:image untuk Google Search dan social preview.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      Meta Page Title
                    </label>
                    <input
                      type="text"
                      value={data.seo?.metaTitle || ''}
                      onChange={(e) =>
                        setData({
                          ...data,
                          seo: { ...(data.seo || emptyPortfolioData.seo), metaTitle: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-semibold"
                    />
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      Meta Description
                    </label>
                    <textarea
                      rows={3}
                      value={data.seo?.metaDescription || ''}
                      onChange={(e) =>
                        setData({
                          ...data,
                          seo: { ...(data.seo || emptyPortfolioData.seo), metaDescription: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm resize-none"
                    />
<AiWriteButton
  value={data.seo?.metaDescription || ''}
  onChange={(__t: string) => (((e) =>
                        setData({
                          ...data,
                          seo: { ...(data.seo || emptyPortfolioData.seo), metaDescription: e.target.value }
                        })
                      ) as (e: any) => void)({ target: { value: __t } })}
  kind="seo"
/>
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      Keywords (Pisahkan dengan koma)
                    </label>
                    <input
                      type="text"
                      value={data.seo?.keywords || ''}
                      onChange={(e) =>
                        setData({
                          ...data,
                          seo: { ...(data.seo || emptyPortfolioData.seo), keywords: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm"
                    />
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                      Canonical URL (Opsional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://domain-anda.com"
                      value={data.seo?.canonicalUrl || ''}
                      onChange={(e) =>
                        setData({
                          ...data,
                          seo: { ...(data.seo || emptyPortfolioData.seo), canonicalUrl: e.target.value }
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 9: SETTINGS & BACKUP */}
            {activeTab === 'settings' && (
              <div className="space-y-6">
                <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <h2 className="text-xl font-bold">Keamanan &amp; Backup</h2>
                  <p className="text-xs text-neutral-500">
                    Pengaturan PIN proteksi, unduh cadangan JSON, atau reset data.
                  </p>
                </div>

                <AdminSelfTest />

                <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <h3 className="text-sm font-bold">PIN Proteksi Halaman Admin</h3>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="enablePinAdmin"
                      checked={data.adminSettings.enablePin}
                      onChange={(e) =>
                        setData({
                          ...data,
                          adminSettings: { ...data.adminSettings, enablePin: e.target.checked }
                        })
                      }
                      className="w-4 h-4 accent-neutral-900"
                    />
                    <label htmlFor="enablePinAdmin" className="text-xs font-semibold">
                      Wajibkan memasukkan PIN saat membuka admin.html
                    </label>
                  </div>

                  {data.adminSettings.enablePin && (
                    <div className="w-56">
                      <label className="block text-xs text-neutral-400 mb-1">Ganti PIN</label>
                      <input
                        type="text"
                        value={data.adminSettings.pinCode}
                        onChange={(e) =>
                          setData({
                            ...data,
                            adminSettings: { ...data.adminSettings, pinCode: e.target.value }
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-mono font-bold"
                      />
                    </div>
                  )}
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <h3 className="text-sm font-bold">Backup &amp; Restore Data</h3>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={handleExportJSON}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-4 h-4" /> Ekspor Backup JSON
                    </button>

                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold cursor-pointer">
                      <Upload className="w-4 h-4" /> Impor Backup JSON
                      <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
                    </label>

                    {!confirmReset ? (
                      <button
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-bold ml-auto cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" /> Kosongkan Database
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          onClick={handleReset}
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
