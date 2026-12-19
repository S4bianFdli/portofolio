import React, { useRef, useState } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Link2,
  Check,
  AlertCircle,
  RotateCcw,
  Trash2,
  Film,
  FileText
} from 'lucide-react';
import { compressImageToDataUrl, readPdfAsDataUrl, isPdfUrl, isVideoUrl } from './imageUpload';
import { StorageFolder, uploadMediaToCloud } from './firebase';
import { PdfViewer } from './PdfViewer';

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  aspectHint?: string;
  defaultFallbackUrl?: string;
  compact?: boolean;
  mode?: 'media' | 'pdf-only' | 'video' | 'cv';
  storageFolder?: StorageFolder;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  value,
  onChange,
  aspectHint = 'JPG / PNG / WebP / PDF',
  defaultFallbackUrl,
  compact = false,
  mode = 'media',
  storageFolder = 'projects'
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleFile = async (file: File) => {
    setIsProcessing(true);
    setUploadProgress(null);
    setStatusMsg(null);

    const fileMb = (file.size / (1024 * 1024)).toFixed(2);
    const isPdfFile =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isVideoFile =
      file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);

    try {
      if (mode === 'video') {
        if (!isVideoFile) {
          throw new Error('File harus berupa video (MP4, WebM, atau MOV).');
        }
        const downloadUrl = await uploadMediaToCloud(
          file,
          storageFolder,
          setUploadProgress
        );
        onChange(downloadUrl);
        setStatusMsg({
          type: 'ok',
          text: `Video HD diunggah ke Cloud Storage (${fileMb} MB)`
        });
      } else if (mode === 'cv') {
        if (!isPdfFile) {
          throw new Error('File CV harus berformat PDF (.pdf).');
        }
        if (file.size > 10 * 1024 * 1024) {
          throw new Error('Ukuran CV PDF maksimal 10 MB.');
        }
        const downloadUrl = await uploadMediaToCloud(
          file,
          'cv',
          setUploadProgress
        );
        onChange(downloadUrl);
        setStatusMsg({
          type: 'ok',
          text: `CV PDF diunggah ke Cloud Storage (${fileMb} MB)`
        });
      } else if (mode === 'pdf-only') {
        if (!isPdfFile) {
          throw new Error('File harus berupa dokumen PDF (.pdf).');
        }
        if (file.size > 10 * 1024 * 1024) {
          throw new Error('Ukuran PDF maksimal 10 MB.');
        }
        try {
          const downloadUrl = await uploadMediaToCloud(
            file,
            storageFolder,
            setUploadProgress
          );
          onChange(downloadUrl);
          setStatusMsg({
            type: 'ok',
            text: `PDF HD diunggah ke Cloud Storage (${fileMb} MB)`
          });
        } catch (storageErr) {
          if (file.size <= 640_000) {
            const { dataUrl, sizeKb, pageCount } = await readPdfAsDataUrl(file);
            onChange(dataUrl);
            setStatusMsg({
              type: 'ok',
              text: `PDF diunggah (${pageCount || 1} hal, ${sizeKb} KB)`
            });
          } else {
            throw storageErr;
          }
        }
      } else {
        // mode === 'media'
        try {
          if (file.size > 10 * 1024 * 1024) {
            throw new Error('Ukuran file maksimal 10 MB.');
          }
          const downloadUrl = await uploadMediaToCloud(
            file,
            storageFolder,
            setUploadProgress
          );
          onChange(downloadUrl);
          setStatusMsg({
            type: 'ok',
            text: isPdfFile
              ? `PDF HD asli diunggah ke Cloud Storage (${fileMb} MB)`
              : `Gambar resolusi penuh diunggah ke Cloud Storage (${fileMb} MB)`
          });
        } catch (storageErr) {
          // Graceful fallback to compressed Firestore data URL for images & <=640KB PDFs
          if (isPdfFile && file.size > 640_000) {
            throw storageErr;
          }
          const { dataUrl, sizeKb, sourceType, pageCount, preservedPdf } =
            await compressImageToDataUrl(file);
          onChange(dataUrl);
          setStatusMsg({
            type: 'ok',
            text:
              sourceType === 'pdf'
                ? preservedPdf
                  ? `PDF siap dirender (${pageCount || 1} hal, ${sizeKb} KB)`
                  : `PDF halaman 1 dirender ke WebP (${sizeKb} KB)`
                : `Gambar HD diunggah (${sizeKb} KB)`
          });
        }
      }

      setTimeout(() => setStatusMsg(null), 4500);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal mengunggah file.';
      setStatusMsg({ type: 'err', text: message });
    } finally {
      setIsProcessing(false);
      setUploadProgress(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const isLocalDataUrl =
    value?.startsWith('data:image/') ||
    value?.startsWith('data:application/pdf') ||
    value?.startsWith('data:video/');
  const isPdf = isPdfUrl(value);
  const isVideo = mode === 'video' || isVideoUrl(value);

  const acceptAttr =
    mode === 'video'
      ? 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'
      : mode === 'pdf-only' || mode === 'cv'
        ? 'application/pdf,.pdf'
        : 'image/jpeg,image/png,image/webp,image/jpg,application/pdf,.pdf';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
          {label}
        </label>
        <span className="text-[11px] text-neutral-400 font-mono">{aspectHint}</span>
      </div>

      <div
        className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-12' : 'sm:grid-cols-12'} gap-4 items-stretch`}
      >
        {/* Live Preview Box */}
        <div className="sm:col-span-4 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 relative min-h-[120px] max-h-40 flex items-center justify-center">
          {value ? (
            isVideo ? (
              <video
                src={value}
                controls
                playsInline
                preload="metadata"
                className="w-full h-full max-h-40 object-cover"
              />
            ) : isPdf ? (
              <PdfViewer file={value} title={label} mode="thumbnail" className="h-36" />
            ) : (
              <img
                src={value}
                alt={label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover max-h-40"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            )
          ) : (
            <div className="flex flex-col items-center justify-center text-neutral-500 p-4 text-center">
              {mode === 'video' ? (
                <Film className="w-6 h-6 mb-1.5 opacity-60" />
              ) : mode === 'cv' || mode === 'pdf-only' ? (
                <FileText className="w-6 h-6 mb-1.5 opacity-60" />
              ) : (
                <ImageIcon className="w-6 h-6 mb-1.5 opacity-60" />
              )}
              <span className="text-[11px]">
                {mode === 'video'
                  ? 'Belum ada video'
                  : mode === 'cv' || mode === 'pdf-only'
                    ? 'Belum ada PDF'
                    : 'Belum ada media'}
              </span>
            </div>
          )}
        </div>

        {/* Dropzone + URL Input */}
        <div className="sm:col-span-8 flex flex-col justify-between gap-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed transition-colors cursor-pointer text-center ${
              isDragging
                ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-500 dark:hover:border-neutral-500 bg-neutral-50 dark:bg-neutral-950'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={acceptAttr}
              onChange={handleInputChange}
              className="hidden"
            />
            <Upload className="w-5 h-5 text-neutral-500 dark:text-neutral-400 mb-1.5" />
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {isProcessing
                ? uploadProgress !== null
                  ? `Mengunggah ke Cloud Storage (${uploadProgress}%)...`
                  : 'Memproses dokumen...'
                : mode === 'video'
                  ? 'Klik atau seret video demo (MP4/WebM) ke sini'
                  : mode === 'cv'
                    ? 'Klik atau seret file CV PDF ke sini'
                    : mode === 'pdf-only'
                      ? 'Klik atau seret file PDF HD ke sini'
                      : 'Klik atau seret gambar / file PDF HD ke sini'}
            </span>
            <span className="text-[11px] text-neutral-400 mt-0.5">
              {mode === 'video'
                ? 'Cloudinary hingga 100 MB (MP4, WebM, MOV)'
                : mode === 'cv' || mode === 'pdf-only'
                  ? 'Mendukung PDF hingga 10 MB via Cloudinary'
                  : 'Gambar & PDF resolusi penuh hingga 10 MB via Cloudinary'}
            </span>

            {isProcessing && uploadProgress !== null && (
              <div className="w-full max-w-xs h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-sky-500 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  mode === 'video'
                    ? 'Atau tempel URL Video (.mp4 / YouTube / Cloudinary)'
                    : mode === 'pdf-only' || mode === 'cv'
                      ? 'Atau tempel URL PDF (Cloudinary / Google Drive)'
                      : 'Atau tempel URL gambar / .pdf (https://...)'
                }
                value={
                  isLocalDataUrl
                    ? isPdf
                      ? '(Dokumen PDF lokal tersimpan)'
                      : '(Gambar HD lokal tersimpan)'
                    : value
                }
                onChange={(e) => onChange(e.target.value)}
                onFocus={(e) => {
                  if (isLocalDataUrl) e.target.select();
                }}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-200"
              />
            </div>

            {value && (mode === 'pdf-only' || mode === 'video' || mode === 'cv') && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                title="Hapus"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            )}

            {defaultFallbackUrl && (
              <button
                type="button"
                onClick={() => onChange(defaultFallbackUrl)}
                className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                title="Reset ke default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Default
              </button>
            )}
          </div>

          {statusMsg && (
            <div
              className={`flex items-center gap-1.5 text-xs font-medium ${
                statusMsg.type === 'ok'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {statusMsg.type === 'ok' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
