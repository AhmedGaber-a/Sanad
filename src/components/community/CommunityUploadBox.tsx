// src/components/community/CommunityUploadBox.tsx
'use client';
import React, { useState, useRef } from 'react';
import { Upload, X, AlertCircle, CheckCircle2, Film, Image as ImageIcon, FileText, RefreshCw, Loader2 } from 'lucide-react';
import { useLanguage } from '@/lib/context/LanguageContext';

export interface UploadResult {
  url: string;
  fileName: string;
  fileType: 'image' | 'video' | 'file';
  size?: string;
  mimeType?: string;
}

interface CommunityUploadBoxProps {
  activeTab: 'text' | 'photo' | 'video' | 'file';
  currentPreview: string | null;
  currentFileName: string;
  onUploadComplete: (res: UploadResult) => void;
  onClear: () => void;
  onError: (err: string) => void;
}

export function CommunityUploadBox({
  activeTab,
  currentPreview,
  currentFileName,
  onUploadComplete,
  onClear,
  onError,
}: CommunityUploadBoxProps) {
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState<string>('');
  const [lastSelectedFile, setLastSelectedFile] = useState<File | null>(null);

  if (activeTab === 'text') return null;

  const getAcceptTypes = () => {
    switch (activeTab) {
      case 'photo':
        return 'image/jpeg,image/png,image/webp,image/gif';
      case 'video':
        return 'video/mp4,video/webm,video/quicktime';
      case 'file':
        return '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt';
      default:
        return '*/*';
    }
  };

  const getMaxLimitText = () => {
    switch (activeTab) {
      case 'photo':
        return lang === 'ar' ? 'الحد الأقصى للصور 10 ميجابايت' : 'Images up to 10 MB';
      case 'video':
        return lang === 'ar' ? 'الحد الأقصى للفيديو 50 ميجابايت' : 'Videos up to 50 MB';
      case 'file':
        return lang === 'ar' ? 'الحد الأقصى للمستندات 25 ميجابايت' : 'Documents up to 25 MB';
      default:
        return '';
    }
  };

  const uploadFile = (file: File) => {
    setLastSelectedFile(file);
    setUploading(true);
    setProgress(0);
    onError('');

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        setProgress(percent);
        const loadedMb = (event.loaded / (1024 * 1024)).toFixed(1);
        const totalMb = (event.total / (1024 * 1024)).toFixed(1);
        setUploadedBytes(`${loadedMb} MB / ${totalMb} MB`);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      xhrRef.current = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.success && res.url) {
            onUploadComplete({
              url: res.url,
              fileName: res.fileName || file.name,
              fileType: res.fileType || (activeTab === 'photo' ? 'image' : activeTab === 'video' ? 'video' : 'file'),
              size: res.size,
              mimeType: res.mimeType,
            });
          } else {
            onError(res.error || 'فشل رفع الملف');
          }
        } catch {
          onError('حدث خطأ في معالجة استجابة الخادم');
        }
      } else {
        try {
          const res = JSON.parse(xhr.responseText);
          onError(res.error || `فشل الرفع مع رمز الخطأ (${xhr.status})`);
        } catch {
          onError(`فشل الرفع من الخادم (${xhr.status})`);
        }
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      xhrRef.current = null;
      onError('انقطع الاتصال أثناء الرفع. تحقق من الإنترنت وحاول ثانية.');
    };

    xhr.onabort = () => {
      setUploading(false);
      xhrRef.current = null;
      setProgress(0);
      onError(lang === 'ar' ? 'تم إلغاء عملية الرفع' : 'Upload cancelled');
    };

    xhr.open('POST', '/api/community/upload', true);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.withCredentials = true;
    xhr.send(formData);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size against limits
    const maxMb = activeTab === 'photo' ? 10 : activeTab === 'video' ? 50 : 25;
    if (file.size > maxMb * 1024 * 1024) {
      onError(
        lang === 'ar'
          ? `حجم الملف (${(file.size / (1024 * 1024)).toFixed(1)} MB) يتجاوز الحد الأقصى المسموح به (${maxMb} MB).`
          : `File size exceeds the allowed limit of ${maxMb} MB.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    uploadFile(file);
  };

  const cancelUpload = () => {
    if (xhrRef.current) {
      xhrRef.current.abort();
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const retryUpload = () => {
    if (lastSelectedFile) {
      uploadFile(lastSelectedFile);
    }
  };

  return (
    <div className="mb-3">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={getAcceptTypes()}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Uploading progress state */}
      {uploading && (
        <div className="border border-brand-orange/30 bg-orange-50/60 rounded-2xl p-4 text-center">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-brand-orange flex items-center gap-1.5">
              <Loader2 size={14} className="animate-spin text-brand-orange" />
              {lang === 'ar' ? 'جاري رفع الملف بأمان...' : 'Uploading file securely...'}
            </span>
            <button
              type="button"
              onClick={cancelUpload}
              className="text-xs text-rose-500 hover:text-rose-700 font-bold px-2 py-0.5 rounded hover:bg-rose-50"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden mb-2">
            <div
              className="bg-brand-orange h-full transition-all duration-150 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-500 font-mono">
            <span>{progress}%</span>
            <span>{uploadedBytes}</span>
          </div>
        </div>
      )}

      {/* Successfully uploaded preview */}
      {!uploading && currentPreview && (
        <div className="relative border border-emerald-200 bg-emerald-50/40 rounded-2xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 size={14} />
              {lang === 'ar' ? 'تم الرفع وجاهز للنشر' : 'Uploaded successfully'}
            </span>
            <button
              type="button"
              onClick={() => {
                onClear();
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              title="إزالة المرفق"
            >
              <X size={16} />
            </button>
          </div>

          {activeTab === 'photo' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentPreview}
              alt="Uploaded Preview"
              className="max-h-[220px] w-full object-contain mx-auto rounded-xl bg-black/5"
            />
          )}

          {activeTab === 'video' && (
            <video
              controls
              src={currentPreview}
              className="max-h-[220px] w-full object-contain mx-auto rounded-xl bg-black"
            />
          )}

          {activeTab === 'file' && (
            <div className="flex items-center gap-3 py-2 px-3 bg-white rounded-xl border border-gray-100">
              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-brand-orange shrink-0">
                <FileText size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-800 truncate">{currentFileName}</p>
                <span className="text-[10px] text-emerald-600 font-medium">مستند جاهز للمشاركة الأكاديمية</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State / Select File Box */}
      {!uploading && !currentPreview && (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-gray-200 hover:border-brand-orange hover:bg-orange-50/30 rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 group"
        >
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-brand-orange group-hover:scale-110 flex items-center justify-center mx-auto mb-3 transition-transform">
            {activeTab === 'photo' && <ImageIcon size={22} />}
            {activeTab === 'video' && <Film size={22} />}
            {activeTab === 'file' && <FileText size={22} />}
          </div>
          <p className="text-xs md:text-sm font-bold text-text-primary mb-1">
            {activeTab === 'photo' && (lang === 'ar' ? 'اضغط لاختيار صورة من جهازك' : 'Click to select an image')}
            {activeTab === 'video' && (lang === 'ar' ? 'اضغط لرفع فيديو أكاديمي أو شرح' : 'Click to select a video')}
            {activeTab === 'file' && (lang === 'ar' ? 'اضغط لرفع ملف (PDF, Word, Code, PPTX, ZIP)' : 'Click to select a document')}
          </p>
          <p className="text-[11px] text-text-muted">
            {getMaxLimitText()}
          </p>
        </div>
      )}
    </div>
  );
}
