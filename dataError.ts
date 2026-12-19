// Ringkasan error pembacaan data publik Firestore untuk banner "data belum bisa dimuat".
export interface DataLoadError {
  /** Kode Firestore, mis. "permission-denied", "unavailable". */
  code: string;
  /** Koleksi/dokumen yang gagal. */
  path: string;
  /** Pesan teknis singkat (untuk Console/detail). */
  message: string;
  /** "network" = koneksi/diblokir/timeout (biasanya sementara), "permission" = aturan Firestore, "other". */
  kind: 'network' | 'permission' | 'other';
}

export function describeDataError(error: unknown, path: string): DataLoadError {
  const e = error as { code?: unknown; message?: unknown } | null;
  const rawCode = typeof e?.code === 'string' ? e.code : '';
  const code = rawCode.replace(/^firestore\//, '') || 'unknown';
  const message = (typeof e?.message === 'string' ? e.message : String(error ?? 'unknown')).slice(0, 240);
  let kind: DataLoadError['kind'] = 'other';
  if (code === 'permission-denied' || code === 'unauthenticated') kind = 'permission';
  else if (['unavailable', 'deadline-exceeded', 'cancelled', 'resource-exhausted'].includes(code) || /offline|network|timeout|backend didn't respond|could not reach/i.test(message)) kind = 'network';
  return { code, path, message, kind };
}

/** Gabungkan beberapa error (satu per koleksi) menjadi satu baris ringkas. */
export function summarizeDataErrors(errors: DataLoadError[]): string {
  const uniq = [...new Map(errors.map((e) => [`${e.path}:${e.code}`, e])).values()];
  return uniq.map((e) => `${e.path} (${e.code})`).join(', ');
}
