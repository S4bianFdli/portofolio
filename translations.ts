// Mesin terjemahan konten portofolio (murni, tanpa React/Firebase) supaya mudah dites.
// Terjemahan disimpan terpisah dari data asli dan HANYA dipakai untuk tampilan pengunjung.
import type { PortfolioData } from './portfolio';

export type Lang = 'id' | 'en';

export interface TranslationEntry {
  /** teks terjemahan */
  t: string;
  /** hash teks sumber saat diterjemahkan; kalau teks asli berubah, terjemahan dianggap usang */
  h: string;
}

export interface TranslationBundle {
  v: 1;
  lang: Lang;
  entries: Record<string, TranslationEntry>;
}

export type RowStatus = 'ok' | 'missing' | 'stale';

export interface TranslationRow {
  key: string;
  label: string;
  source: string;
  translation: string;
  status: RowStatus;
}

/** FNV-1a 32-bit -> hex. Cukup untuk mendeteksi perubahan teks. */
export function hashText(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function emptyBundle(lang: Lang = 'en'): TranslationBundle {
  return { v: 1, lang, entries: {} };
}

export function parseBundle(json: string | null | undefined): TranslationBundle | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json);
    if (!raw || raw.v !== 1 || typeof raw.entries !== 'object' || raw.entries === null) return null;
    const entries: Record<string, TranslationEntry> = {};
    for (const [k, v] of Object.entries(raw.entries as Record<string, any>)) {
      if (v && typeof v.t === 'string' && typeof v.h === 'string') entries[k] = { t: v.t, h: v.h };
    }
    return { v: 1, lang: raw.lang === 'id' ? 'id' : 'en', entries };
  } catch {
    return null;
  }
}

export function stringifyBundle(bundle: TranslationBundle): string {
  return JSON.stringify(bundle);
}

/** Semua teks yang layak diterjemahkan (nama, perusahaan, tag, tautan, dll. sengaja tidak). */
export function collectTranslatable(data: PortfolioData): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.trim()) out[key] = value;
  };

  add('profile.greeting', data.profile.greeting);
  add('profile.bio', data.profile.bio);
  (data.profile.titles || []).forEach((t, i) => add(`profile.titles.${i}`, t));
  (data.profile.badges || []).forEach((b) => add(`profile.badges.${b.id}`, b.text));

  add('about.whoAmI', data.about.whoAmI);
  add('about.myApproach', data.about.myApproach);
  add('about.education', data.about.personalDetails.education);

  data.experiences.forEach((e) => {
    add(`exp.${e.id}.role`, e.role);
    add(`exp.${e.id}.description`, e.description);
  });
  data.techStack.forEach((c) => {
    add(`tech.${c.id}.category`, c.category);
    add(`tech.${c.id}.description`, c.description);
  });
  data.projects.forEach((p) => {
    add(`proj.${p.id}.category`, p.category);
    add(`proj.${p.id}.shortDescription`, p.shortDescription);
    add(`proj.${p.id}.fullDescription`, p.fullDescription);
    (p.features || []).forEach((f, i) => add(`proj.${p.id}.features.${i}`, f));
  });
  (data.certificates || []).forEach((c) => {
    add(`cert.${c.id}.category`, c.category);
    add(`cert.${c.id}.description`, c.description);
  });
  return out;
}

/** Kembalikan salinan data dengan teks diganti terjemahan yang MASIH valid (hash cocok). */
export function applyTranslations(data: PortfolioData, bundle: TranslationBundle | null | undefined): PortfolioData {
  if (!bundle || Object.keys(bundle.entries).length === 0) return data;
  const tr = (key: string, src: string): string => {
    if (!src) return src;
    const e = bundle.entries[key];
    return e && e.t.trim() && e.h === hashText(src) ? e.t : src;
  };
  const trOpt = (key: string, src?: string): string | undefined => (src === undefined ? src : tr(key, src));

  return {
    ...data,
    profile: {
      ...data.profile,
      greeting: tr('profile.greeting', data.profile.greeting),
      bio: tr('profile.bio', data.profile.bio),
      titles: (data.profile.titles || []).map((t, i) => tr(`profile.titles.${i}`, t)),
      badges: (data.profile.badges || []).map((b) => ({ ...b, text: tr(`profile.badges.${b.id}`, b.text) }))
    },
    about: {
      ...data.about,
      whoAmI: tr('about.whoAmI', data.about.whoAmI),
      myApproach: tr('about.myApproach', data.about.myApproach),
      personalDetails: {
        ...data.about.personalDetails,
        education: tr('about.education', data.about.personalDetails.education)
      }
    },
    experiences: data.experiences.map((e) => ({
      ...e,
      role: tr(`exp.${e.id}.role`, e.role),
      description: tr(`exp.${e.id}.description`, e.description)
    })),
    techStack: data.techStack.map((c) => ({
      ...c,
      category: tr(`tech.${c.id}.category`, c.category),
      description: tr(`tech.${c.id}.description`, c.description)
    })),
    projects: data.projects.map((p) => ({
      ...p,
      category: tr(`proj.${p.id}.category`, p.category),
      shortDescription: tr(`proj.${p.id}.shortDescription`, p.shortDescription),
      fullDescription: tr(`proj.${p.id}.fullDescription`, p.fullDescription),
      features: p.features ? p.features.map((f, i) => tr(`proj.${p.id}.features.${i}`, f)) : p.features
    })),
    certificates: (data.certificates || []).map((c) => ({
      ...c,
      category: trOpt(`cert.${c.id}.category`, c.category),
      description: trOpt(`cert.${c.id}.description`, c.description)
    }))
  };
}

/** Label manusiawi untuk satu key (dipakai di panel Admin). */
export function describeKey(data: PortfolioData, key: string): string {
  const [group, a, b, c] = key.split('.');
  const fieldName: Record<string, string> = {
    bio: 'Bio', greeting: 'Sapaan', whoAmI: 'Who Am I', myApproach: 'My Approach', education: 'Pendidikan',
    role: 'Posisi', description: 'Deskripsi', category: 'Kategori', shortDescription: 'Deskripsi singkat',
    fullDescription: 'Deskripsi lengkap'
  };
  switch (group) {
    case 'profile':
      if (a === 'titles') return `Profil › Judul #${Number(b) + 1}`;
      if (a === 'badges') return `Profil › Badge`;
      return `Profil › ${fieldName[a] || a}`;
    case 'about':
      return `About › ${fieldName[a] || a}`;
    case 'exp': {
      const e = data.experiences.find((x) => x.id === a);
      return `Pengalaman › ${e ? `${e.role || e.company}` : a} › ${fieldName[b] || b}`;
    }
    case 'tech': {
      const t = data.techStack.find((x) => x.id === a);
      return `Tech Stack › ${t ? t.category : a} › ${fieldName[b] || b}`;
    }
    case 'proj': {
      const p = data.projects.find((x) => x.id === a);
      const field = b === 'features' ? `Fitur #${Number(c) + 1}` : fieldName[b] || b;
      return `Proyek › ${p ? p.title : a} › ${field}`;
    }
    case 'cert': {
      const ce = (data.certificates || []).find((x) => x.id === a);
      return `Sertifikat › ${ce ? ce.title : a} › ${fieldName[b] || b}`;
    }
    default:
      return key;
  }
}

/** Daftar baris untuk panel Admin: status ok / missing / stale per teks. */
export function buildRows(data: PortfolioData, bundle: TranslationBundle | null | undefined): TranslationRow[] {
  const src = collectTranslatable(data);
  return Object.keys(src).map((key) => {
    const source = src[key];
    const e = bundle?.entries[key];
    let status: RowStatus = 'missing';
    if (e && e.t.trim()) status = e.h === hashText(source) ? 'ok' : 'stale';
    return { key, label: describeKey(data, key), source, translation: e?.t || '', status };
  });
}

/** Simpan hasil terjemahan baru ke bundle (hash dihitung dari teks sumber SAAT INI). */
export function setTranslation(bundle: TranslationBundle, key: string, source: string, translated: string): TranslationBundle {
  const entries = { ...bundle.entries };
  if (!translated.trim()) delete entries[key];
  else entries[key] = { t: translated, h: hashText(source) };
  return { ...bundle, entries };
}

/** Buang entri untuk key yang sudah tidak ada di data (mis. proyek dihapus). */
export function pruneBundle(bundle: TranslationBundle, data: PortfolioData): TranslationBundle {
  const valid = collectTranslatable(data);
  const entries: Record<string, TranslationEntry> = {};
  for (const [k, v] of Object.entries(bundle.entries)) if (k in valid) entries[k] = v;
  return { ...bundle, entries };
}

/** Pecah key menjadi batch kecil (jumlah & total karakter dibatasi) untuk dikirim ke AI. */
export function makeBatches(items: Record<string, string>, maxItems = 12, maxChars = 5000): Record<string, string>[] {
  const batches: Record<string, string>[] = [];
  let cur: Record<string, string> = {};
  let count = 0;
  let chars = 0;
  for (const [k, v] of Object.entries(items)) {
    if (count > 0 && (count >= maxItems || chars + v.length > maxChars)) {
      batches.push(cur);
      cur = {};
      count = 0;
      chars = 0;
    }
    cur[k] = v;
    count += 1;
    chars += v.length;
  }
  if (count > 0) batches.push(cur);
  return batches;
}
