// Pengganti `"types": ["vite/client"]` di tsconfig.json.
// TypeScript 7 gagal menemukan 'vite/client' saat Vercel mengompilasi function di folder api/ (peringatan TS2688 di log build).
// Satu-satunya fitur vite/client yang dipakai kode ini adalah impor aset dengan query, mis.
//   import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
declare module '*?url' {
  const url: string;
  export default url;
}
declare module '*?raw' {
  const text: string;
  export default text;
}
