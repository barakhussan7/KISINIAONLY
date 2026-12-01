import React, { useMemo, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const MenuPage: React.FC<{ initialCategory?: string; initialQuery?: string }> = ({
  initialCategory,
  initialQuery,
}) => {
  const { t, products, categories, addToCart, navigate, kisiniaRestaurant } = useStore();
  const [selectedCat, setSelectedCat] = useState(initialCategory || 'ALL');
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'ALL' && p.categoryName !== selectedCat && p.categoryId !== selectedCat) {
        return false;
      }
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedCat, searchQuery]);

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-6 sm:gap-8">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-light-outline-variant pb-6">
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-[#38251F]">
            {kisiniaRestaurant.name} · {kisiniaRestaurant.isOpen ? t.home.openBadge : t.home.closedBadge}
          </span>
          <h1 className="font-headline text-display-md text-[#171414]">{t.menu.title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
            {t.menu.subtitle}
          </p>
        </div>

        <label className="relative w-full md:w-80 shrink-0">
          <Search className="w-4 h-4 text-[#5E4E4A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.menu.searchPlaceholder}
            aria-label={t.menu.searchPlaceholder}
            className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2.5 font-body text-body-md text-[#171414] placeholder:text-[#7D6A66] focus:border-[#38251F] focus:outline-none"
          />
        </label>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('ALL')}
            className={`px-3.5 sm:px-4 py-2 rounded-lg font-label text-label-sm sm:text-label-md transition-colors ${
              selectedCat === 'ALL'
                ? 'bg-[#38251F] text-[#FFF8F5]'
                : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
            }`}
          >
            {t.menu.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.name)}
              className={`px-3.5 sm:px-4 py-2 rounded-lg font-label text-label-sm sm:text-label-md transition-colors ${
                selectedCat === cat.name
                  ? 'bg-[#38251F] text-[#FFF8F5]'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {filteredProducts.length} {t.menu.availableCount}
        </span>
      </div>

      {/* Dish Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-12 text-center flex flex-col items-center gap-3">
          <h2 className="font-headline text-headline-sm text-[#171414]">{t.menu.noMatches}</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.menu.tryClearing}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('ALL');
              setSearchQuery('');
            }}
            className="px-5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md"
          >
            {t.menu.allCategories}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((dish) => (
            <article
              key={dish.id}
              className="group rounded-xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <button
                type="button"
                onClick={() => navigate({ view: 'dish', dishId: dish.id })}
                className="text-left flex flex-col flex-1"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-light-surface-container relative">
                  <SafeImage
                    src={dish.image}
                    alt={dish.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  {!dish.available && (
                    <div className="absolute inset-0 bg-[#171414]/65 flex items-center justify-center">
                      <span className="px-3 py-1.5 rounded-lg bg-[#FFF8F5] text-[#171414] font-label text-label-md">
                        {t.menu.unavailable}
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-5 flex flex-col gap-2 flex-1">
                  <div className="flex items-center gap-2 font-label text-label-sm text-[#5E4E4A]">
                    <span>{dish.categoryName}</span>
                    {dish.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#38251F]">Chef Featured</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-headline text-headline-sm text-[#171414]">{dish.name}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-3">
                    {dish.description}
                  </p>
                </div>
              </button>

              <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2.5">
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
                  <span>{dish.available ? t.home.addToCart.replace('+ ', '') : t.menu.unavailable}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
