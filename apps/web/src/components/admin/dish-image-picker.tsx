'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ImageIcon,
  Link2,
  Loader2,
  Upload,
} from 'lucide-react';
import { resolveUploadUrl } from '../../lib/format';

export type ImageInputMode = 'file' | 'url';

interface DishImagePickerProps {
  mode: ImageInputMode;
  onModeChange: (mode: ImageInputMode) => void;
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
  imageUrl: string;
  onImageUrlChange: (url: string) => void;
  existingImageUrl?: string | null;
  uploading?: boolean;
  error?: string | null;
  onErrorChange?: (err: string | null) => void;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function DishImagePicker({
  mode,
  onModeChange,
  selectedFile,
  onFileChange,
  imageUrl,
  onImageUrlChange,
  existingImageUrl,
  uploading = false,
  error,
  onErrorChange,
}: DishImagePickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  useEffect(() => {
    if (!selectedFile) {
      setObjectUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(selectedFile);
    setObjectUrl(nextUrl);
    setPreviewBroken(false);
    return () => URL.revokeObjectURL(nextUrl);
  }, [selectedFile]);

  useEffect(() => {
    setPreviewBroken(false);
  }, [imageUrl, mode, existingImageUrl]);

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    onErrorChange?.(null);

    if (!file) {
      onFileChange(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      onErrorChange?.('Chỉ hỗ trợ ảnh định dạng JPG, JPEG, PNG hoặc WEBP.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      onErrorChange?.('Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhẹ hơn.');
      e.target.value = '';
      return;
    }

    onFileChange(file);
  };

  const previewSrc =
    mode === 'file'
      ? objectUrl || resolveUploadUrl(existingImageUrl)
      : isValidHttpUrl(imageUrl)
        ? imageUrl.trim()
        : !imageUrl.trim()
          ? resolveUploadUrl(existingImageUrl)
          : null;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">Hình ảnh món ăn</span>
        <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200">
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              onModeChange('file');
              onErrorChange?.(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
              mode === 'file'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải từ máy</span>
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              onModeChange('url');
              onErrorChange?.(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
              mode === 'url'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Dán link URL</span>
          </button>
        </div>
      </div>

      {mode === 'file' ? (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={handleSelectFile}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Định dạng: JPG, PNG, WEBP · Tối đa 5MB (tự động lưu lên Cloudinary)</span>
            {selectedFile && !uploading && (
              <button
                type="button"
                onClick={() => {
                  onFileChange(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-rose-600 hover:underline font-medium shrink-0 ml-2"
              >
                Bỏ chọn
              </button>
            )}
          </div>
          {selectedFile && (
            <p className="text-xs text-emerald-700 font-medium truncate inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                Đã chọn: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
              </span>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <input
            type="url"
            value={imageUrl}
            disabled={uploading}
            onChange={(e) => {
              onImageUrlChange(e.target.value);
              onErrorChange?.(null);
            }}
            placeholder="https://res.cloudinary.com/... hoặc link ảnh trực tiếp"
            className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
          />
          <p className="text-[11px] text-slate-500">
            Dán đường dẫn ảnh hợp lệ bắt đầu bằng <code className="font-mono">http://</code> hoặc{' '}
            <code className="font-mono">https://</code>. Để trống nếu muốn giữ ảnh hiện tại.
          </p>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {/* Live Preview */}
      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-[16/9] max-h-44 w-full flex items-center justify-center">
        {previewSrc && !previewBroken ? (
          <>
            <img
              src={previewSrc}
              alt="Xem trước ảnh món ăn"
              onError={() => setPreviewBroken(true)}
              className="w-full h-full object-cover"
            />
            {uploading && (
              <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white text-xs font-semibold">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                <span>Đang tải ảnh lên Cloudinary...</span>
              </div>
            )}
          </>
        ) : (
          <div className="text-center px-4 py-6 text-slate-400 text-xs flex flex-col items-center gap-1.5">
            <ImageIcon className="w-7 h-7 text-slate-300" />
            <p>
              {previewBroken
                ? 'Không tải được ảnh xem trước. Hãy kiểm tra lại đường dẫn URL.'
                : 'Chưa có ảnh xem trước'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
