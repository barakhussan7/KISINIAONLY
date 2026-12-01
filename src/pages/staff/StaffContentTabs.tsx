import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  IMAGES,
  formatTZS,
  isPromotionCurrentlyActive,
} from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { GalleryCategory, GalleryPhoto, Promotion } from '../../types';
import { SafeImage } from '../../components/SafeImage';
import { ImageUploader } from '../../components/ImageUploader';
import { swapAdjacentSortOrder } from '../../utils/storeHelpers';

export const StaffPromotionsTab: React.FC = () => {
  const {
    kisiniaRestaurant,
    promotions,
    products,
    savePromotion,
    deletePromotion,
  } = useStore();

  const formRef = useRef<HTMLFormElement | null>(null);
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoBadge, setPromoBadge] = useState('Chef Special');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoProductId, setPromoProductId] = useState('');
  const [promoOriginalPrice, setPromoOriginalPrice] = useState('');
  const [promoDiscountedPrice, setPromoDiscountedPrice] = useState('');
  const [promoType, setPromoType] = useState<Promotion['discountType']>('PERCENTAGE');
  const [promoValue, setPromoValue] = useState('15');
  const [promoStart, setPromoStart] = useState(new Date().toISOString().slice(0, 10));
  const [promoEnd, setPromoEnd] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [promoActive, setPromoActive] = useState(true);
  const [promoImg, setPromoImg] = useState<string>(IMAGES.specialPlatter);
  const [promoImgPath, setPromoImgPath] = useState('');
  const [savingPromo, setSavingPromo] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const resetPromoForm = () => {
    setEditingPromo(null);
    setPromoTitle('');
    setPromoBadge('Chef Special');
    setPromoDesc('');
    setPromoProductId('');
    setPromoOriginalPrice('');
    setPromoDiscountedPrice('');
    setPromoType('PERCENTAGE');
    setPromoValue('15');
    setPromoStart(new Date().toISOString().slice(0, 10));
    setPromoEnd(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    setPromoActive(true);
    setPromoImg(IMAGES.specialPlatter);
    setPromoImgPath('');
    setPromoError(null);
  };

  const startEditPromo = (p: Promotion) => {
    setEditingPromo(p);
    setPromoTitle(p.title || '');
    setPromoBadge(p.badge || 'Chef Special');
    setPromoDesc(p.description || '');
    setPromoProductId(p.productId || '');
    setPromoOriginalPrice(
      p.originalPrice !== undefined && p.originalPrice !== null ? String(p.originalPrice) : ''
    );
    setPromoDiscountedPrice(
      p.discountedPrice !== undefined && p.discountedPrice !== null
        ? String(p.discountedPrice)
        : ''
    );
    setPromoType(p.discountType || 'PERCENTAGE');
    setPromoValue(String(p.discountValue ?? 0));
    setPromoStart(p.startDate || new Date().toISOString().slice(0, 10));
    setPromoEnd(
      p.endDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    );
    setPromoActive(Boolean(p.active));
    setPromoImg(p.image || IMAGES.specialPlatter);
    setPromoImgPath(p.imagePath || '');
    setPromoError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    setSavingPromo(true);
    try {
      const origNum = promoOriginalPrice.trim()
        ? Math.max(0, Number(promoOriginalPrice))
        : undefined;
      const discNum = promoDiscountedPrice.trim()
        ? Math.max(0, Number(promoDiscountedPrice))
        : undefined;

      await savePromotion({
        id: editingPromo?.id || `promo-${Date.now()}`,
        title: promoTitle.trim(),
        ...(promoBadge.trim() ? { badge: promoBadge.trim() } : {}),
        description: promoDesc.trim(),
        image: promoImg || IMAGES.specialPlatter,
        ...(promoImgPath ? { imagePath: promoImgPath } : {}),
        restaurantId: editingPromo?.restaurantId || kisiniaRestaurant.id,
        ...(promoProductId ? { productId: promoProductId } : {}),
        ...(origNum !== undefined ? { originalPrice: origNum } : {}),
        ...(discNum !== undefined ? { discountedPrice: discNum } : {}),
        discountType: promoType,
        discountValue: Math.max(0, Number(promoValue) || 0),
        active: promoActive,
        startDate: promoStart,
        endDate: promoEnd,
        sortOrder: editingPromo?.sortOrder ?? promotions.length + 1,
        createdAt: editingPromo?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      resetPromoForm();
    } catch (err) {
      setPromoError(
        err instanceof Error ? err.message : 'Failed to save special offer. Your edits are still here.'
      );
    } finally {
      setSavingPromo(false);
    }
  };

  const handleSwapPromoOrder = async (index: number, direction: 'up' | 'down') => {
    const swapped = swapAdjacentSortOrder(promotions, index, direction);
    if (!swapped) return;
    setPromoError(null);
    setSavingPromo(true);
    try {
      await savePromotion({ ...swapped[0], updatedAt: new Date().toISOString() });
      await savePromotion({ ...swapped[1], updatedAt: new Date().toISOString() });
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Could not swap offer order.');
    } finally {
      setSavingPromo(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form
        ref={formRef}
        onSubmit={handleSavePromo}
        className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            {editingPromo ? `Edit "${editingPromo.title}"` : 'Create Special Offer'}
          </h2>
          {editingPromo && (
            <button
              type="button"
              onClick={resetPromoForm}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        {promoError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{promoError}</span>
          </div>
        )}

        <ImageUploader
          label="Offer Image / Poster (Supabase promotion-images · Max 5 MB)"
          bucket="promotion-images"
          currentUrl={promoImg}
          currentPath={promoImgPath}
          onUploaded={(res) => {
            setPromoImg(res.url);
            setPromoImgPath(res.path);
          }}
        />

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm">Offer Title</span>
          <input
            type="text"
            required
            value={promoTitle}
            onChange={(e) => setPromoTitle(e.target.value)}
            placeholder="e.g. Weekend Kisinia Platter Feast"
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Badge Label</span>
            <input
              type="text"
              value={promoBadge}
              onChange={(e) => setPromoBadge(e.target.value)}
              placeholder="Save 15%"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Linked Dish (optional)</span>
            <select
              value={promoProductId}
              onChange={(e) => setPromoProductId(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            >
              <option value="">None / General Offer</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Original Price (TZS)</span>
            <input
              type="number"
              min={0}
              value={promoOriginalPrice}
              onChange={(e) => setPromoOriginalPrice(e.target.value)}
              placeholder="58000"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Offer Price (TZS)</span>
            <input
              type="number"
              min={0}
              value={promoDiscountedPrice}
              onChange={(e) => setPromoDiscountedPrice(e.target.value)}
              placeholder="49500"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Discount Type</span>
            <select
              value={promoType}
              onChange={(e) => setPromoType(e.target.value as Promotion['discountType'])}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED_TZS">Fixed TZS Off</option>
              <option value="FREE_DELIVERY">Free Delivery</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Discount Value</span>
            <input
              type="number"
              required
              min={0}
              value={promoValue}
              onChange={(e) => setPromoValue(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Start Date</span>
            <input
              type="date"
              required
              value={promoStart}
              onChange={(e) => setPromoStart(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">End Date</span>
            <input
              type="date"
              required
              value={promoEnd}
              onChange={(e) => setPromoEnd(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm">Description</span>
          <textarea
            rows={3}
            required
            value={promoDesc}
            onChange={(e) => setPromoDesc(e.target.value)}
            placeholder="Describe what guests enjoy with this Kisinia special..."
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-sm"
          />
        </label>

        <label className="inline-flex items-center gap-2 font-body text-body-sm">
          <input
            type="checkbox"
            checked={promoActive}
            onChange={(e) => setPromoActive(e.target.checked)}
            className="w-4 h-4 accent-[#38251F]"
          />
          <span>Publish immediately (when within active dates)</span>
        </label>

        <button
          type="submit"
          disabled={savingPromo}
          className="py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
        >
          {savingPromo
            ? 'Saving...'
            : editingPromo
            ? 'Update Special Offer'
            : 'Save Special Offer'}
        </button>
      </form>

      <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm text-[#171414]">
          All Special Offers ({promotions.length})
        </h2>
        <div className="flex flex-col gap-3">
          {promotions.map((p, idx) => {
            const currentlyLive = isPromotionCurrentlyActive(p);
            const isEditingThis = editingPromo?.id === p.id;
            return (
              <div
                key={p.id}
                className={`p-3.5 sm:p-4 rounded-xl border flex flex-col sm:flex-row gap-4 justify-between items-start ${
                  isEditingThis
                    ? 'border-[#38251F] bg-[#FDF2EE]'
                    : 'border-light-outline-variant'
                }`}
              >
                <div className="flex gap-3 min-w-0">
                  <SafeImage
                    src={p.image}
                    alt={p.title}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-body-sm">
                      <span
                        className={`font-label text-label-sm ${
                          currentlyLive ? 'text-[#1E7E4E]' : 'text-[#5E4E4A]'
                        }`}
                      >
                        {currentlyLive ? 'Live Now' : p.active ? 'Scheduled / Expired' : 'Paused'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-light-on-surface-variant">
                        {p.startDate} → {p.endDate}
                      </span>
                    </div>
                    <h3 className="font-headline text-title-lg text-[#171414]">{p.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                      {p.description}
                    </p>
                    {p.discountedPrice !== undefined && p.discountedPrice > 0 && (
                      <span className="font-mono text-label-md text-[#38251F] tabular-nums">
                        {formatTZS(p.discountedPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingPromo || idx === 0}
                    aria-label={`Move ${p.title} up`}
                    title="Move Up"
                    onClick={() => void handleSwapPromoOrder(idx, 'up')}
                    className="p-1.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-40"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={savingPromo || idx === promotions.length - 1}
                    aria-label={`Move ${p.title} down`}
                    title="Move Down"
                    onClick={() => void handleSwapPromoOrder(idx, 'down')}
                    className="p-1.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-40"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditPromo(p)}
                    aria-label={`Edit ${p.title}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingPromo}
                    onClick={() => void savePromotion({ ...p, active: !p.active }).catch(() => {})}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low disabled:opacity-50"
                  >
                    {p.active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    disabled={savingPromo}
                    onClick={() => {
                      if (editingPromo?.id === p.id) resetPromoForm();
                      void deletePromotion(p).catch(() => {});
                    }}
                    className="px-3 py-1.5 rounded-lg text-light-error hover:bg-light-error-container font-label text-label-sm disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const StaffGalleryTab: React.FC = () => {
  const {
    galleryPhotos,
    instagramPosts,
    saveGalleryPhoto,
    deleteGalleryPhoto,
    saveInstagramPost,
    deleteInstagramPost,
  } = useStore();

  // Photo state
  const photoFormRef = useRef<HTMLFormElement | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<GalleryPhoto | null>(null);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCat, setPhotoCat] = useState<GalleryCategory>('Food');
  const [photoUrl, setPhotoUrl] = useState<string>(IMAGES.heroFeast);
  const [photoPath, setPhotoPath] = useState('');
  const [photoOrder, setPhotoOrder] = useState('1');
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Instagram state
  const [igUrl, setIgUrl] = useState('https://www.instagram.com/kisiniarestaurant');
  const [igTitle, setIgTitle] = useState('');
  const [igType, setIgType] = useState<'POST' | 'REEL' | 'VIDEO'>('POST');

  const resetPhotoForm = () => {
    setEditingPhoto(null);
    setPhotoTitle('');
    setPhotoCat('Food');
    setPhotoUrl(IMAGES.heroFeast);
    setPhotoPath('');
    setPhotoOrder(String(galleryPhotos.length + 1));
    setPhotoError(null);
  };

  const startEditPhoto = (p: GalleryPhoto) => {
    setEditingPhoto(p);
    setPhotoTitle(p.title || '');
    setPhotoCat(p.category || 'Food');
    setPhotoUrl(p.image || IMAGES.heroFeast);
    setPhotoPath(p.imagePath || '');
    setPhotoOrder(String(p.sortOrder ?? 1));
    setPhotoError(null);
    photoFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhotoError(null);
    setSavingPhoto(true);
    try {
      await saveGalleryPhoto({
        id: editingPhoto?.id || `gal-${Date.now()}`,
        title: photoTitle.trim(),
        category: photoCat,
        image: photoUrl || IMAGES.heroFeast,
        ...(photoPath ? { imagePath: photoPath } : {}),
        active: editingPhoto?.active ?? true,
        sortOrder: Math.max(0, Number(photoOrder) || editingPhoto?.sortOrder || 1),
        createdAt: editingPhoto?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      resetPhotoForm();
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Failed to save gallery photo. Your edits are still here.'
      );
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSwapPhotoOrder = async (index: number, direction: 'up' | 'down') => {
    const swapped = swapAdjacentSortOrder(galleryPhotos, index, direction);
    if (!swapped) return;
    setPhotoError(null);
    setSavingPhoto(true);
    try {
      await saveGalleryPhoto({ ...swapped[0], updatedAt: new Date().toISOString() });
      await saveGalleryPhoto({ ...swapped[1], updatedAt: new Date().toISOString() });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not swap photo order.');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSaveInstagram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!igUrl.trim().startsWith('https://')) return;
    await saveInstagramPost({
      id: `ig-${Date.now()}`,
      url: igUrl.trim(),
      title: igTitle.trim() || 'From Kisinia Restaurant on Instagram',
      mediaType: igType,
      thumbnailUrl: IMAGES.heroFeast,
      active: true,
    });
    setIgTitle('');
  };

  return (
    <div className="flex flex-col gap-10">
      {/* Categorized Photos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          ref={photoFormRef}
          onSubmit={handleSavePhoto}
          className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-[#171414]">
              {editingPhoto ? `Edit "${editingPhoto.title}"` : 'Add Gallery Photo'}
            </h2>
            {editingPhoto && (
              <button
                type="button"
                onClick={resetPhotoForm}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel Edit</span>
              </button>
            )}
          </div>

          {photoError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{photoError}</span>
            </div>
          )}

          <ImageUploader
            label="Photo (Supabase gallery-images · Max 8 MB)"
            bucket="gallery-images"
            currentUrl={photoUrl}
            currentPath={photoPath}
            onUploaded={(res) => {
              setPhotoUrl(res.url);
              setPhotoPath(res.path);
            }}
          />

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Caption / Title</span>
            <input
              type="text"
              required
              value={photoTitle}
              onChange={(e) => setPhotoTitle(e.target.value)}
              placeholder="e.g. Evening Terrace Table Setup"
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Category</span>
              <select
                value={photoCat}
                onChange={(e) => setPhotoCat(e.target.value as GalleryCategory)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Sort Order</span>
              <input
                type="number"
                min={0}
                value={photoOrder}
                onChange={(e) => setPhotoOrder(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingPhoto}
            className="py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
          >
            {savingPhoto
              ? 'Saving...'
              : editingPhoto
              ? 'Update Gallery Photo'
              : 'Publish to Gallery'}
          </button>
        </form>

        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Gallery Photos ({galleryPhotos.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {galleryPhotos.map((p, idx) => {
              const isEditingThis = editingPhoto?.id === p.id;
              return (
                <article
                  key={p.id}
                  className={`rounded-xl border overflow-hidden flex flex-col ${
                    isEditingThis
                      ? 'border-[#38251F] bg-[#FDF2EE]'
                      : 'border-light-outline-variant'
                  }`}
                >
                  <div className="aspect-[4/3] bg-light-surface-container">
                    <SafeImage src={p.image} alt={p.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-[#5E4E4A] block">
                        {p.category} · #{p.sortOrder ?? idx + 1}
                      </span>
                      <h3 className="font-title text-title-sm text-[#171414] truncate">{p.title}</h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={savingPhoto || idx === 0}
                        aria-label={`Move ${p.title} up`}
                        title="Move Up"
                        onClick={() => void handleSwapPhotoOrder(idx, 'up')}
                        className="p-1.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingPhoto || idx === galleryPhotos.length - 1}
                        aria-label={`Move ${p.title} down`}
                        title="Move Down"
                        onClick={() => void handleSwapPhotoOrder(idx, 'down')}
                        className="p-1.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${p.title}`}
                        title="Edit Photo"
                        onClick={() => startEditPhoto(p)}
                        className="p-1.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingPhoto}
                        aria-label={`Delete ${p.title}`}
                        onClick={() => {
                          if (editingPhoto?.id === p.id) resetPhotoForm();
                          void deleteGalleryPhoto(p).catch(() => {});
                        }}
                        className="p-1.5 rounded-lg text-light-error hover:bg-light-error-container shrink-0 disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Instagram Feed Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-light-outline-variant pt-8">
        <form
          onSubmit={handleSaveInstagram}
          className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4"
        >
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Add Instagram Post / Reel Link
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Paste any public Instagram Post, Reel, or profile URL. Post/Reel links render as live official Instagram embeds on the Gallery page.
          </p>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Instagram URL (https://...)</span>
            <input
              type="url"
              required
              pattern="https://.*"
              value={igUrl}
              onChange={(e) => setIgUrl(e.target.value)}
              placeholder="https://www.instagram.com/reel/..."
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Media Type</span>
            <select
              value={igType}
              onChange={(e) => setIgType(e.target.value as 'POST' | 'REEL' | 'VIDEO')}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            >
              <option value="POST">Post</option>
              <option value="REEL">Reel</option>
              <option value="VIDEO">Video</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Caption</span>
            <input
              type="text"
              required
              value={igTitle}
              onChange={(e) => setIgTitle(e.target.value)}
              placeholder="e.g. Friday night nyama choma sizzle"
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-sm"
            />
          </label>

          <button
            type="submit"
            className="py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
          >
            Save Instagram Post
          </button>
        </form>

        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Linked Instagram Posts ({instagramPosts.length})
          </h2>
          <div className="flex flex-col gap-3">
            {instagramPosts.map((post) => (
              <div
                key={post.id}
                className="p-3.5 sm:p-4 rounded-xl border border-light-outline-variant flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-label text-label-sm text-[#5E4E4A]">
                    {post.mediaType}
                  </span>
                  <h3 className="font-title text-title-sm text-[#171414] truncate">{post.title}</h3>
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 max-w-full font-body text-body-sm text-[#38251F] hover:underline"
                  >
                    <span className="truncate">{post.url}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteInstagramPost(post.id)}
                  className="p-2 rounded-lg text-light-error hover:bg-light-error-container shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
