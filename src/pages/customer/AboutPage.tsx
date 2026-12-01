import React from 'react';
import { Clock, MapPin, Star, ArrowRight } from 'lucide-react';
import { IMAGES, KISINIA_LOGO_URL } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const AboutPage: React.FC = () => {
  const { t, platformSettings, kisiniaRestaurant, reviews, navigate } = useStore();

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-8 sm:gap-12">
      {/* Story Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center gap-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#38251F] p-1 border border-[#E8B8BC]/30">
              <img
                src={platformSettings.platformLogo || KISINIA_LOGO_URL}
                alt="Kisinia Restaurant"
                className="h-8 w-auto object-contain rounded"
              />
            </div>
            <span className="font-label text-label-md text-[#38251F]">{t.about.eyebrow}</span>
          </div>

          <h1 className="font-headline text-display-md text-[#171414]" style={{ textWrap: 'balance' }}>
            {platformSettings.aboutTitle || 'Rooted in Tanzanian warmth, served on every platter.'}
          </h1>

          <p className="font-body text-body-lg text-light-on-surface-variant leading-relaxed">
            {platformSettings.aboutStory}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-[#38251F]">
                <MapPin className="w-4 h-4" />
                <span>{t.about.locationLabel}</span>
              </span>
              <span className="font-body text-body-md text-[#171414]">
                {kisiniaRestaurant.address}
              </span>
            </div>
            <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-[#38251F]">
                <Clock className="w-4 h-4" />
                <span>{t.about.hoursLabel}</span>
              </span>
              <span className="font-body text-body-md text-[#171414]">
                {kisiniaRestaurant.openingHours}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate({ view: 'menu' })}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors"
            >
              <span>{t.about.exploreMenu}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'contact' })}
              className="px-6 py-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-[#171414] hover:bg-light-surface-container"
            >
              {t.nav.contact}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 rounded-xl overflow-hidden border border-light-outline-variant aspect-[16/10] bg-light-surface-container">
            <SafeImage
              src={platformSettings.aboutImage || IMAGES.diningInterior}
              alt="Kisinia Restaurant dining room interior"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="rounded-xl overflow-hidden border border-light-outline-variant aspect-[4/3] bg-light-surface-container">
            <SafeImage
              src={platformSettings.aboutSecondaryImage || IMAGES.terraceEvening}
              alt="Kisinia evening garden terrace"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="rounded-xl overflow-hidden border border-light-outline-variant aspect-[4/3] bg-light-surface-container">
            <SafeImage
              src={platformSettings.aboutTertiaryImage || IMAGES.specialPlatter}
              alt="Kisinia copper sharing platter"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Guest Reviews */}
      {reviews.length > 0 && (
        <section className="border-t border-light-outline-variant pt-10 flex flex-col gap-6">
          <h2 className="font-headline text-headline-lg text-[#171414]">
            {t.about.reviewsTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.slice(0, 6).map((rev) => (
              <article
                key={rev.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1 text-[#38251F]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-[#E8B8BC] text-[#38251F]" />
                    ))}
                  </div>
                  <p className="font-body text-body-md text-[#171414] leading-relaxed">
                    “{rev.comment}”
                  </p>
                </div>
                <span className="font-label text-label-sm text-[#5E4E4A]">
                  {rev.customerName}
                </span>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
