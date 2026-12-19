import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';
import { emptyPortfolioData } from './defaultPortfolio';
import { Lang, TranslationBundle, parseBundle, stringifyBundle } from './translations';
import { DataLoadError, describeDataError } from './dataError';
import {
  CertificateItem,
  ContactMessage,
  ExperienceItem,
  PortfolioData,
  ProjectItem,
  TechCategory
} from './portfolio';

const app = initializeApp(firebaseConfig);
// experimentalAutoDetectLongPolling: kalau koneksi streaming Firestore diblokir (jaringan seluler/proxy/browser dalam aplikasi),
// otomatis beralih ke long-polling sehingga data tetap termuat di HP pengunjung.
function createDb() {
  try {
    return initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, firebaseConfig.firestoreDatabaseId);
  } catch {
    // Sudah diinisialisasi (mis. hot reload): pakai instance yang ada.
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = createDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ynnzstore@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

// ================= SANITIZATION & PAYLOAD BOUNDS (MATCHING BLUEPRINT & RULES) =================
const safeStr = (val: unknown, maxLen: number): string => {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen);
};

const safeId = (val: unknown, prefix: string): string => {
  const raw = typeof val === 'string' ? val.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  return (raw || `${prefix}-${Date.now()}`).slice(0, 128);
};

const safeStrList = (val: unknown, maxItems: number, maxItemLen: number): string[] => {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => safeStr(String(item ?? '').trim(), maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
};

function buildProfilePayload(data: PortfolioData) {
  return {
    greeting: safeStr(data.profile.greeting, 80),
    name: safeStr(data.profile.name, 80),
    titles: safeStrList(data.profile.titles, 12, 80),
    bio: safeStr(data.profile.bio, 1500),
    avatarUrl: safeStr(data.profile.avatarUrl, 900000),
    cvUrl: safeStr(data.profile.cvUrl, 2000),
    badges: (Array.isArray(data.profile.badges) ? data.profile.badges : []).slice(0, 8).map((b, i) => ({
      id: safeId(b.id, `b-${i + 1}`),
      icon: b.icon || 'sparkles',
      text: safeStr(b.text, 120)
    })),
    socialLinks: {
      instagram: safeStr(data.profile.socialLinks?.instagram, 300),
      github: safeStr(data.profile.socialLinks?.github, 300),
      linkedin: safeStr(data.profile.socialLinks?.linkedin, 300),
      twitter: safeStr(data.profile.socialLinks?.twitter, 300),
      email: safeStr(data.profile.socialLinks?.email, 160)
    },
    whoAmI: safeStr(data.about.whoAmI, 2500),
    myApproach: safeStr(data.about.myApproach, 2500),
    personalDetails: {
      name: safeStr(data.about.personalDetails?.name, 120),
      placeOfBirth: safeStr(data.about.personalDetails?.placeOfBirth, 120),
      phone: safeStr(data.about.personalDetails?.phone, 40),
      gpa: safeStr(data.about.personalDetails?.gpa, 20),
      email: safeStr(data.about.personalDetails?.email, 160),
      education: safeStr(data.about.personalDetails?.education, 160)
    },
    seo: {
      metaTitle: safeStr(data.seo?.metaTitle, 160),
      metaDescription: safeStr(data.seo?.metaDescription, 500),
      keywords: safeStr(data.seo?.keywords, 500),
      ogImage: safeStr(data.seo?.ogImage, 900000),
      author: safeStr(data.seo?.author, 120),
      canonicalUrl: safeStr(data.seo?.canonicalUrl, 500)
    },
    isPublic: true
  };
}

function buildAdminConfigPayload(data: PortfolioData) {
  const rawSlug = safeStr(data.adminSettings?.secretSlug, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    secretSlug: rawSlug || 'admin',
    pinCode: safeStr(data.adminSettings?.pinCode, 64),
    enablePin: Boolean(data.adminSettings?.enablePin)
  };
}

function buildExperiencePayload(exp: ExperienceItem, index: number) {
  const id = safeId(exp.id, `exp-${index}`);
  return {
    id,
    year: safeStr(exp.year, 40),
    role: safeStr(exp.role, 120),
    company: safeStr(exp.company, 120),
    description: safeStr(exp.description, 2000),
    skills: safeStrList(exp.skills, 20, 60),
    order: index,
    isPublic: true
  };
}

function buildTechCategoryPayload(cat: TechCategory, index: number) {
  const id = safeId(cat.id, `cat-${index}`);
  return {
    id,
    category: safeStr(cat.category, 120),
    description: safeStr(cat.description, 1000),
    items: (Array.isArray(cat.items) ? cat.items : []).slice(0, 30).map((item) => ({
      name: safeStr(item.name, 80),
      iconName: safeStr(item.iconName || '', 40)
    })),
    order: index,
    isPublic: true
  };
}

function buildProjectPayload(proj: ProjectItem, index: number) {
  const id = safeId(proj.id, `proj-${index}`);
  return {
    id,
    title: safeStr(proj.title, 160),
    category: safeStr(proj.category, 80),
    shortDescription: safeStr(proj.shortDescription, 1000),
    fullDescription: safeStr(proj.fullDescription, 5000),
    image: safeStr(proj.image, 900000),
    pdfUrl: safeStr(proj.pdfUrl || '', 900000),
    videoUrl: safeStr(proj.videoUrl || '', 2000),
    tags: safeStrList(proj.tags, 20, 60),
    demoUrl: safeStr(proj.demoUrl || '', 1000),
    githubUrl: safeStr(proj.githubUrl || '', 1000),
    features: safeStrList(proj.features || [], 25, 250),
    order: index,
    isPublic: true
  };
}

function buildCertificatePayload(cert: CertificateItem, index: number) {
  const id = safeId(cert.id, `cert-${index}`);
  return {
    id,
    title: safeStr(cert.title, 180),
    issuer: safeStr(cert.issuer, 120),
    date: safeStr(cert.date, 60),
    category: safeStr(cert.category || '', 80),
    credentialId: safeStr(cert.credentialId || '', 120),
    credentialUrl: safeStr(cert.credentialUrl || '', 1000),
    image: safeStr(cert.image, 900000),
    description: safeStr(cert.description || '', 2000),
    order: index,
    isPublic: true
  };
}

// ================= AUTH & AUTO-DATABASE CREATION =================
export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists() && adminSnap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export type StorageFolder = 'projects' | 'certificates' | 'cv' | 'avatars';

// Batas file paket gratis Cloudinary (gambar & PDF 10 MB, video 100 MB).
const CLOUD_MAX_BYTES = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 } as const;

/**
 * Unggah file ke Cloudinary (gratis, tanpa upgrade Firebase Blaze).
 * Tanda tangan upload diminta ke /api/upload-sign dan hanya diberikan untuk admin yang login.
 * Mengembalikan secure_url file.
 */
export async function uploadMediaToCloud(
  file: File,
  folder: StorageFolder,
  onProgress?: (percent: number) => void
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk sebagai Admin (Google Sign-In) sebelum mengunggah file.');
  }

  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
  const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';
  const maxBytes = CLOUD_MAX_BYTES[resourceType];
  if (file.size > maxBytes) {
    throw new Error(
      `Ukuran file maksimal ${Math.round(maxBytes / (1024 * 1024))} MB untuk ${isVideo ? 'video' : 'gambar/PDF'} (batas paket gratis Cloudinary).`
    );
  }

  const idToken = await user.getIdToken();
  let signRes: Response;
  try {
    signRes = await fetch('/api/upload-sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ folder, resourceType })
    });
  } catch {
    throw new Error('Tidak dapat menghubungi server upload (/api/upload-sign). Periksa koneksi internet.');
  }
  if (!signRes.ok) {
    if (signRes.status === 404) {
      throw new Error(
        'Endpoint /api/upload-sign tidak ditemukan. Jalankan lewat `npm run dev` (bukan `vite` langsung) atau deploy ke Vercel.'
      );
    }
    let serverMessage = '';
    try {
      serverMessage = ((await signRes.json()) as { message?: string }).message || '';
    } catch {
      /* respons bukan JSON */
    }
    throw new Error(`${serverMessage || `Gagal meminta izin upload dari server (HTTP ${signRes.status}).`} (Diagnosis: buka /api/health)`);
  }
  const sign = (await signRes.json()) as {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    signature: string;
    resourceType: 'image' | 'video';
  };

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sign.apiKey);
  form.append('timestamp', String(sign.timestamp));
  form.append('folder', sign.folder);
  form.append('signature', sign.signature);

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sign.cloudName}/${sign.resourceType}/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Koneksi ke Cloudinary gagal. Periksa internet kamu.'));
    xhr.onload = () => {
      let data: { secure_url?: string; error?: { message?: string } } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* abaikan, ditangani di bawah */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
        resolve(data.secure_url);
      } else {
        reject(new Error(data.error?.message || `Upload ke Cloudinary gagal (HTTP ${xhr.status}).`));
      }
    };
    xhr.send(form);
  });
}

// ================= TERJEMAHAN (koleksi `translations`, satu dokumen per bahasa) =================

/** Berlangganan terjemahan untuk tampilan pengunjung. Jika belum ada / gagal dibaca -> null (tampilkan teks asli). */
export function subscribeTranslations(lang: Lang, onChange: (bundle: TranslationBundle | null) => void): () => void {
  if (lang === 'id') {
    onChange(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'translations', lang),
    (snap) => onChange(snap.exists() ? parseBundle(snap.data().json as string) : null),
    () => onChange(null)
  );
}

/** Admin: baca bundle terjemahan (null kalau belum ada). */
export async function fetchTranslationBundle(lang: Lang = 'en'): Promise<TranslationBundle | null> {
  const snap = await getDoc(doc(db, 'translations', lang));
  return snap.exists() ? parseBundle(snap.data().json as string) : null;
}

/** Admin: simpan bundle terjemahan. */
export async function saveTranslationBundle(bundle: TranslationBundle): Promise<void> {
  await setDoc(doc(db, 'translations', bundle.lang), {
    lang: bundle.lang,
    json: stringifyBundle(bundle),
    updatedAt: new Date().toISOString()
  });
}

/** Admin: hapus semua terjemahan untuk satu bahasa. */
export async function deleteTranslationBundle(lang: Lang = 'en'): Promise<void> {
  await deleteDoc(doc(db, 'translations', lang));
}

/**
 * Automatically creates empty Firestore schema documents (`portfolio_meta/main` & `portfolio_config/admin`)
 * on first admin login if the database has not been initialized yet — with ZERO dummy records.
 */
export async function ensureEmptyDatabaseInitialized(user: User): Promise<boolean> {
  const isAdmin = await checkIsAdminUser(user);
  if (!isAdmin) return false;

  const metaRef = doc(db, 'portfolio_meta', 'main');
  try {
    const metaSnap = await getDoc(metaRef);
    if (!metaSnap.exists()) {
      await setDoc(metaRef, {
        ...buildProfilePayload(emptyPortfolioData),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portfolio_meta/main');
  }

  const configRef = doc(db, 'portfolio_config', 'admin');
  try {
    const configSnap = await getDoc(configRef);
    if (!configSnap.exists()) {
      await setDoc(configRef, {
        ...buildAdminConfigPayload(emptyPortfolioData),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portfolio_config/admin');
  }

  return true;
}

// ================= FULL FIRESTORE SYNC & CRUD =================
export async function savePortfolioToFirestore(nextData: PortfolioData): Promise<void> {
  const metaRef = doc(db, 'portfolio_meta', 'main');
  const configRef = doc(db, 'portfolio_config', 'admin');

  try {
    const [metaSnap, configSnap, expSnap, techSnap, projSnap, certSnap] = await Promise.all([
      getDoc(metaRef),
      getDoc(configRef),
      getDocs(collection(db, 'experiences')),
      getDocs(collection(db, 'tech_stack')),
      getDocs(collection(db, 'projects')),
      getDocs(collection(db, 'certificates'))
    ]);

    const batch = writeBatch(db);

    const profilePayload = buildProfilePayload(nextData);
    if (metaSnap.exists()) {
      batch.set(metaRef, {
        ...profilePayload,
        createdAt: metaSnap.data().createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(metaRef, {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    const adminConfigPayload = buildAdminConfigPayload(nextData);
    if (configSnap.exists()) {
      batch.set(configRef, {
        ...adminConfigPayload,
        createdAt: configSnap.data().createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(configRef, {
        ...adminConfigPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    const syncCollection = <T>(
      colName: string,
      existingDocs: typeof expSnap,
      items: T[],
      builder: (item: T, idx: number) => Record<string, unknown> & { id: string }
    ) => {
      const existingMap = new Map<string, Record<string, unknown>>();
      existingDocs.forEach((d) => existingMap.set(d.id, d.data()));

      const nextIds = new Set<string>();
      items.forEach((item, idx) => {
        const payload = builder(item, idx);
        nextIds.add(payload.id);
        const prev = existingMap.get(payload.id);
        batch.set(doc(db, colName, payload.id), {
          ...payload,
          createdAt: prev?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      existingMap.forEach((_val, docId) => {
        if (!nextIds.has(docId)) {
          batch.delete(doc(db, colName, docId));
        }
      });
    };

    syncCollection('experiences', expSnap, nextData.experiences || [], buildExperiencePayload);
    syncCollection('tech_stack', techSnap, nextData.techStack || [], buildTechCategoryPayload);
    syncCollection('projects', projSnap, nextData.projects || [], buildProjectPayload);
    syncCollection('certificates', certSnap, nextData.certificates || [], buildCertificatePayload);

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portfolio_meta/main');
  }
}

export async function resetPortfolioInFirestore(): Promise<void> {
  await savePortfolioToFirestore(emptyPortfolioData);
}

// ================= CONTACT MESSAGES =================
export async function submitContactMessage(
  name: string,
  email: string,
  messageText: string
): Promise<void> {
  const msgId = safeId(`msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, 'msg');
  const cleanName = safeStr(name.trim(), 120);
  const cleanEmail = safeStr(email.trim(), 160);
  const cleanMessage = safeStr(messageText.trim(), 4000);

  if (!cleanName || !cleanEmail || !cleanMessage) {
    throw new Error('Semua kolom wajib diisi.');
  }

  const path = `contact_messages/${msgId}`;
  try {
    await setDoc(doc(db, 'contact_messages', msgId), {
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      read: false,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markContactMessageReadInFirestore(id: string): Promise<void> {
  const safeDocId = safeId(id, 'msg');
  const path = `contact_messages/${safeDocId}`;
  try {
    await updateDoc(doc(db, 'contact_messages', safeDocId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessageInFirestore(id: string): Promise<void> {
  const safeDocId = safeId(id, 'msg');
  const path = `contact_messages/${safeDocId}`;
  try {
    await deleteDoc(doc(db, 'contact_messages', safeDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ================= REAL-TIME LISTENERS =================
export interface PublicPortfolioHandlers {
  onProfileChange: (
    partial: Pick<PortfolioData, 'profile' | 'about' | 'seo'>,
    existsInDb: boolean
  ) => void;
  onExperiencesChange: (experiences: ExperienceItem[]) => void;
  onTechStackChange: (techStack: TechCategory[]) => void;
  onProjectsChange: (projects: ProjectItem[]) => void;
  onCertificatesChange: (certificates: CertificateItem[]) => void;
  /** Dipanggil jika salah satu langganan data publik gagal (koneksi/izin). Tidak melempar exception. */
  onError?: (error: DataLoadError) => void;
}

export function subscribePublicPortfolio(handlers: PublicPortfolioHandlers): () => void {
  const unsubMeta = onSnapshot(
    doc(db, 'portfolio_meta', 'main'),
    (snap) => {
      if (!snap.exists()) {
        handlers.onProfileChange(
          {
            profile: emptyPortfolioData.profile,
            about: emptyPortfolioData.about,
            seo: emptyPortfolioData.seo
          },
          false
        );
        return;
      }

      const d = snap.data();
      handlers.onProfileChange(
        {
          profile: {
            greeting: d.greeting || '',
            name: d.name || '',
            titles: Array.isArray(d.titles) ? d.titles : [],
            bio: d.bio || '',
            avatarUrl: d.avatarUrl || '',
            cvUrl: d.cvUrl || '',
            badges: Array.isArray(d.badges) ? d.badges : [],
            socialLinks: {
              instagram: d.socialLinks?.instagram || '',
              github: d.socialLinks?.github || '',
              linkedin: d.socialLinks?.linkedin || '',
              twitter: d.socialLinks?.twitter || '',
              email: d.socialLinks?.email || ''
            }
          },
          about: {
            whoAmI: d.whoAmI || '',
            myApproach: d.myApproach || '',
            personalDetails: {
              name: d.personalDetails?.name || '',
              placeOfBirth: d.personalDetails?.placeOfBirth || '',
              phone: d.personalDetails?.phone || '',
              gpa: d.personalDetails?.gpa || '',
              email: d.personalDetails?.email || '',
              education: d.personalDetails?.education || ''
            }
          },
          seo: {
            metaTitle: d.seo?.metaTitle || 'Portfolio',
            metaDescription: d.seo?.metaDescription || '',
            keywords: d.seo?.keywords || '',
            ogImage: d.seo?.ogImage || '',
            author: d.seo?.author || '',
            canonicalUrl: d.seo?.canonicalUrl || ''
          }
        },
        true
      );
    },
    (error) => {
      console.error('Firestore (publik) gagal:', 'portfolio_meta/main', error);
      handlers.onError?.(describeDataError(error, 'portfolio_meta/main'));
    }
  );

  const sortByOrder = <T extends { order?: number }>(list: T[]) =>
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const unsubExp = onSnapshot(
    query(collection(db, 'experiences'), where('isPublic', '==', true)),
    (snap) => {
      const items = sortByOrder(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            year: v.year || '',
            role: v.role || '',
            company: v.company || '',
            description: v.description || '',
            skills: Array.isArray(v.skills) ? v.skills : [],
            order: typeof v.order === 'number' ? v.order : 0
          };
        })
      );
      handlers.onExperiencesChange(items);
    },
    (error) => {
      console.error('Firestore (publik) gagal:', 'experiences', error);
      handlers.onError?.(describeDataError(error, 'experiences'));
    }
  );

  const unsubTech = onSnapshot(
    query(collection(db, 'tech_stack'), where('isPublic', '==', true)),
    (snap) => {
      const items = sortByOrder(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            category: v.category || '',
            description: v.description || '',
            items: Array.isArray(v.items) ? v.items : [],
            order: typeof v.order === 'number' ? v.order : 0
          };
        })
      );
      handlers.onTechStackChange(items);
    },
    (error) => {
      console.error('Firestore (publik) gagal:', 'tech_stack', error);
      handlers.onError?.(describeDataError(error, 'tech_stack'));
    }
  );

  const unsubProj = onSnapshot(
    query(collection(db, 'projects'), where('isPublic', '==', true)),
    (snap) => {
      const items = sortByOrder(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            title: v.title || '',
            category: v.category || '',
            shortDescription: v.shortDescription || '',
            fullDescription: v.fullDescription || '',
            image: v.image || '',
            pdfUrl: v.pdfUrl || '',
            videoUrl: v.videoUrl || '',
            tags: Array.isArray(v.tags) ? v.tags : [],
            demoUrl: v.demoUrl || '',
            githubUrl: v.githubUrl || '',
            features: Array.isArray(v.features) ? v.features : [],
            order: typeof v.order === 'number' ? v.order : 0
          };
        })
      );
      handlers.onProjectsChange(items);
    },
    (error) => {
      console.error('Firestore (publik) gagal:', 'projects', error);
      handlers.onError?.(describeDataError(error, 'projects'));
    }
  );

  const unsubCert = onSnapshot(
    query(collection(db, 'certificates'), where('isPublic', '==', true)),
    (snap) => {
      const items = sortByOrder(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: v.id || d.id,
            title: v.title || '',
            issuer: v.issuer || '',
            date: v.date || '',
            category: v.category || '',
            credentialId: v.credentialId || '',
            credentialUrl: v.credentialUrl || '',
            image: v.image || '',
            description: v.description || '',
            order: typeof v.order === 'number' ? v.order : 0
          };
        })
      );
      handlers.onCertificatesChange(items);
    },
    (error) => {
      console.error('Firestore (publik) gagal:', 'certificates', error);
      handlers.onError?.(describeDataError(error, 'certificates'));
    }
  );

  return () => {
    unsubMeta();
    unsubExp();
    unsubTech();
    unsubProj();
    unsubCert();
  };
}

export function subscribeAdminData(
  onConfigChange: (settings: PortfolioData['adminSettings']) => void,
  onMessagesChange: (messages: ContactMessage[]) => void
): () => void {
  const unsubConfig = onSnapshot(
    doc(db, 'portfolio_config', 'admin'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onConfigChange({
        secretSlug: d.secretSlug || 'admin',
        pinCode: d.pinCode || 'admin123',
        enablePin: Boolean(d.enablePin)
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'portfolio_config/admin');
    }
  );

  const unsubMsgs = onSnapshot(
    collection(db, 'contact_messages'),
    (snap) => {
      const list: ContactMessage[] = snap.docs
        .map((d) => {
          const v = d.data();
          const ts = v.createdAt instanceof Timestamp ? v.createdAt.toDate() : new Date();
          return {
            id: d.id,
            name: v.name || '',
            email: v.email || '',
            message: v.message || '',
            read: Boolean(v.read),
            date: ts.toISOString()
          };
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      onMessagesChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'contact_messages');
    }
  );

  return () => {
    unsubConfig();
    unsubMsgs();
  };
}
