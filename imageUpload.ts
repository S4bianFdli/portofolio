import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ProcessedMediaResult {
  dataUrl: string;
  sizeKb: number;
  sourceType: 'image' | 'pdf';
  pageCount?: number;
  preservedPdf?: boolean;
}

export function isPdfUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('data:application/pdf')) return true;
  try {
    const cleanPath = decodeURIComponent(trimmed.split('#')[0].split('?')[0]);
    return cleanPath.endsWith('.pdf');
  } catch {
    return trimmed.endsWith('.pdf');
  }
}

export function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('data:video/')) return true;
  try {
    const cleanPath = decodeURIComponent(trimmed.split('#')[0].split('?')[0]);
    return /\.(mp4|webm|mov|m4v)$/i.test(cleanPath);
  } catch {
    return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(trimmed);
  }
}

function encodeCanvasCrisp(
  canvas: HTMLCanvasElement,
  initialQuality = 0.9,
  maxSizeKb = 380
): { dataUrl: string; sizeKb: number } {
  const qualitySteps = [initialQuality, 0.85, 0.8, 0.74, 0.68];

  let bestDataUrl = '';
  let bestSizeKb = 0;

  for (const q of qualitySteps) {
    let dataUrl = canvas.toDataURL('image/webp', q);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', q);
    }
    const sizeKb = Math.round((dataUrl.length * 3) / 4 / 1024);
    bestDataUrl = dataUrl;
    bestSizeKb = sizeKb;
    if (sizeKb <= maxSizeKb) {
      break;
    }
  }

  return { dataUrl: bestDataUrl, sizeKb: bestSizeKb };
}

async function renderPdfToHdDataUrl(
  file: File,
  targetWidth = 1920,
  initialQuality = 0.9
): Promise<ProcessedMediaResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer)
  });

  const pdf = await loadingTask.promise;
  try {
    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });

    let scale = targetWidth / Math.max(baseViewport.width, 1);
    scale = Math.max(1.8, Math.min(3.5, scale));

    const maxPixels = 4_200_000;
    const estimatedPixels = baseViewport.width * scale * (baseViewport.height * scale);
    if (estimatedPixels > maxPixels) {
      scale *= Math.sqrt(maxPixels / estimatedPixels);
    }

    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context tidak tersedia.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport
    }).promise;

    const { dataUrl, sizeKb } = encodeCanvasCrisp(canvas, initialQuality, 420);

    return {
      dataUrl,
      sizeKb,
      sourceType: 'pdf',
      pageCount: pdf.numPages,
      preservedPdf: false
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function readPdfAsDataUrl(
  file: File,
  maxFileSizeKb = 650
): Promise<ProcessedMediaResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('File harus berupa dokumen PDF (.pdf).');
  }

  const fileSizeKb = Math.round(file.size / 1024);
  if (fileSizeKb > maxFileSizeKb) {
    throw new Error(
      `Ukuran PDF (${fileSizeKb} KB) melebihi batas dokumen database (${maxFileSizeKb} KB). Perkecil ukuran PDF atau gunakan URL eksternal.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  let pageCount = 1;
  try {
    const pdf = await loadingTask.promise;
    pageCount = pdf.numPages;
  } finally {
    await loadingTask.destroy();
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file PDF.'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });

  const encodedKb = Math.round((dataUrl.length * 3) / 4 / 1024);
  return {
    dataUrl,
    sizeKb: encodedKb,
    sourceType: 'pdf',
    pageCount,
    preservedPdf: true
  };
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1800,
  quality = 0.88,
  preserveSmallPdf = true
): Promise<ProcessedMediaResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    if (preserveSmallPdf && file.size <= 640_000) {
      return readPdfAsDataUrl(file, 650);
    }
    return renderPdfToHdDataUrl(file, Math.max(maxWidth, 1920), Math.max(quality, 0.9));
  }

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (JPG, PNG, WebP) atau dokumen PDF.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context tidak tersedia.'));
          return;
        }

        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const { dataUrl, sizeKb } = encodeCanvasCrisp(canvas, quality, 380);
        resolve({ dataUrl, sizeKb, sourceType: 'image' });
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}
