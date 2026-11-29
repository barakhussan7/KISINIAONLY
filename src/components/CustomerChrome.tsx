import React, { useRef, useState } from 'react';
import { CalendarDays, Menu, X, ShoppingBag, Instagram, Globe } from 'lucide-react';
import { KISINIA_LOGO_URL } from '../data/seedData';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';
import { AppRoute } from '../types';

export const BrandedLoadingScreen: React.FC<{ label?: string }> = ({ label }) => (
  <div className="min-h-screen bg-[#171414] text-[#FFF8F5] flex flex-col items-center justify-center p-6 gap-5">
    <div className="rounded-xl bg-[#38251F] border border-[#E8B8BC]/25 p-3 shadow-lg">
      <img
        src={KISINIA_LOGO_URL}
        alt="Kisinia Restaurant"
        className="h-20 w-auto object-contain rounded-lg"
      />
    </div>
    <div className="text-center flex flex-col gap-1">
      <p className="font-headline text-headline-sm text-[#FFF8F5] tracking-tight">
        Kisinia Restaurant
      </p>
      <p className="font-body text-body-sm text-[#E8B8BC]">
        {label || 'Preparing your table...'}
      </p>
    </div>
  </div>
);

export const CustomerLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    language,
    setLanguage,
    t,
    authReady,
    cartCount,
    firebaseUser,
    userProfile,
    isStaffAuthenticated,
    orders,
    openAuthModal,
    platformSettings,
    kisiniaRestaurant,
    showToast,
    toast,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const secretAdminClicksRef = useRef<{ count: number; lastClickAt: number }>({
    count: 0,
    lastClickAt: 0,
  });

  if (!authReady) {
    return <BrandedLoadingScreen />;
  }

  const activeOrder = orders.find(
    (o) =>
      o.customerId === firebaseUser?.uid &&
      o.orderStatus !== 'COMPLETED' &&
      o.orderStatus !== 'REJECTED' &&
      o.orderStatus !== 'CANCELLED'
  );

  const handleHiddenAdminIconClick = (e: React.MouseEvent<HTMLSpanElement>) => {
    const now = Date.now();
    const withinWindow = now - secretAdminClicksRef.current.lastClickAt <= 3000;
    const nextCount = withinWindow ? secretAdminClicksRef.current.count + 1 : 1;
    secretAdminClicksRef.current = { count: nextCount, lastClickAt: now };

    if (nextCount >= 5) {
      e.stopPropagation();
      secretAdminClicksRef.current = { count: 0, lastClickAt: 0 };
      showToast('Kisinia Staff Management unlocked', 'info');
      navigate({ view: 'manage', tab: 'dashboard' });
    }
  };

  const navItems: Array<{ label: string; target: AppRoute; active: boolean }> = [
    { label: t.nav.home, target: { view: 'home' }, active: route.view === 'home' },
    {
      label: t.nav.menu,
      target: { view: 'menu' },
      active: route.view === 'menu' || route.view === 'dish',
    },
    { label: t.nav.offers, target: { view: 'offers' }, active: route.view === 'offers' },
    { label: t.nav.gallery, target: { view: 'gallery' }, active: route.view === 'gallery' },
    { label: t.nav.about, target: { view: 'about' }, active: route.view === 'about' },
    { label: t.nav.contact, target: { view: 'contact' }, active: route.view === 'contact' },
  ];

  const userInitials = (
    userProfile?.fullName ||
    firebaseUser?.displayName ||
    firebaseUser?.email ||
    'KR'
  )
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

  const handleNavClick = (target: AppRoute) => {
    setMobileMenuOpen(false);
    navigate(target);
  };

  const logoSrc = platformSettings.platformLogo || KISINIA_LOGO_URL;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      {/* Shared Kisinia Header */}
      <header className="sticky top-0 z-30 bg-[#FFF8F5]/95 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin h-20 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick({ view: 'home' })}
            className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-lg whitespace-nowrap shrink-0"
          >
            <span
              onClick={handleHiddenAdminIconClick}
              className="inline-flex items-center justify-center rounded-lg bg-[#38251F] px-1.5 py-1 border border-[#E8B8BC]/30 shrink-0"
            >
              <img
                src={logoSrc}
                alt={platformSettings.platformName || 'Kisinia Restaurant'}
                className="h-9 w-auto object-contain rounded"
              />
            </span>
            <span className="font-headline text-headline-sm text-[#171414] tracking-tight font-bold">
              {platformSettings.platformName || 'Kisinia Restaurant'}
            </span>
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-3.5 xl:gap-5 font-label text-label-md xl:text-label-lg text-light-on-surface-variant"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.target)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  item.active
                    ? 'text-[#38251F] border-[#E8B8BC] font-semibold'
                    : 'border-transparent hover:text-[#38251F] hover:border-[#EAD9D6]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavClick({ view: 'reserve' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors font-semibold ${
                route.view === 'reserve'
                  ? 'bg-[#38251F] text-[#FFF8F5]'
                  : 'bg-[#E8B8BC] text-[#171414] hover:bg-[#38251F] hover:text-[#FFF8F5]'
              }`}
            >
              <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.reserve}</span>
            </button>
            {activeOrder && (
              <button
                type="button"
                onClick={() => handleNavClick({ view: 'tracking', orderId: activeOrder.id })}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route.view === 'tracking'
                    ? 'text-[#38251F] border-[#E8B8BC] font-semibold'
                    : 'border-transparent text-[#38251F] hover:border-[#E8B8BC]'
                }`}
              >
                {t.nav.trackOrder}
              </button>
            )}
            {isStaffAuthenticated && (
              <button
                type="button"
                onClick={() => handleNavClick({ view: 'manage', tab: 'dashboard' })}
                className="whitespace-nowrap shrink-0 py-1 text-[#38251F] font-semibold hover:underline"
              >
                {t.nav.manage}
              </button>
            )}
          </nav>

          {/* Zone 3: Language, Account, Cart & Mobile Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <label className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0">
              <Globe className="w-4 h-4 text-[#38251F]" aria-hidden="true" />
              <select
                aria-label={t.nav.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value === 'sw' ? 'sw' : 'en')}
                className="bg-transparent font-label text-label-md text-light-on-surface focus:outline-none cursor-pointer pr-1"
              >
                <option value="en">EN</option>
                <option value="sw">SW</option>
              </select>
            </label>

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => handleNavClick({ view: 'account' })}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  route.view === 'account'
                    ? 'bg-[#38251F] border-[#38251F] text-[#FFF8F5]'
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                {userProfile?.profileImage ? (
                  <SafeImage
                    src={userProfile.profileImage}
                    alt={userProfile.fullName}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#E8B8BC] text-[#171414] text-label-sm font-label flex items-center justify-center">
                    {userInitials}
                  </span>
                )}
                <span className="font-label text-label-md hidden sm:inline">
                  {(userProfile?.fullName || firebaseUser.displayName || 'Account').split(' ')[0]}
                </span>
              </button>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login', 'CUSTOMER')}
                  className="px-4 py-2 rounded-lg text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {t.nav.logIn}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup', 'CUSTOMER')}
                  className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors whitespace-nowrap shrink-0"
                >
                  {t.nav.signUp}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleNavClick({ view: 'cart' })}
              aria-label={`Shopping cart with ${cartCount} items`}
              className={`relative inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors shrink-0 ${
                route.view === 'cart'
                  ? 'bg-[#38251F] border-[#38251F] text-[#FFF8F5]'
                  : 'bg-light-surface-container-low border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
              }`}
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[20px] h-[20px] px-1 rounded-full bg-[#E8B8BC] text-[#171414] font-label text-label-sm tabular-nums border border-[#FFF8F5]"
                >
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-[#171414]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-light-outline-variant bg-[#FFF8F5] px-4 py-4 flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.target)}
                className={`w-full text-left px-3 py-2.5 rounded-lg font-label text-label-lg ${
                  item.active
                    ? 'bg-[#38251F] text-[#FFF8F5]'
                    : 'text-[#171414] hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleNavClick({ view: 'reserve' })}
              className={`w-full text-left px-3 py-2.5 rounded-lg font-label text-label-lg inline-flex items-center gap-2 ${
                route.view === 'reserve'
                  ? 'bg-[#38251F] text-[#FFF8F5]'
                  : 'bg-[#E8B8BC] text-[#171414]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>{t.nav.reserve}</span>
            </button>

            {activeOrder && (
              <button
                type="button"
                onClick={() => handleNavClick({ view: 'tracking', orderId: activeOrder.id })}
                className="w-full text-left px-3 py-2.5 rounded-lg font-label text-label-lg text-[#38251F] bg-[#F7E1E3]"
              >
                {t.nav.trackOrder}
              </button>
            )}

            {isStaffAuthenticated && (
              <button
                type="button"
                onClick={() => handleNavClick({ view: 'manage', tab: 'dashboard' })}
                className="w-full text-left px-3 py-2.5 rounded-lg font-label text-label-lg text-[#38251F] border border-[#38251F]/25"
              >
                {t.nav.manage}
              </button>
            )}

            <div className="pt-2 mt-1 border-t border-light-outline-variant flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-light-outline-variant bg-light-surface-container-low p-0.5">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                    language === 'en' ? 'bg-[#38251F] text-[#FFF8F5]' : 'text-[#5E4E4A]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('sw')}
                  className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                    language === 'sw' ? 'bg-[#38251F] text-[#FFF8F5]' : 'text-[#5E4E4A]'
                  }`}
                >
                  Kiswahili
                </button>
              </div>

              {!firebaseUser && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openAuthModal('login', 'CUSTOMER');
                    }}
                    className="px-3 py-2 rounded-lg border border-light-outline-variant font-label text-label-md"
                  >
                    {t.nav.logIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openAuthModal('signup', 'CUSTOMER');
                    }}
                    className="px-3 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md"
                  >
                    {t.nav.signUp}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      {/* Shared Kisinia Footer */}
      <footer className="bg-[#171414] text-[#FFF8F5] border-t border-[#38251F] mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin py-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Brand Column */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-[#38251F] p-1.5 border border-[#E8B8BC]/25">
                <img
                  src={logoSrc}
                  alt={platformSettings.platformName || 'Kisinia Restaurant'}
                  className="h-12 w-auto object-contain rounded"
                />
              </div>
              <div>
                <h2 className="font-headline text-headline-sm text-[#FFF8F5]">
                  {platformSettings.platformName || 'Kisinia Restaurant'}
                </h2>
                <p className="font-body text-body-sm text-[#E8B8BC]">
                  {platformSettings.tagline || 'Charcoal Heritage & Coastal Hospitality'}
                </p>
              </div>
            </div>
            <p className="font-body text-body-sm text-[#EAD9D6] max-w-sm leading-relaxed">
              {kisiniaRestaurant.address}
              <br />
              {kisiniaRestaurant.openingHours}
              <br />
              {platformSettings.contactPhone} · WhatsApp:{' '}
              {platformSettings.whatsappNumber || '0685919313'} · {platformSettings.contactEmail}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {platformSettings.whatsappNumber && (
                <a
                  href={`https://wa.me/${(() => {
                    const d = platformSettings.whatsappNumber.replace(/[^0-9]/g, '');
                    return d.startsWith('0') && d.length === 10 ? `255${d.slice(1)}` : d;
                  })()}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38251F] text-[#E8B8BC] hover:bg-[#E8B8BC] hover:text-[#171414] transition-colors font-label text-label-sm"
                >
                  <span>WhatsApp</span>
                </a>
              )}
              {platformSettings.instagramUrl && (
                <a
                  href={platformSettings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38251F] text-[#E8B8BC] hover:bg-[#E8B8BC] hover:text-[#171414] transition-colors font-label text-label-sm"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>
              )}
              {platformSettings.facebookUrl && (
                <a
                  href={platformSettings.facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#38251F] text-[#FFF8F5] hover:text-[#E8B8BC] transition-colors font-label text-label-sm"
                >
                  Facebook
                </a>
              )}
              {platformSettings.tiktokUrl && (
                <a
                  href={platformSettings.tiktokUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#38251F] text-[#FFF8F5] hover:text-[#E8B8BC] transition-colors font-label text-label-sm"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-4 flex flex-col gap-3">
            <h3 className="font-label text-label-md text-[#E8B8BC]">{t.nav.menu}</h3>
            <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-2.5 font-body text-body-md text-[#EAD9D6]">
              <button type="button" onClick={() => handleNavClick({ view: 'home' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.home}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'menu' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.menu}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'offers' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.offers}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'gallery' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.gallery}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'about' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.about}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'contact' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.contact}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'reserve' })} className="text-left text-[#E8B8BC] font-medium hover:underline transition-colors">
                {t.footer.reserve}
              </button>
              <button type="button" onClick={() => handleNavClick({ view: 'account' })} className="text-left hover:text-[#E8B8BC] transition-colors">
                {t.footer.myAccount}
              </button>
            </nav>
          </div>

          {/* Language & Private Staff Entry */}
          <div className="md:col-span-3 flex flex-col gap-4 items-start md:items-end">
            <div className="inline-flex items-center rounded-lg border border-[#38251F] bg-[#241916] p-1">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1 rounded-md font-label text-label-sm transition-colors ${
                  language === 'en' ? 'bg-[#E8B8BC] text-[#171414]' : 'text-[#EAD9D6] hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('sw')}
                className={`px-3 py-1 rounded-md font-label text-label-sm transition-colors ${
                  language === 'sw' ? 'bg-[#E8B8BC] text-[#171414]' : 'text-[#EAD9D6] hover:text-white'
                }`}
              >
                Kiswahili
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleNavClick({ view: 'manage', tab: 'dashboard' })}
              className="font-label text-label-sm text-[#EAD9D6]/70 hover:text-[#E8B8BC] transition-colors"
            >
              {t.footer.staffPortal}
            </button>

            <p className="font-body text-body-sm text-[#EAD9D6]/60 md:text-right">
              {t.footer.tagline}
            </p>
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-lg bg-[#171414] border border-[#E8B8BC]/40 text-[#FFF8F5] shadow-xl font-label text-label-md flex items-center gap-2.5 max-w-md"
        >
          <span className="material-symbols-outlined text-[18px] text-[#E8B8BC] shrink-0" aria-hidden="true">
            {toast.tone === 'warning' || toast.tone === 'error'
              ? 'warning'
              : toast.tone === 'info'
              ? 'info'
              : 'check_circle'}
          </span>
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};
