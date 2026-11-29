import React, { useState } from 'react';
import { Trash2, ExternalLink } from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  IMAGES,
  formatTZS,
  isPromotionCurrentlyActive,
} from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { GalleryCategory, Promotion } from '../../types';
import { SafeImage } from '../../components/SafeImage';
import { ImageUploader } from '../../components/ImageUploader';

export const StaffPromotionsTab: React.FC = () => {
  const {
    kisiniaRestaurant,
    promotions,
    products,
    savePromotion,
    deletePromotion,
  } = useStore();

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

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const origNum = promoOriginalPrice.trim() ? Math.max(0, Number(promoOriginalPrice)) : undefined;
    const discNum = promoDiscountedPrice.trim()
      ? Math.max(0, Number(promoDiscountedPrice))
      : undefined;

    await savePromotion({
      id: `promo-${Date.now()}`,
      title: promoTitle.trim(),
      ...(promoBadge.trim() ? { badge: promoBadge.trim() } : {}),
      description: promoDesc.trim(),
      image: promoImg || IMAGES.specialPlatter,
      ...(promoImgPath ? { imagePath: promoImgPath } : {}),
      restaurantId: kisiniaRestaurant.id,
      ...(promoProductId ? { productId: promoProductId } : {}),
      ...(origNum !== undefined ? { originalPrice: origNum } : {}),
      ...(discNum !== undefined ? { discountedPrice: discNum } : {}),
      discountType: promoType,
      discountValue: Math.max(0, Number(promoValue) || 0),
      active: promoActive,
      startDate: promoStart,
      endDate: promoEnd,
    });

    setPromoTitle('');
    setPromoDesc('');
    setPromoOriginalPrice('');
    setPromoDiscountedPrice('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={handleSavePromo}
        className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4"
      >
        <h2 className="font-headline text-headline-sm text-[#171414]">
          Create Special Offer
        </h2>

        <ImageUploader
          label="Offer Image (Supabase promotion-images · Max 5 MB)"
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

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Badge Label</span>
            <input
              type="text"
              value={promoBadge}
              onChange={(e) => setPromoBadge(e.target.value)}
              placeholder="Save 15%"
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Linked Dish (optional)</span>
            <select
              value={promoProductId}
              onChange={(e) => setPromoProductId(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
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

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Original Price (TZS)</span>
            <input
              type="number"
              min={0}
              value={promoOriginalPrice}
              onChange={(e) => setPromoOriginalPrice(e.target.value)}
              placeholder="58000"
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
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
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Discount Type</span>
            <select
              value={promoType}
              onChange={(e) => setPromoType(e.target.value as Promotion['discountType'])}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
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
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Start Date</span>
            <input
              type="date"
              required
              value={promoStart}
              onChange={(e) => setPromoStart(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">End Date</span>
            <input
              type="date"
              required
              value={promoEnd}
              onChange={(e) => setPromoEnd(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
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
          className="py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
        >
          Save Special Offer
        </button>
      </form>

      <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm text-[#171414]">
          All Special Offers ({promotions.length})
        </h2>
        <div className="flex flex-col gap-3">
          {promotions.map((p) => {
            const currentlyLive = isPromotionCurrentlyActive(p);
            return (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-light-outline-variant flex flex-col sm:flex-row gap-4 justify-between items-start"
              >
                <div className="flex gap-3 min-w-0">
                  <SafeImage
                    src={p.image}
                    alt={p.title}
                    className="w-20 h-20 rounded-lg object-cover shrink-0"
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
                    {p.discountedPrice && (
                      <span className="font-mono text-label-md text-[#38251F] tabular-nums">
                        {formatTZS(p.discountedPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void savePromotion({ ...p, active: !p.active })}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
                  >
                    {p.active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deletePromotion(p)}
                    className="px-3 py-1.5 rounded-lg text-light-error hover:bg-light-error-container font-label text-label-sm"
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
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCat, setPhotoCat] = useState<GalleryCategory>('Food');
  const [photoUrl, setPhotoUrl] = useState<string>(IMAGES.heroFeast);
  const [photoPath, setPhotoPath] = useState('');
  const [photoOrder, setPhotoOrder] = useState('1');

  // Instagram state
  const [igUrl, setIgUrl] = useState('https://www.instagram.com/kisiniarestaurant');
  const [igTitle, setIgTitle] = useState('');
  const [igType, setIgType] = useState<'POST' | 'REEL' | 'VIDEO'>('POST');

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveGalleryPhoto({
      id: `gal-${Date.now()}`,
      title: photoTitle.trim(),
      category: photoCat,
      image: photoUrl || IMAGES.heroFeast,
      ...(photoPath ? { imagePath: photoPath } : {}),
      active: true,
      sortOrder: Math.max(0, Number(photoOrder) || 1),
    });
    setPhotoTitle('');
    setPhotoPath('');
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
          onSubmit={handleSavePhoto}
          className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4"
        >
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Add Gallery Photo
          </h2>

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

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Category</span>
              <select
                value={photoCat}
                onChange={(e) => setPhotoCat(e.target.value as GalleryCategory)}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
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
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            className="py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
          >
            Publish to Gallery
          </button>
        </form>

        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Gallery Photos ({galleryPhotos.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {galleryPhotos.map((p) => (
              <article
                key={p.id}
                className="rounded-xl border border-light-outline-variant overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-light-surface-container">
                  <SafeImage src={p.image} alt={p.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-label text-label-sm text-[#5E4E4A] block">
                      {p.category}
                    </span>
                    <h3 className="font-title text-title-sm text-[#171414] truncate">{p.title}</h3>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${p.title}`}
                    onClick={() => void deleteGalleryPhoto(p)}
                    className="p-2 rounded-lg text-light-error hover:bg-light-error-container shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Instagram Feed Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-light-outline-variant pt-8">
        <form
          onSubmit={handleSaveInstagram}
          className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4"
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

        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Linked Instagram Posts ({instagramPosts.length})
          </h2>
          <div className="flex flex-col gap-3">
            {instagramPosts.map((post) => (
              <div
                key={post.id}
                className="p-4 rounded-xl border border-light-outline-variant flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="font-label text-label-sm text-[#5E4E4A]">
                    {post.mediaType}
                  </span>
                  <h3 className="font-title text-title-sm text-[#171414] truncate">{post.title}</h3>
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-body text-body-sm text-[#38251F] hover:underline truncate"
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
