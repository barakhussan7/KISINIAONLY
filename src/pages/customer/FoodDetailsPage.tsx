import React, { useState } from 'react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const FoodDetailsPage: React.FC<{ dishId: string }> = ({ dishId }) => {
  const { t, products, kisiniaRestaurant, addToCart, navigate } = useStore();
  const product = products.find((d) => d.id === dishId);

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md">{t.dish.notFound}</h1>
        <button
          type="button"
          onClick={() => navigate({ view: 'menu' })}
          className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg"
        >
          {t.dish.browseMenu}
        </button>
      </div>
    );
  }

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const selectedAddons = product.addOns.filter((a) => selectedAddonIds.includes(a.id));
  const addonsPrice = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const unitPrice = product.price + addonsPrice;
  const lineTotal = unitPrice * quantity;

  const handleAdd = () => {
    addToCart(product, selectedAddons, specialInstructions, quantity);
    navigate({ view: 'cart' });
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 font-label text-label-md text-light-on-surface-variant"
      >
        <button type="button" onClick={() => navigate({ view: 'home' })} className="hover:text-[#38251F]">
          {t.dish.home}
        </button>
        <span>/</span>
        <button type="button" onClick={() => navigate({ view: 'menu' })} className="hover:text-[#38251F]">
          {t.dish.menu}
        </button>
        <span>/</span>
        <span className="text-[#171414] break-words">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container aspect-[4/3]">
          <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
        </div>

        <div className="lg:col-span-6 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-sm text-[#5E4E4A]">
              {kisiniaRestaurant.name} · {product.categoryName}
            </span>
            <h1 className="font-headline text-headline-lg text-[#171414]">{product.name}</h1>
            <p className="font-mono text-headline-sm text-[#38251F] font-semibold tabular-nums">
              {formatTZS(product.price)}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant pt-1 leading-relaxed">
              {product.description}
            </p>
          </div>

          {product.addOns.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-light-outline-variant pt-5">
              <h2 className="font-title text-title-md text-[#171414]">
                {t.dish.optionalAddons}
              </h2>
              <div className="flex flex-col gap-2">
                {product.addOns.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#FBECEF] border-[#38251F]'
                          : 'bg-light-surface-container-low border-light-outline-variant'
                      }`}
                    >
                      <span className="flex items-center gap-3 font-body text-body-md min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(addon.id)}
                          className="w-4 h-4 accent-[#38251F] shrink-0"
                        />
                        <span className="break-words">{addon.name}</span>
                      </span>
                      <span className="font-mono text-label-md text-[#171414] tabular-nums shrink-0">
                        +{formatTZS(addon.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1 border-t border-light-outline-variant pt-5">
            <span className="font-label text-label-md text-[#171414]">
              {t.dish.specialInstructions}
            </span>
            <textarea
              rows={2}
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder={t.dish.instructionsPlaceholder}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
            <div className="inline-flex items-center rounded-lg border border-light-outline-variant bg-light-surface-container-low shrink-0">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center font-headline text-title-md"
              >
                -
              </button>
              <span className="w-8 text-center font-title text-title-md tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="w-11 h-11 flex items-center justify-center font-headline text-title-md"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!product.available}
              onClick={handleAdd}
              className="flex-1 min-w-[200px] py-3.5 px-5 sm:px-6 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors tabular-nums disabled:opacity-50"
            >
              {product.available ? `${t.dish.addToCart} · ${formatTZS(lineTotal)}` : t.dish.unavailable}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
