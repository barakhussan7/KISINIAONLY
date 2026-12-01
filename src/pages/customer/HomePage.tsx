import React, { useState } from 'react';
import { ArrowRight, CalendarDays, Clock, MapPin, Phone, Plus, Instagram, MessageCircle } from 'lucide-react';
import { IMAGES, KISINIA_LOGO_URL, formatTZS, formatWhatsAppUrl } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const HomePage: React.FC = () => {
  const {
    t,
    kisiniaRestaurant,
    hasSeededRestaurant,
    products,
    activePromotions,
    galleryPhotos,
    platformSettings,
    isStaffAuthenticated,
    seedStarterKisinia,
    addToCart,
    navigate,
  } = useStore();

  const [seeding, setSeeding] = useState(false);

  const featuredProducts = (() => {
    const featured = products.filter((p) => p.featured && p.available);
    if (featured.length >= 4) return featured.slice(0, 6);
    const others = products.filter((p) => !p.featured && p.available);
    return [...featured, ...others].slice(0, 6);
  })();

  const previewOffers = activePromotions.slice(0, 2);
  const previewGallery = galleryPhotos.slice(0, 4);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterKisinia();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col">
      {/* Staff Seed Prompt when menu/gallery is empty */}
      {isStaffAuthenticated && !hasSeededRestaurant && (
        <section className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin pt-6">
          <div className="rounded-xl border border-[#38251F]/25 bg-[#FBECEF] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-title text-title-md text-[#38251F]">{t.home.dbReady}</span>
              <span className="font-body text-body-sm text-[#5E4E4A]">{t.home.dbEmpty}</span>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
            >
              {seeding ? 'Seeding...' : t.home.seedStarter}
            </button>
          </div>
        </section>
      )}

      {/* 1. Editorial Hero Showcase */}
      <section className="bg-[#38251F] text-[#FFF8F5]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin py-8 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-5 sm:gap-6">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-[#E8B8BC]">
              <span>
                {kisiniaRestaurant.isOpen ? t.home.openBadge : t.home.closedBadge}
              </span>
              <span aria-hidden="true">·</span>
              <span>{kisiniaRestaurant.openingHours}</span>
              <span aria-hidden="true">·</span>
              <span>{kisiniaRestaurant.area}</span>
            </div>

            <h1
              className="font-display text-display-lg text-[#FFF8F5]"
              style={{ textWrap: 'balance' }}
            >
              {platformSettings.heroHeadline || 'Where charcoal fire meets coastal hospitality.'}
            </h1>

            <p className="font-body text-body-lg text-[#EAD9D6] max-w-xl leading-relaxed">
              {platformSettings.heroSubheadline ||
                'Savor shared Kisinia platters, Indian Ocean red snapper, saffron biryani, and flame-grilled cuts crafted fresh daily.'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate({ view: 'menu' })}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-md sm:text-label-lg hover:bg-[#FFF8F5] transition-colors whitespace-nowrap"
              >
                <span>{t.home.orderNow}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'reserve' })}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[#FFF8F5] text-[#171414] font-label text-label-md sm:text-label-lg hover:bg-[#E8B8BC] transition-colors whitespace-nowrap"
              >
                <CalendarDays className="w-4 h-4" />
                <span>{t.home.reserveTable}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'menu' })}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg border border-[#E8B8BC]/40 text-[#FFF8F5] font-label text-label-md sm:text-label-lg hover:bg-[#4B342D] transition-colors whitespace-nowrap"
              >
                {t.home.exploreMenu}
              </button>
            </div>

            <div className="pt-4 border-t border-[#E8B8BC]/20 flex flex-wrap items-center gap-x-4 gap-y-2 text-body-sm text-[#EAD9D6]">
              <span className="tabular-nums">
                Prep {kisiniaRestaurant.prepTime}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Delivery {formatTZS(kisiniaRestaurant.deliveryFee)} or Free Pickup
              </span>
              <span aria-hidden="true">·</span>
              <span>{kisiniaRestaurant.phone}</span>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl overflow-hidden border border-[#E8B8BC]/25 bg-[#171414] aspect-[16/10] lg:aspect-auto lg:min-h-[420px]">
              <SafeImage
                src={platformSettings.heroBannerImage || IMAGES.heroFeast}
                alt="Kisinia Restaurant signature seafood platter and charcoal dishes"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Dishes */}
      <section className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-10 sm:py-14 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-lg text-[#171414]">
              {t.home.featuredDishes}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t.home.featuredSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ view: 'menu' })}
            className="inline-flex items-center gap-1.5 font-label text-label-lg text-[#38251F] hover:underline whitespace-nowrap"
          >
            <span>{t.home.viewFullMenu}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-10 text-center flex flex-col items-center gap-3">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Our kitchen menu is loading or awaiting starter dishes.
            </p>
            <button
              type="button"
              onClick={() => navigate({ view: 'menu' })}
              className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md"
            >
              {t.home.exploreMenu}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.map((dish) => (
              <article
                key={dish.id}
                className="group rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                <button
                  type="button"
                  onClick={() => navigate({ view: 'dish', dishId: dish.id })}
                  className="text-left flex flex-col flex-1"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-light-surface-container">
                    <SafeImage
                      src={dish.image}
                      alt={dish.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 flex flex-col gap-2 flex-1">
                    <span className="font-label text-label-sm text-[#5E4E4A]">
                      {dish.categoryName}
                    </span>
                    <h3 className="font-headline text-headline-sm text-[#171414]">
                      {dish.name}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                      {dish.description}
                    </p>
                  </div>
                </button>
                <div className="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
                  <span className="font-mono text-title-md text-[#38251F] font-semibold tabular-nums">
                    {formatTZS(dish.price)}
                  </span>
                  <button
                    type="button"
                    disabled={!dish.available}
                    onClick={() => addToCart(dish)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{dish.available ? t.home.addToCart.replace('+ ', '') : t.home.unavailable}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 3. Active Special Offers Preview (automatically hidden if none active) */}
      {previewOffers.length > 0 && (
        <section className="bg-[#FDF2EE] border-y border-light-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin py-10 sm:py-14 flex flex-col gap-6 sm:gap-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg text-[#171414]">
                  {t.home.specialOffersTitle}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {t.home.specialOffersSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate({ view: 'offers' })}
                className="inline-flex items-center gap-1.5 font-label text-label-lg text-[#38251F] hover:underline whitespace-nowrap"
              >
                <span>{t.home.viewAllOffers}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {previewOffers.map((promo) => {
                const linkedDish = promo.productId
                  ? products.find((p) => p.id === promo.productId)
                  : undefined;
                return (
                  <article
                    key={promo.id}
                    className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch"
                  >
                    <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-light-surface-container">
                      <SafeImage
                        src={promo.image}
                        alt={promo.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                      <div className="flex flex-col gap-2">
                        {promo.badge && (
                          <span className="font-label text-label-sm text-[#38251F]">
                            {promo.badge}
                          </span>
                        )}
                        <h3 className="font-headline text-headline-sm text-[#171414]">
                          {promo.title}
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-3">
                          {promo.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
                        <div className="flex items-baseline gap-2 tabular-nums">
                          {promo.discountedPrice ? (
                            <>
                              <span className="font-mono text-title-md font-bold text-[#38251F]">
                                {formatTZS(promo.discountedPrice)}
                              </span>
                              {promo.originalPrice && (
                                <span className="font-mono text-body-sm text-light-on-surface-variant line-through">
                                  {formatTZS(promo.originalPrice)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {t.offers.validThrough} {promo.endDate}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (linkedDish) {
                              addToCart(linkedDish);
                            } else {
                              navigate({ view: 'offers' });
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] transition-colors whitespace-nowrap"
                        >
                          {linkedDish ? t.offers.orderOffer : t.home.viewAllOffers}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 4. Gallery Mosaic & About Kisinia */}
      <section className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
        <div className="lg:col-span-6 flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#38251F] p-1 border border-[#E8B8BC]/30">
              <img
                src={platformSettings.platformLogo || KISINIA_LOGO_URL}
                alt="Kisinia Restaurant crest"
                className="h-8 w-auto object-contain rounded"
              />
            </div>
            <span className="font-label text-label-md text-[#38251F]">{t.home.aboutLabel}</span>
          </div>

          <h2 className="font-headline text-headline-lg text-[#171414]" style={{ textWrap: 'balance' }}>
            {platformSettings.aboutTitle || 'Rooted in Tanzanian warmth, served on every platter.'}
          </h2>

          <p className="font-body text-body-lg text-light-on-surface-variant leading-relaxed">
            {platformSettings.aboutStory}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate({ view: 'about' })}
              className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors"
            >
              {t.home.readOurStory}
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'gallery' })}
              className="px-5 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-[#171414] font-label text-label-lg hover:bg-light-surface-container transition-colors"
            >
              {t.home.viewFullGallery}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-4">
          {(previewGallery.length > 0
            ? previewGallery
            : [
                { id: 'f1', title: 'Kisinia Dining Room', category: 'Interior', image: IMAGES.diningInterior },
                { id: 'f2', title: 'Twilight Courtyard', category: 'Exterior', image: IMAGES.terraceEvening },
                { id: 'f3', title: 'Grand Sharing Platter', category: 'Food', image: IMAGES.specialPlatter },
                { id: 'f4', title: 'Charcoal Seafood Feast', category: 'Food', image: IMAGES.heroFeast },
              ]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate({ view: 'gallery' })}
              className="group relative rounded-xl overflow-hidden border border-light-outline-variant aspect-[4/3] bg-light-surface-container text-left"
            >
              <SafeImage
                src={item.image}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3">
                <span className="font-body text-body-sm text-white line-clamp-1">{item.title}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Visit & Contact Strip */}
      <section className="bg-[#171414] text-[#FFF8F5] border-t border-[#38251F]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin py-10 sm:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
          <div className="flex flex-col gap-2 max-w-xl">
            <h2 className="font-headline text-headline-lg text-[#FFF8F5]">
              {t.home.contactTitle}
            </h2>
            <p className="font-body text-body-md text-[#EAD9D6]">
              {t.home.contactSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-3 text-body-sm text-[#E8B8BC]">
              <span className="inline-flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{kisiniaRestaurant.address}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{kisiniaRestaurant.openingHours}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0" />
                <span>{kisiniaRestaurant.phone}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp: {platformSettings.whatsappNumber || '0685919313'}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <a
              href={formatWhatsAppUrl(platformSettings.whatsappNumber || '0685919313')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg border border-[#E8B8BC]/40 text-[#E8B8BC] font-label text-label-md sm:text-label-lg hover:bg-[#38251F] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
            {platformSettings.instagramUrl && (
              <a
                href={platformSettings.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg border border-[#E8B8BC]/40 text-[#E8B8BC] font-label text-label-md sm:text-label-lg hover:bg-[#38251F] transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>Instagram</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => navigate({ view: 'reserve' })}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-md sm:text-label-lg hover:bg-[#FFF8F5] transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              <span>{t.home.reserveTable}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'contact' })}
              className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg border border-[#E8B8BC]/40 text-[#FFF8F5] font-label text-label-md sm:text-label-lg hover:bg-[#38251F] transition-colors"
            >
              {t.home.getDirections}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
