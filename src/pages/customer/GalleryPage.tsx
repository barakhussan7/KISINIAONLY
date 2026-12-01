import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Instagram, X } from 'lucide-react';
import { GALLERY_CATEGORIES, extractInstagramInfo, IMAGES } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';
import { GalleryCategory } from '../../types';

export const GalleryPage: React.FC = () => {
  const { t, galleryPhotos, instagramPosts, platformSettings } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<'All' | GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredPhotos =
    selectedCategory === 'All'
      ? galleryPhotos
      : galleryPhotos.filter((p) => p.category === selectedCategory);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx + 1) % Math.max(1, filteredPhotos.length)
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((idx) =>
          idx === null
            ? null
            : (idx - 1 + Math.max(1, filteredPhotos.length)) % Math.max(1, filteredPhotos.length)
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, filteredPhotos.length]);

  const activePhoto = lightboxIndex !== null ? filteredPhotos[lightboxIndex] : null;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-8 sm:gap-12">
      {/* Header & Category Filter */}
      <div className="border-b border-light-outline-variant pb-6 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-[#38251F]">Kisinia Restaurant</span>
          <h1 className="font-headline text-display-md text-[#171414]">{t.gallery.title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
            {t.gallery.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setLightboxIndex(null);
            }}
            className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors ${
              selectedCategory === 'All'
                ? 'bg-[#38251F] text-[#FFF8F5]'
                : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
            }`}
          >
            {t.gallery.all}
          </button>
          {GALLERY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setLightboxIndex(null);
              }}
              className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#38251F] text-[#FFF8F5]'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Categorized Photo Grid */}
      {filteredPhotos.length === 0 ? (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-12 text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.gallery.emptyPhotos}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPhotos.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIndex(index)}
              className="group rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden text-left flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-light-surface-container">
                <SafeImage
                  src={photo.image}
                  alt={photo.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-[#5E4E4A]">{photo.category}</span>
                <h2 className="font-headline text-title-lg text-[#171414]">{photo.title}</h2>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Instagram Section */}
      <section className="border-t border-light-outline-variant pt-10 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-lg text-[#171414]">
              {t.gallery.instagramTitle}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t.gallery.instagramSubtitle}
            </p>
          </div>
          {platformSettings.instagramUrl && (
            <a
              href={platformSettings.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] transition-colors"
            >
              <Instagram className="w-4 h-4" />
              <span>{t.gallery.openInstagram}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(instagramPosts.length > 0
            ? instagramPosts
            : [
                {
                  id: 'default-ig',
                  url: platformSettings.instagramUrl || 'https://www.instagram.com/kisiniarestaurant',
                  title: 'Follow @kisiniarestaurant for nightly charcoal grill dishes and terrace highlights.',
                  mediaType: 'POST' as const,
                  thumbnailUrl: IMAGES.heroFeast,
                  active: true,
                },
              ]
          ).map((post) => {
            const info = extractInstagramInfo(post.url);
            return (
              <article
                key={post.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden flex flex-col justify-between"
              >
                {info.embedUrl ? (
                  <div className="w-full bg-light-surface-container-low">
                    <iframe
                      src={info.embedUrl}
                      title={post.title}
                      className="w-full h-[340px] sm:h-[420px] border-0"
                      loading="lazy"
                      allow="encrypted-media"
                    />
                  </div>
                ) : (
                  <div className="aspect-[4/3] w-full bg-[#38251F] overflow-hidden relative">
                    <SafeImage
                      src={post.thumbnailUrl || IMAGES.heroFeast}
                      alt={post.title}
                      className="w-full h-full object-cover opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-4">
                      <span className="inline-flex items-center gap-1.5 text-[#E8B8BC] font-label text-label-sm">
                        <Instagram className="w-4 h-4" />
                        <span>{post.mediaType}</span>
                      </span>
                    </div>
                  </div>
                )}

                <div className="p-5 flex flex-col gap-3">
                  <p className="font-body text-body-md text-[#171414]">{post.title}</p>
                  <a
                    href={info.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-label text-label-md text-[#38251F] hover:underline self-start"
                  >
                    <Instagram className="w-4 h-4" />
                    <span>{t.gallery.openInstagram}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Keyboard-Accessible Lightbox Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#171414]/90 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#171414] border border-[#E8B8BC]/25 rounded-xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#38251F] text-[#FFF8F5]">
              <div className="flex items-center gap-2 text-body-sm min-w-0">
                <span className="text-[#E8B8BC] font-label shrink-0">{activePhoto.category}</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="font-headline text-title-sm sm:text-title-md truncate">{activePhoto.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close lightbox"
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[#38251F] text-[#FFF8F5] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-black flex items-center justify-center max-h-[75dvh]">
              <SafeImage
                src={activePhoto.image}
                alt={activePhoto.title}
                className="max-h-[75dvh] w-auto max-w-full object-contain"
              />

              {filteredPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setLightboxIndex((idx) =>
                        idx === null
                          ? 0
                          : (idx - 1 + filteredPhotos.length) % filteredPhotos.length
                      )
                    }
                    className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#171414]/80 border border-[#E8B8BC]/30 text-[#FFF8F5] flex items-center justify-center hover:bg-[#38251F]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() =>
                      setLightboxIndex((idx) =>
                        idx === null ? 0 : (idx + 1) % filteredPhotos.length
                      )
                    }
                    className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#171414]/80 border border-[#E8B8BC]/30 text-[#FFF8F5] flex items-center justify-center hover:bg-[#38251F]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
