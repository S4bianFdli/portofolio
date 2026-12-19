import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  PortfolioData,
  ContactMessage,
  ProjectItem,
  CertificateItem
} from './portfolio';
import { emptyPortfolioData } from './defaultPortfolio';
import { Lang, TranslationBundle, applyTranslations } from './translations';
import { LANG_KEY, TranslateVars, detectLang, translate } from './i18n';
import { DataLoadError, summarizeDataErrors } from './dataError';
import { isSoundEnabled, playGlassSound, setSoundEnabled as persistSoundEnabled } from './soundEffects';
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
  subscribePublicPortfolio,
  subscribeTranslations,
  submitContactMessage
} from './firebase';

interface PortfolioContextType {
  /** Data MENTAH (bahasa asli). Dipakai Admin; jangan dipakai untuk tampilan pengunjung. */
  data: PortfolioData;
  /** Data untuk tampilan pengunjung (sudah diterjemahkan sesuai bahasa yang dipilih). */
  localizedData: PortfolioData;
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Kegagalan memuat data publik (null = normal). */
  dataError: { summary: string; kind: 'network' | 'permission' | 'other' } | null;
  retryDataLoad: () => void;
  t: (key: string, vars?: TranslateVars) => string;
  updateData: (newData: PortfolioData) => Promise<boolean>;
  resetData: () => Promise<void>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  isLoadingScreen: boolean;
  setIsLoadingScreen: (loading: boolean) => void;
  messages: ContactMessage[];
  addMessage: (name: string, email: string, message: string) => Promise<boolean>;
  markMessageRead: (id: string) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  isAdminOpen: boolean;
  setIsAdminOpen: (open: boolean) => void;
  isAdminAuthenticated: boolean;
  loginAdmin: (pin: string) => boolean;
  logoutAdmin: () => Promise<void>;
  firebaseUser: User | null;
  isAuthReady: boolean;
  isFirebaseAdmin: boolean;
  authError: string;
  dbInitialized: boolean;
  signInWithGoogle: () => Promise<boolean>;
  selectedProject: ProjectItem | null;
  setSelectedProject: (project: ProjectItem | null) => void;
  selectedCertificate: CertificateItem | null;
  setSelectedCertificate: (cert: CertificateItem | null) => void;
  isCvGeneratorOpen: boolean;
  setIsCvGeneratorOpen: (open: boolean) => void;
  secretUrl: string;
}

const ADMIN_AUTH_KEY = 'ryhar_admin_pin_authenticated';
const THEME_KEY = 'ryhar_portfolio_theme';

const PortfolioContext = createContext<PortfolioContextType | undefined>(undefined);

export const PortfolioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'dark';
  });

  const [lang, setLangState] = useState<Lang>(() => detectLang());
  const [translationBundle, setTranslationBundle] = useState<TranslationBundle | null>(null);
  const [dataErrors, setDataErrors] = useState<DataLoadError[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const retryDataLoad = useCallback(() => setReloadKey((k) => k + 1), []);
  const dataError = useMemo(
    () =>
      dataErrors.length === 0
        ? null
        : {
            summary: summarizeDataErrors(dataErrors),
            kind: (dataErrors.some((e) => e.kind === 'permission') ? 'permission' : dataErrors.some((e) => e.kind === 'network') ? 'network' : 'other') as 'network' | 'permission' | 'other'
          },
    [dataErrors]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* penyimpanan tidak tersedia */
    }
  }, [lang]);

  // Terjemahan hanya dibaca saat mode bahasa bukan Indonesia (hemat kuota baca Firestore).
  useEffect(() => subscribeTranslations(lang, setTranslationBundle), [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  const t = useCallback((key: string, vars?: TranslateVars) => translate(lang, key, vars), [lang]);

  const [isLoadingScreen, setIsLoadingScreen] = useState<boolean>(true);
  const [data, setData] = useState<PortfolioData>(emptyPortfolioData);
  const localizedData = useMemo(() => applyTranslations(data, lang === 'id' ? null : translationBundle), [data, translationBundle, lang]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [dbInitialized, setDbInitialized] = useState<boolean>(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [isPinAuthenticated, setIsPinAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem(ADMIN_AUTH_KEY) === 'true';
  });
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [selectedProject, setSelectedProjectState] = useState<ProjectItem | null>(null);
  const [selectedCertificate, setSelectedCertificateState] = useState<CertificateItem | null>(null);
  const [isCvGeneratorOpen, setIsCvGeneratorOpenState] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // Subscribe to public portfolio Firestore collections in real time
  useEffect(() => {
    setDataErrors([]);
    const clearPath = (path: string) => setDataErrors((prev) => (prev.some((e) => e.path === path) ? prev.filter((e) => e.path !== path) : prev));
    const unsubPublic = subscribePublicPortfolio({
      onError: (err) => setDataErrors((prev) => [...prev.filter((e) => e.path !== err.path), err]),
      onProfileChange: (partial, existsInDb) => {
        clearPath('portfolio_meta/main');
        setDbInitialized(existsInDb);
        setData((prev) => ({
          ...prev,
          profile: partial.profile,
          about: partial.about,
          seo: partial.seo
        }));
      },
      onExperiencesChange: (experiences) => {
        clearPath('experiences');
        setData((prev) => ({ ...prev, experiences }));
      },
      onTechStackChange: (techStack) => {
        clearPath('tech_stack');
        setData((prev) => ({ ...prev, techStack }));
      },
      onProjectsChange: (projects) => {
        clearPath('projects');
        setData((prev) => ({ ...prev, projects }));
      },
      onCertificatesChange: (certificates) => {
        clearPath('certificates');
        setData((prev) => ({ ...prev, certificates }));
      }
    });

    return () => unsubPublic();
  }, [reloadKey]);

  // Track Firebase Auth state & auto-create empty database when admin signs in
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
          setAuthError(
            `Akun ${user.email || ''} bukan admin terdaftar (${BOOTSTRAPPED_ADMIN_EMAIL}).`
          );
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

  // Update document head SEO tags dynamically from Firestore data
  useEffect(() => {
    if (!data?.seo) return;

    document.title = data.seo.metaTitle || data.profile.name || 'Portfolio';

    const updateMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el && value) {
        el = document.createElement('meta');
        const match = selector.match(/meta\[([a-zA-Z0-9_-]+)="([^"]+)"\]/);
        if (match) {
          el.setAttribute(match[1], match[2]);
          document.head.appendChild(el);
        }
      }
      if (el) {
        el.setAttribute(attr, value);
      }
    };

    updateMeta('meta[name="description"]', 'content', data.seo.metaDescription || '');
    updateMeta('meta[property="og:description"]', 'content', data.seo.metaDescription || '');
    updateMeta('meta[name="twitter:description"]', 'content', data.seo.metaDescription || '');
    updateMeta('meta[property="og:title"]', 'content', data.seo.metaTitle || 'Portfolio');
    updateMeta('meta[name="twitter:title"]', 'content', data.seo.metaTitle || 'Portfolio');
    updateMeta('meta[name="keywords"]', 'content', data.seo.keywords || '');
    updateMeta('meta[property="og:image"]', 'content', data.seo.ogImage || '');
    updateMeta('meta[name="twitter:image"]', 'content', data.seo.ogImage || '');
  }, [data.seo, data.profile.name]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoadingScreen(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const checkAdminAccess = () => {
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const secret = (data?.adminSettings?.secretSlug || 'admin').toLowerCase();

      if (
        hash === `#${secret}` ||
        hash === '#admin' ||
        params.get('admin') === 'true' ||
        params.get('admin') === secret
      ) {
        setIsAdminOpen(true);
      }
    };

    checkAdminAccess();
    window.addEventListener('hashchange', checkAdminAccess);
    return () => window.removeEventListener('hashchange', checkAdminAccess);
  }, [data.adminSettings?.secretSlug]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError('');
    try {
      const user = await signInAdminWithGoogle();
      const adminOk = await checkIsAdminUser(user);
      if (!adminOk) {
        setAuthError(
          `Akun ${user.email || ''} bukan admin terdaftar (${BOOTSTRAPPED_ADMIN_EMAIL}).`
        );
        return false;
      }
      await ensureEmptyDatabaseInitialized(user);
      setDbInitialized(true);
      return true;
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Pastikan popup diizinkan.'
      );
      return false;
    }
  }, []);

  const updateData = useCallback(async (newData: PortfolioData): Promise<boolean> => {
    try {
      await savePortfolioToFirestore(newData);
      setData(newData);
      return true;
    } catch (err) {
      console.error('Gagal menyimpan data ke Firestore:', err);
      return false;
    }
  }, []);

  const resetData = useCallback(async (): Promise<void> => {
    await resetPortfolioInFirestore();
    setData(emptyPortfolioData);
  }, []);

  const toggleTheme = () => {
    playGlassSound('toggle');
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleSound = () => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      persistSoundEnabled(next);
      if (next) {
        playGlassSound('toggle', true);
      }
      return next;
    });
  };

  const setSelectedProject = useCallback((project: ProjectItem | null) => {
    setSelectedProjectState((prev) => {
      if (project && !prev) playGlassSound('open');
      if (!project && prev) playGlassSound('close');
      return project;
    });
  }, []);

  const setSelectedCertificate = useCallback((cert: CertificateItem | null) => {
    setSelectedCertificateState((prev) => {
      if (cert && !prev) playGlassSound('open');
      if (!cert && prev) playGlassSound('close');
      return cert;
    });
  }, []);

  const setIsCvGeneratorOpen = useCallback((open: boolean) => {
    setIsCvGeneratorOpenState((prev) => {
      if (open && !prev) playGlassSound('open');
      if (!open && prev) playGlassSound('close');
      return open;
    });
  }, []);

  const addMessage = useCallback(
    async (name: string, email: string, messageText: string): Promise<boolean> => {
      try {
        await submitContactMessage(name, email, messageText);
        return true;
      } catch (err) {
        console.error('Gagal mengirim pesan ke Firestore:', err);
        return false;
      }
    },
    []
  );

  const markMessageRead = useCallback(async (id: string): Promise<void> => {
    await markContactMessageReadInFirestore(id);
  }, []);

  const deleteMessage = useCallback(async (id: string): Promise<void> => {
    await deleteContactMessageInFirestore(id);
  }, []);

  const loginAdmin = (pin: string) => {
    if (!data.adminSettings.enablePin || pin === data.adminSettings.pinCode) {
      setIsPinAuthenticated(true);
      sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
      return true;
    }
    return false;
  };

  const logoutAdmin = useCallback(async () => {
    await signOutAdmin();
    setIsPinAuthenticated(false);
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
    setIsAdminOpen(false);
    if (window.location.hash.includes('admin')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const isAdminAuthenticated =
    isFirebaseAdmin && (!data.adminSettings.enablePin || isPinAuthenticated);

  const secretUrl = `${
    typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''
  }#${data.adminSettings?.secretSlug || 'admin'}`;

  return (
    <PortfolioContext.Provider
      value={{
        data,
        localizedData,
        lang,
        setLang,
        t,
        dataError,
        retryDataLoad,
        updateData,
        resetData,
        theme,
        toggleTheme,
        soundEnabled,
        toggleSound,
        isLoadingScreen,
        setIsLoadingScreen,
        messages,
        addMessage,
        markMessageRead,
        deleteMessage,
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
        selectedProject,
        setSelectedProject,
        selectedCertificate,
        setSelectedCertificate,
        isCvGeneratorOpen,
        setIsCvGeneratorOpen,
        secretUrl
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export const usePortfolio = () => {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
};

/** Data untuk TAMPILAN pengunjung (diterjemahkan sesuai bahasa). Admin tetap memakai `usePortfolio().data`. */
export const useLocalizedData = (): PortfolioData => usePortfolio().localizedData;

const fallbackT = (key: string, vars?: TranslateVars) => translate(detectLang(), key, vars);

/**
 * Fungsi terjemah teks antarmuka: const t = useT(); t('nav.home')
 * Aman dipakai di luar PortfolioProvider (mis. komponen bersama yang juga tampil di halaman /admin):
 * di sana bahasa mengikuti pilihan tersimpan/bahasa browser.
 */
export const useT = (): ((key: string, vars?: TranslateVars) => string) => {
  const context = useContext(PortfolioContext);
  return context ? context.t : fallbackT;
};
