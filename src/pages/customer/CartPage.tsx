import React from 'react';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const CartPage: React.FC = () => {
  const {
    t,
    cart,
    kisiniaRestaurant,
    firebaseUser,
    openAuthModal,
    updateCartQuantity,
    removeCartItem,
    clearCart,
    navigate,
  } = useStore();

  const subtotal = cart.reduce((sum, item) => {
    const addons = item.selectedAddons.reduce((a, b) => a + b.price, 0);
    return sum + (item.basePrice + addons) * item.quantity;
  }, 0);
  const deliveryFee = kisiniaRestaurant.deliveryFee ?? 3500;
  const minOrder = kisiniaRestaurant.minimumOrder ?? 0;
  const total = subtotal + (cart.length > 0 ? deliveryFee : 0);

  if (cart.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section flex flex-col items-center text-center gap-4">
        <span className="w-16 h-16 rounded-full bg-light-surface-container flex items-center justify-center text-[#5E4E4A]">
          <ShoppingBag className="w-7 h-7" />
        </span>
        <h1 className="font-headline text-headline-md text-[#171414]">{t.cart.emptyTitle}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          {t.cart.emptyDesc}
        </p>
        <button
          type="button"
          onClick={() => navigate({ view: 'menu' })}
          className="px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
        >
          {t.cart.browseMenu}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#171414]">{t.cart.title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.cart.orderingFrom}{' '}
            <button
              type="button"
              onClick={() => navigate({ view: 'menu' })}
              className="text-[#38251F] font-semibold hover:underline"
            >
              {kisiniaRestaurant.name}
            </button>
          </p>
        </div>

        <button
          type="button"
          onClick={clearCart}
          className="px-4 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-md hover:opacity-90"
        >
          {t.cart.clearCart}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-8 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant divide-y divide-light-outline-variant">
          {cart.map((item) => {
            const unitPrice =
              item.basePrice + item.selectedAddons.reduce((sum, a) => sum + a.price, 0);
            return (
              <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
                <div className="flex gap-3 sm:gap-4 min-w-0">
                  <SafeImage
                    src={item.image}
                    alt={item.name}
                    className="w-20 h-20 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex flex-col gap-1 min-w-0">
                    <h2 className="font-headline text-title-lg text-[#171414]">{item.name}</h2>
                    {item.selectedAddons.length > 0 && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Extras: {item.selectedAddons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.specialInstructions && (
                      <p className="font-body text-body-sm text-[#38251F]">
                        Note: {item.specialInstructions}
                      </p>
                    )}
                    <span className="font-mono text-title-sm text-[#171414] tabular-nums pt-1">
                      {formatTZS(unitPrice)} {t.cart.each}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-4 shrink-0">
                  <div className="inline-flex items-center rounded-lg border border-light-outline-variant bg-light-surface-container-low">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => updateCartQuantity(item.id, -1)}
                      className="w-9 h-9 flex items-center justify-center font-headline"
                    >
                      -
                    </button>
                    <span className="w-7 text-center font-title text-title-sm tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => updateCartQuantity(item.id, 1)}
                      className="w-9 h-9 flex items-center justify-center font-headline"
                    >
                      +
                    </button>
                  </div>

                  <span className="font-mono text-title-md text-[#171414] tabular-nums sm:min-w-[110px] text-right">
                    {formatTZS(unitPrice * item.quantity)}
                  </span>

                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => removeCartItem(item.id)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-light-error hover:bg-light-error-container"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5">
          <h2 className="font-headline text-headline-sm text-[#171414]">{t.cart.orderSummary}</h2>
          <div className="flex flex-col gap-2 text-body-md">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">{t.cart.subtotal}</span>
              <span className="font-mono tabular-nums font-medium">{formatTZS(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">{t.cart.deliveryFee}</span>
              <span className="font-mono tabular-nums font-medium">{formatTZS(deliveryFee)}</span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Free pickup at Kisinia Restaurant selectable at checkout.
            </p>
            <div className="border-t border-light-outline-variant pt-3 mt-1 flex justify-between font-headline text-title-lg">
              <span>{t.cart.total}</span>
              <span className="font-mono text-[#38251F] tabular-nums">{formatTZS(total)}</span>
            </div>
          </div>

          {subtotal < minOrder && (
            <div className="p-3 rounded-lg bg-light-warning-container text-light-on-warning-container font-body text-body-sm">
              Add {formatTZS(minOrder - subtotal)} more to reach the {formatTZS(minOrder)} minimum order for{' '}
              {kisiniaRestaurant.name}.
            </div>
          )}

          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => openAuthModal('login', 'CUSTOMER')}
              className="w-full py-3.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
            >
              {t.cart.signInToCheckout}
            </button>
          ) : (
            <button
              type="button"
              disabled={subtotal < minOrder}
              onClick={() => navigate({ view: 'checkout' })}
              className="w-full py-3.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
            >
              {t.cart.proceedToCheckout}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};
