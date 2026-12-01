import React from 'react';
import { Calendar, ArrowRight } from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const SpecialOffersPage: React.FC = () => {
  const { t, activePromotions, products, addToCart, navigate } = useStore();

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-6 sm:gap-8">
      <div className="border-b border-light-outline-variant pb-6 flex flex-col gap-2">
        <span className="font-label text-label-md text-[#38251F]">Kisinia Restaurant</span>
        <h1 className="font-headline text-display-md text-[#171414]">{t.offers.title}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
          {t.offers.subtitle}
        </p>
      </div>

      {activePromotions.length === 0 ? (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-12 text-center flex flex-col items-center gap-4">
          <h2 className="font-headline text-headline-md text-[#171414]">{t.offers.emptyTitle}</h2>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            {t.offers.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => navigate({ view: 'menu' })}
            className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
          >
            {t.offers.browseMenu}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activePromotions.map((promo) => {
            const linkedDish = promo.productId
              ? products.find((p) => p.id === promo.productId)
              : undefined;

            const savingsAmount =
              promo.originalPrice && promo.discountedPrice
                ? promo.originalPrice - promo.discountedPrice
                : null;

            return (
              <article
                key={promo.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] w-full bg-light-surface-container overflow-hidden">
                  <SafeImage
                    src={promo.image}
                    alt={promo.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-4 sm:p-6 flex flex-col gap-4 flex-1 justify-between">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-label text-label-sm text-[#5E4E4A]">
                      {promo.badge && <span className="text-[#38251F] font-semibold">{promo.badge}</span>}
                      {promo.badge && <span aria-hidden="true">·</span>}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {t.offers.validThrough} {promo.endDate}
                        </span>
                      </span>
                    </div>

                    <h2 className="font-headline text-headline-md text-[#171414]">{promo.title}</h2>
                    <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
                      {promo.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-col">
                      {promo.discountedPrice ? (
                        <div className="flex items-baseline gap-2.5 tabular-nums">
                          <span className="font-mono text-headline-sm font-bold text-[#38251F]">
                            {formatTZS(promo.discountedPrice)}
                          </span>
                          {promo.originalPrice && (
                            <span className="font-mono text-body-md text-light-on-surface-variant line-through">
                              {formatTZS(promo.originalPrice)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="font-mono text-title-md text-[#38251F] font-semibold">
                          {promo.discountType === 'PERCENTAGE'
                            ? `${promo.discountValue}% Off`
                            : promo.discountType === 'FIXED_TZS'
                            ? `${formatTZS(promo.discountValue)} Off`
                            : 'Free Delivery'}
                        </span>
                      )}
                      {savingsAmount && savingsAmount > 0 && (
                        <span className="font-body text-body-sm text-[#1E7E4E] tabular-nums">
                          {t.offers.saveBadge} {formatTZS(savingsAmount)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (linkedDish) {
                          addToCart(linkedDish);
                        } else {
                          navigate({ view: 'menu' });
                        }
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors whitespace-nowrap"
                    >
                      <span>{linkedDish ? t.offers.orderOffer : t.offers.browseMenu}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
