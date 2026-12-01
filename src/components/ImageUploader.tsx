import React, { useRef, useState } from 'react';
import { Upload, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { SafeImage } from './SafeImage';
import {
  SupabaseBucket,
  UploadedImageResult,
  deleteStoredImage,
  uploadCustomerAvatar,
  uploadFoodImage,
  uploadGalleryImage,
  uploadPlatformAsset,
  uploadPromotionImage,
  uploadRestaurantCover,
  uploadRestaurantLogo,
} from '../lib/supabaseStorage';
import { useStore } from '../context/StoreContext';

interface ImageUploaderProps {
  label: string;
  bucket: SupabaseBucket;
  currentUrl?: string;
  currentPath?: string;
  restaurantId?: string;
  aspectClass?: string;
  helperText?: string;
  onUploaded: (result: UploadedImageResult) => void | Promise<void>;
  onDeleted?: () => void | Promise<void>;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  bucket,
  currentUrl,
  currentPath,
  restaurantId,
  aspectClass = 'h-36 w-full',
  helperText,
  onUploaded,
  onDeleted,
}) => {
  const { getIdToken, staffToken, serverHealth, showToast } = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBusy(true);

    try {
      const idToken =
        bucket === 'customer-avatars' ? await getIdToken() : staffToken || (await getIdToken());
      if (!idToken) {
        throw new Error('Please sign in first to upload images.');
      }

      let result: UploadedImageResult;
      if (bucket === 'restaurant-logos') {
        if (!restaurantId) throw new Error('Restaurant ID required for logo upload.');
        result = await uploadRestaurantLogo(file, restaurantId, idToken, currentPath);
      } else if (bucket === 'restaurant-covers') {
        if (!restaurantId) throw new Error('Restaurant ID required for cover upload.');
        result = await uploadRestaurantCover(file, restaurantId, idToken, currentPath);
      } else if (bucket === 'food-images') {
        if (!restaurantId) throw new Error('Restaurant ID required for food photo upload.');
        result = await uploadFoodImage(file, restaurantId, idToken, currentPath);
      } else if (bucket === 'promotion-images') {
        result = await uploadPromotionImage(file, idToken, currentPath);
      } else if (bucket === 'platform-assets') {
        result = await uploadPlatformAsset(file, idToken, currentPath);
      } else if (bucket === 'gallery-images') {
        result = await uploadGalleryImage(file, idToken, currentPath);
      } else {
        result = await uploadCustomerAvatar(file, idToken, currentPath);
      }

      await onUploaded(result);
      showToast('Image uploaded to Supabase Storage');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (currentPath) {
        const idToken =
          bucket === 'customer-avatars' ? await getIdToken() : staffToken || (await getIdToken());
        if (!idToken) throw new Error('Please sign in first.');
        await deleteStoredImage(bucket, currentPath, idToken, restaurantId);
      }
      if (onDeleted) await onDeleted();
      showToast('Image removed from storage', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const storageReady = serverHealth?.supabaseStorageConfigured ?? true;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-light-on-surface">{label}</span>
        {!storageReady && (
          <span className="px-2 py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-label-sm shrink-0">
            Needs Supabase env keys
          </span>
        )}
      </div>

      <div
        className={`relative rounded-lg border border-light-outline-variant bg-light-surface-container-low overflow-hidden flex items-center justify-center ${aspectClass}`}
      >
        {currentUrl ? (
          <SafeImage src={currentUrl} alt={label} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-1 text-light-on-surface-variant p-4 text-center">
            <Upload className="w-5 h-5" />
            <span className="font-body text-body-sm">No image uploaded yet</span>
          </div>
        )}

        {busy && (
          <div className="absolute inset-0 bg-dark-charcoal/50 flex items-center justify-center text-white gap-2 font-label text-label-md">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Uploading...</span>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container disabled:opacity-50"
        >
          <Upload className="w-4 h-4" />
          <span>{currentUrl ? 'Replace Image' : 'Upload to Supabase'}</span>
        </button>

        {currentUrl && onDeleted && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {helperText && (
        <p className="font-body text-body-sm text-light-on-surface-variant">{helperText}</p>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
