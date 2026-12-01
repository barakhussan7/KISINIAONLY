import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Eye,
  EyeOff,
  Images,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Phone,
  RefreshCw,
  Settings,
  Tag,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { IMAGES, KISINIA_LOGO_URL, formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { StaffTab } from '../../types';
import { SafeImage } from '../../components/SafeImage';
import { ImageUploader } from '../../components/ImageUploader';
import { StaffOrdersTab } from './StaffOrdersTab';
import { StaffReservationsTab } from './StaffReservationsTab';
import { StaffMenuTab } from './StaffMenuTab';
import { StaffGalleryTab, StaffPromotionsTab } from './StaffContentTabs';

export const StaffPortalPage: React.FC<{ initialTab?: StaffTab }> = ({
  initialTab = 'dashboard',
}) => {
  const {
    t,
    isStaffAuthenticated,
    staffUsername,
    loginStaff,
    logoutStaff,
    changeStaffCredentials,
    navigate,
    kisiniaRestaurant,
    hasSeededRestaurant,
    toggleKisiniaOpen,
    orders,
    reservations,
    updateOrderStatus,
    products,
    platformSettings,
    savePlatformSettings,
    seedStarterKisinia,
    serverHealth,
    publicStateError,
    refreshPublicOverrides,
  } = useStore();

  const [activeTab, setActiveTab] = useState<StaffTab>(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Staff sign-in form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Staff credentials update form state
  const [currentCredPassword, setCurrentCredPassword] = useState('');
  const [newCredUsername, setNewCredUsername] = useState(staffUsername || 'admin');
  const [newCredPassword, setNewCredPassword] = useState('');
  const [confirmCredPassword, setConfirmCredPassword] = useState('');
  const [showCredPasswords, setShowCredPasswords] = useState(false);
  const [credBusy, setCredBusy] = useState(false);
  const [credMessage, setCredMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (staffUsername) {
      setNewCredUsername(staffUsername);
    }
  }, [staffUsername]);

  // Settings form state
  const [platformName, setPlatformName] = useState(platformSettings.platformName);
  const [tagline, setTagline] = useState(platformSettings.tagline || '');
  const [heroHeadline, setHeroHeadline] = useState(platformSettings.heroHeadline || '');
  const [heroSubheadline, setHeroSubheadline] = useState(platformSettings.heroSubheadline || '');
  const [aboutTitle, setAboutTitle] = useState(platformSettings.aboutTitle || '');
  const [aboutStory, setAboutStory] = useState(platformSettings.aboutStory || '');
  const [contactEmail, setContactEmail] = useState(platformSettings.contactEmail);
  const [contactPhone, setContactPhone] = useState(platformSettings.contactPhone);
  const [whatsappNumber, setWhatsappNumber] = useState(platformSettings.whatsappNumber || '');
  const [address, setAddress] = useState(platformSettings.address || kisiniaRestaurant.address);
  const [area, setArea] = useState(platformSettings.area || kisiniaRestaurant.area);
  const [openingHours, setOpeningHours] = useState(
    platformSettings.openingHours || kisiniaRestaurant.openingHours
  );
  const [deliveryFee, setDeliveryFee] = useState(
    String(platformSettings.deliveryFee ?? kisiniaRestaurant.deliveryFee)
  );
  const [minimumOrder, setMinimumOrder] = useState(
    String(platformSettings.minimumOrder ?? kisiniaRestaurant.minimumOrder)
  );
  const [prepTime, setPrepTime] = useState(
    platformSettings.prepTime || kisiniaRestaurant.prepTime
  );
  const [instagramUrl, setInstagramUrl] = useState(platformSettings.instagramUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(platformSettings.facebookUrl || '');
  const [tiktokUrl, setTiktokUrl] = useState(platformSettings.tiktokUrl || '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    if (settingsDirty) return;
    setPlatformName(platformSettings.platformName);
    setTagline(platformSettings.tagline || '');
    setHeroHeadline(platformSettings.heroHeadline || '');
    setHeroSubheadline(platformSettings.heroSubheadline || '');
    setAboutTitle(platformSettings.aboutTitle || '');
    setAboutStory(platformSettings.aboutStory || '');
    setContactEmail(platformSettings.contactEmail);
    setContactPhone(platformSettings.contactPhone);
    setWhatsappNumber(platformSettings.whatsappNumber || '');
    setAddress(platformSettings.address || kisiniaRestaurant.address);
    setArea(platformSettings.area || kisiniaRestaurant.area);
    setOpeningHours(platformSettings.openingHours || kisiniaRestaurant.openingHours);
    setDeliveryFee(String(platformSettings.deliveryFee ?? kisiniaRestaurant.deliveryFee));
    setMinimumOrder(String(platformSettings.minimumOrder ?? kisiniaRestaurant.minimumOrder));
    setPrepTime(platformSettings.prepTime || kisiniaRestaurant.prepTime);
    setInstagramUrl(platformSettings.instagramUrl || '');
    setFacebookUrl(platformSettings.facebookUrl || '');
    setTiktokUrl(platformSettings.tiktokUrl || '');
  }, [platformSettings, kisiniaRestaurant, settingsDirty]);

  const pendingOrders = orders.filter((o) =>
    ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.orderStatus)
  );
  const awaitingAccept = orders.filter((o) => o.orderStatus === 'PENDING').length;
  const pendingReservationsCount = reservations.filter((r) => r.status === 'PENDING').length;
  const completedCount = orders.filter((o) => o.orderStatus === 'COMPLETED').length;
  const validOrders = orders.filter(
    (o) => o.orderStatus !== 'REJECTED' && o.orderStatus !== 'CANCELLED'
  );
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.total, 0);

  const chartData = useMemo(() => {
    const days: Array<{ key: string; label: string; revenue: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      days.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: 0,
      });
    }
    for (const o of validOrders) {
      const dayKey = (o.createdAt || '').slice(0, 10);
      const bucket = days.find((d) => d.key === dayKey);
      if (bucket) bucket.revenue += o.total;
    }
    return days;
  }, [validOrders]);

  const handleStaffLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      await loginStaff(loginUsername.trim(), loginPassword);
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Invalid username or password');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!isStaffAuthenticated) {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-light-surface-container-lowest rounded-xl border border-light-outline-variant shadow-sm p-5 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="rounded-xl bg-[#38251F] p-2 border border-[#E8B8BC]/30">
              <img
                src={platformSettings.platformLogo || KISINIA_LOGO_URL}
                alt="Kisinia Restaurant"
                className="h-14 w-auto object-contain rounded"
              />
            </div>
            <div>
              <h1 className="font-headline text-headline-md text-[#171414]">
                {t.manage.portalTitle}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                {t.manage.portalSubtitle}
              </p>
            </div>
          </div>

          {loginError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleStaffLoginSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#171414]">Username</span>
              <input
                type="text"
                required
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Enter staff username"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#171414]">Password</span>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low pl-4 pr-11 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-light-on-surface-variant hover:text-[#171414]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              <span>{loginBusy ? 'Signing In...' : t.manage.signIn}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="w-full px-5 py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md text-[#171414] hover:bg-light-surface-container-low transition-colors"
          >
            {t.manage.backWebsite}
          </button>
        </div>
      </div>
    );
  }

  const navTabs: Array<{ id: StaffTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: t.manage.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'orders',
      label:
        pendingOrders.length > 0
          ? `${t.manage.orders} (${pendingOrders.length})`
          : t.manage.orders,
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'reservations',
      label:
        pendingReservationsCount > 0
          ? `${t.manage.reservations} (${pendingReservationsCount})`
          : t.manage.reservations,
      icon: <CalendarDays className="w-4 h-4" />,
    },
    { id: 'menu', label: t.manage.menu, icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'promotions', label: t.manage.promotions, icon: <Tag className="w-4 h-4" /> },
    { id: 'gallery', label: t.manage.gallery, icon: <Images className="w-4 h-4" /> },
    { id: 'settings', label: t.manage.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterKisinia({ overwriteExisting: false });
    } finally {
      setSeeding(false);
    }
  };

  const handleChangeCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredMessage(null);

    const trimmedUsername = newCredUsername.trim();
    if (trimmedUsername.length < 2) {
      setCredMessage({ type: 'error', text: 'Username must be at least 2 characters.' });
      return;
    }

    if (newCredPassword && newCredPassword.length < 4) {
      setCredMessage({ type: 'error', text: 'New password must be at least 4 characters.' });
      return;
    }

    if (newCredPassword !== confirmCredPassword) {
      setCredMessage({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    setCredBusy(true);
    try {
      await changeStaffCredentials({
        currentPassword: currentCredPassword,
        newUsername: trimmedUsername,
        newPassword: newCredPassword || undefined,
      });
      setCurrentCredPassword('');
      setNewCredPassword('');
      setConfirmCredPassword('');
      setCredMessage({
        type: 'success',
        text: 'Staff login credentials updated successfully.',
      });
    } catch (err) {
      setCredMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update credentials.',
      });
    } finally {
      setCredBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSavingSettings(true);
    try {
      await savePlatformSettings({
        platformName: platformName.trim() || 'Kisinia Restaurant',
        tagline: tagline.trim(),
        heroHeadline: heroHeadline.trim(),
        heroSubheadline: heroSubheadline.trim(),
        aboutTitle: aboutTitle.trim(),
        aboutStory: aboutStory.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        whatsappNumber: whatsappNumber.trim(),
        address: address.trim(),
        area: area.trim(),
        openingHours: openingHours.trim(),
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        minimumOrder: Math.max(0, Number(minimumOrder) || 0),
        prepTime: prepTime.trim(),
        instagramUrl: instagramUrl.trim(),
        facebookUrl: facebookUrl.trim(),
        tiktokUrl: tiktokUrl.trim(),
      });
      setSettingsDirty(false);
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'Failed to save restaurant settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-[#171414] flex flex-col lg:flex-row">
      {/* Mobile / Tablet Sticky Staff Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#171414] text-[#FFF8F5] border-b border-[#38251F] px-3 sm:px-5 h-16 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="rounded-lg bg-[#38251F] p-1 border border-[#E8B8BC]/30 shrink-0">
            <img
              src={platformSettings.platformLogo || KISINIA_LOGO_URL}
              alt="Kisinia Restaurant"
              className="h-8 w-auto object-contain rounded"
            />
          </div>
          <div className="min-w-0">
            <span className="font-headline text-title-md block truncate">Kisinia Staff</span>
            <span className="font-label text-label-sm text-[#E8B8BC] block truncate">
              {navTabs.find((x) => x.id === activeTab)?.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void toggleKisiniaOpen()}
            className={`px-2.5 py-1.5 rounded-lg font-label text-label-sm ${
              kisiniaRestaurant.isOpen ? 'bg-[#1E7E4E] text-white' : 'bg-light-error text-white'
            }`}
          >
            {kisiniaRestaurant.isOpen ? 'Open' : 'Closed'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close staff navigation menu' : 'Open staff navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="staff-mobile-drawer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-lg bg-[#38251F] text-[#FFF8F5] hover:bg-[#4B342D] transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Staff Slide-Down Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-40">
          <div
            className="absolute inset-0 bg-[#171414]/55 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            id="staff-mobile-drawer"
            aria-label="Staff navigation"
            className="relative bg-[#171414] text-[#FFF8F5] border-b border-[#38251F] px-4 py-4 flex flex-col gap-3 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain shadow-xl"
          >
            <div className="flex flex-col gap-1">
              {navTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg font-label text-label-md text-left transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#E8B8BC] text-[#171414]'
                      : 'text-[#EAD9D6] hover:bg-[#38251F]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-3 border-t border-[#38251F]">
              <button
                type="button"
                onClick={() => {
                  void toggleKisiniaOpen();
                  setMobileMenuOpen(false);
                }}
                className={`w-full py-2.5 px-3 rounded-lg font-label text-label-sm text-center ${
                  kisiniaRestaurant.isOpen
                    ? 'bg-[#1E7E4E] text-white'
                    : 'bg-light-error text-white'
                }`}
              >
                {kisiniaRestaurant.isOpen ? 'Status: Open Online' : 'Status: Closed Online'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate({ view: 'home' });
                }}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-lg border border-[#38251F] text-[#EAD9D6] hover:text-white font-label text-label-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.manage.backWebsite}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void logoutStaff();
                }}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-lg bg-[#38251F] text-[#E8B8BC] hover:bg-[#4B342D] hover:text-white font-label text-label-sm transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Desktop Staff Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-[#171414] text-[#FFF8F5] border-r border-[#38251F] p-5 flex-col justify-between gap-6 shrink-0">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#38251F] p-1 border border-[#E8B8BC]/30">
              <img
                src={platformSettings.platformLogo || KISINIA_LOGO_URL}
                alt="Kisinia Restaurant"
                className="h-9 w-auto object-contain rounded"
              />
            </div>
            <div>
              <span className="font-headline text-title-lg block">Kisinia Staff</span>
              <span className="font-label text-label-sm text-[#E8B8BC]">Private Workspace</span>
            </div>
          </div>

          <nav className="flex flex-col gap-1.5" aria-label="Desktop staff navigation">
            {navTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#E8B8BC] text-[#171414]'
                    : 'text-[#EAD9D6] hover:bg-[#38251F]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t border-[#38251F]">
          <button
            type="button"
            onClick={() => void toggleKisiniaOpen()}
            className={`w-full py-2 px-3 rounded-lg font-label text-label-sm text-center ${
              kisiniaRestaurant.isOpen
                ? 'bg-[#1E7E4E] text-white'
                : 'bg-light-error text-white'
            }`}
          >
            {kisiniaRestaurant.isOpen ? 'Status: Open Online' : 'Status: Closed Online'}
          </button>

          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg border border-[#38251F] text-[#EAD9D6] hover:text-white font-label text-label-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.manage.backWebsite}</span>
          </button>

          <button
            type="button"
            onClick={() => void logoutStaff()}
            className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-[#38251F] text-[#E8B8BC] hover:bg-[#4B342D] hover:text-white font-label text-label-sm transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-light-outline-variant pb-4">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-[#171414]">
              {navTabs.find((x) => x.id === activeTab)?.label}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Signed in as {staffUsername || 'admin'} · {kisiniaRestaurant.name}
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md hover:bg-light-surface-container disabled:opacity-50"
          >
            {seeding
              ? 'Syncing...'
              : hasSeededRestaurant
              ? 'Add Missing Starter Items'
              : 'Seed Starter Kisinia Data'}
          </button>
        </header>

        {(publicStateError ||
          serverHealth?.database?.supabasePostgres?.supabaseTablesReady === false ||
          serverHealth?.auth?.staffSessionSecretConfigured === false) && (
          <div
            role="alert"
            className="rounded-xl border border-light-error/40 bg-light-error-container text-light-on-error-container p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="font-body text-body-sm">
                {publicStateError ? (
                  <p>{publicStateError}</p>
                ) : serverHealth?.database?.supabasePostgres?.supabaseTablesReady === false ? (
                  <p>
                    Database connection issue: Supabase tables are not ready or missing credentials (
                    {serverHealth.database.supabasePostgres.persistenceMode}). Configure{' '}
                    <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> so changes persist across sessions.
                  </p>
                ) : (
                  <p>
                    <code>STAFF_SESSION_SECRET</code> is not configured on this server. Set it in production environment variables so staff sessions persist across server restarts.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void refreshPublicOverrides()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-light-outline-variant text-[#171414] font-label text-label-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="flex flex-col gap-6">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#5E4E4A]">Total Orders</span>
                <span className="font-headline text-headline-lg tabular-nums">{orders.length}</span>
              </article>
              <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#5E4E4A]">Active Queue</span>
                <span className="font-headline text-headline-lg text-light-warning tabular-nums">
                  {pendingOrders.length}
                </span>
                <span className="font-body text-body-sm text-[#5E4E4A] tabular-nums">
                  {awaitingAccept} pending acceptance
                </span>
              </article>
              <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#5E4E4A]">Completed Orders</span>
                <span className="font-headline text-headline-lg text-[#1E7E4E] tabular-nums">
                  {completedCount}
                </span>
              </article>
              <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#5E4E4A]">Total Revenue</span>
                <span className="font-mono text-headline-sm text-[#38251F] font-bold tabular-nums">
                  {formatTZS(totalRevenue)}
                </span>
              </article>
            </section>

            {pendingReservationsCount > 0 && (
              <section className="rounded-xl border-2 border-[#E8B8BC] bg-[#FDF2EE] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CalendarDays className="w-6 h-6 text-[#38251F] shrink-0" />
                  <div>
                    <h2 className="font-title text-title-md text-[#171414]">
                      {pendingReservationsCount}{' '}
                      {pendingReservationsCount === 1
                        ? 'Table Reservation Pending Review'
                        : 'Table Reservations Pending Review'}
                    </h2>
                    <p className="font-body text-body-sm text-[#5E4E4A]">
                      Review incoming guest requests, confirm tables, and inspect any pre-ordered meals.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('reservations')}
                  className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
                >
                  Open Reservations
                </button>
              </section>
            )}

            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 min-w-0 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
                <h2 className="font-headline text-headline-sm">7-Day Order Revenue (TZS)</h2>
                <div className="h-56 sm:h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAD9D6" />
                      <XAxis dataKey="label" tick={{ fill: '#5E4E4A', fontSize: 12 }} />
                      <YAxis tick={{ fill: '#5E4E4A', fontSize: 12 }} />
                      <Tooltip formatter={(val: unknown) => [formatTZS(Number(val || 0)), 'Revenue']} />
                      <Bar dataKey="revenue" fill="#38251F" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 min-w-0 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
                <h2 className="font-headline text-headline-sm">Popular Dishes</h2>
                <div className="flex flex-col gap-3">
                  {products
                    .slice()
                    .sort((a, b) => b.weeklyOrders - a.weeklyOrders)
                    .slice(0, 4)
                    .map((dish) => (
                      <div key={dish.id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <SafeImage
                            src={dish.image}
                            alt={dish.name}
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-title text-title-sm block truncate">
                              {dish.name}
                            </span>
                            <span className="font-body text-body-sm text-[#5E4E4A]">
                              {dish.available ? 'Available' : 'Sold Out'}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-label-md text-[#38251F] tabular-nums shrink-0">
                          {formatTZS(dish.price)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </section>

            {/* Latest Customer Orders Preview */}
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-sm text-[#171414]">
                    Recent Customer Orders
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Live incoming and recent orders with customer contact details and items.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
                >
                  Open Full Orders Queue
                </button>
              </div>

              {orders.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant py-3">
                  No orders have been placed yet. New customer orders will appear here with customer phone numbers and item details.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {orders.slice(0, 5).map((order) => (
                    <article
                      key={order.id}
                      className="rounded-lg border border-light-outline-variant bg-[#FFF8F5] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-mono-md font-semibold text-[#38251F]">
                            {order.orderNumber}
                          </span>
                          <span className="font-label text-label-sm px-2 py-0.5 rounded bg-white border border-light-outline-variant text-[#171414]">
                            {order.orderStatus}
                          </span>
                          <span className="font-label text-label-sm text-[#5E4E4A] break-words">
                            {order.paymentMethod.replace(/_/g, ' ')} ({order.paymentStatus.replace(/_/g, ' ')})
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-[#171414]">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <User className="w-3.5 h-3.5 text-[#38251F] shrink-0" />
                            <span className="break-words">{order.customerDetails?.fullName || 'Customer'}</span>
                          </span>
                          {order.customerDetails?.phone && (
                            <a
                              href={`tel:${order.customerDetails.phone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#38251F] hover:underline tabular-nums break-all"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              {order.customerDetails.phone}
                            </a>
                          )}
                          <span className="inline-flex items-start gap-1.5 text-light-on-surface-variant break-words min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#38251F] shrink-0 mt-0.5" />
                            <span className="break-words">{order.deliveryAddress}</span>
                          </span>
                        </div>

                        <p className="font-body text-body-sm text-light-on-surface-variant break-words">
                          {order.items
                            .map(
                              (item) =>
                                `${item.quantity}x ${item.name}${
                                  item.addons?.length ? ` (+ ${item.addons.join(', ')})` : ''
                                }`
                            )
                            .join(', ')}
                          {order.notes ? ` · Note: ${order.notes}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <span className="font-mono text-title-md font-semibold text-[#38251F] tabular-nums">
                          {formatTZS(order.total)}
                        </span>
                        {order.orderStatus === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => void updateOrderStatus(order.id, 'ACCEPTED')}
                            className="px-3.5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm hover:bg-[#171414]"
                          >
                            Accept Order
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="px-3.5 py-2 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm text-[#171414] hover:bg-light-surface-container-low"
                        >
                          Details
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'orders' && <StaffOrdersTab />}
        {activeTab === 'reservations' && <StaffReservationsTab />}
        {activeTab === 'menu' && <StaffMenuTab />}
        {activeTab === 'promotions' && <StaffPromotionsTab />}
        {activeTab === 'gallery' && <StaffGalleryTab />}

        {activeTab === 'settings' && (
          <div className="flex flex-col gap-6">
            {/* Staff Portal Login Credentials Card */}
            <form
              onSubmit={handleChangeCredentials}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5 text-[#38251F]" />
                  <div>
                    <h2 className="font-headline text-headline-sm text-[#171414]">
                      Staff Portal Login Credentials
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Change the username or password used to access Kisinia Staff Portal.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCredPasswords((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:text-[#171414]"
                >
                  {showCredPasswords ? (
                    <>
                      <EyeOff className="w-4 h-4" />
                      <span>Hide passwords</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      <span>Show passwords</span>
                    </>
                  )}
                </button>
              </div>

              {credMessage && (
                <div
                  role={credMessage.type === 'error' ? 'alert' : 'status'}
                  className={`p-3 rounded-lg font-body text-body-sm ${
                    credMessage.type === 'error'
                      ? 'bg-light-error-container text-light-on-error-container'
                      : 'bg-[#E6F4EC] text-[#175B38] border border-[#1E7E4E]/25'
                  }`}
                >
                  {credMessage.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Current Password</span>
                  <input
                    type={showCredPasswords ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentCredPassword}
                    onChange={(e) => setCurrentCredPassword(e.target.value)}
                    placeholder="Enter current staff password"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">New Username</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={50}
                    autoComplete="username"
                    value={newCredUsername}
                    onChange={(e) => setNewCredUsername(e.target.value)}
                    placeholder="Staff username"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">
                    New Password (leave blank to keep current)
                  </span>
                  <input
                    type={showCredPasswords ? 'text' : 'password'}
                    minLength={4}
                    maxLength={128}
                    autoComplete="new-password"
                    value={newCredPassword}
                    onChange={(e) => setNewCredPassword(e.target.value)}
                    placeholder="At least 4 characters"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Confirm New Password</span>
                  <input
                    type={showCredPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmCredPassword}
                    onChange={(e) => setConfirmCredPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={credBusy}
                  className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
                >
                  {credBusy ? 'Updating Credentials...' : 'Update Staff Login'}
                </button>
              </div>
            </form>

            <form
              onSubmit={handleSaveSettings}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-headline text-headline-sm text-[#171414]">
                  Kisinia Restaurant Profile & Website Settings
                </h2>
                {settingsDirty && (
                  <button
                    type="button"
                    onClick={() => setSettingsDirty(false)}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
                  >
                    Reset Unsaved Edits
                  </button>
                )}
              </div>

              {settingsError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm"
                >
                  {settingsError}
                </div>
              )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <ImageUploader
                label="Official Restaurant Logo"
                bucket="restaurant-logos"
                restaurantId={kisiniaRestaurant.id}
                currentUrl={platformSettings.platformLogo || KISINIA_LOGO_URL}
                currentPath={platformSettings.platformLogoPath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    platformLogo: res.url,
                    platformLogoPath: res.path,
                  });
                }}
              />
              <ImageUploader
                label="Homepage Hero Banner"
                bucket="platform-assets"
                currentUrl={platformSettings.heroBannerImage || IMAGES.heroFeast}
                currentPath={platformSettings.heroBannerPath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    heroBannerImage: res.url,
                    heroBannerPath: res.path,
                  });
                }}
              />
              <ImageUploader
                label="About Us Showcase Photo"
                bucket="platform-assets"
                currentUrl={platformSettings.aboutImage || IMAGES.diningInterior}
                currentPath={platformSettings.aboutImagePath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    aboutImage: res.url,
                    aboutImagePath: res.path,
                  });
                }}
              />
              <ImageUploader
                label="About Us Garden Terrace Photo"
                bucket="platform-assets"
                currentUrl={platformSettings.aboutSecondaryImage || IMAGES.terraceEvening}
                currentPath={platformSettings.aboutSecondaryImagePath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    aboutSecondaryImage: res.url,
                    aboutSecondaryImagePath: res.path,
                  });
                }}
                onDeleted={
                  platformSettings.aboutSecondaryImagePath ||
                  (platformSettings.aboutSecondaryImage &&
                    platformSettings.aboutSecondaryImage !== IMAGES.terraceEvening)
                    ? async () => {
                        await savePlatformSettings({
                          aboutSecondaryImage: IMAGES.terraceEvening,
                          aboutSecondaryImagePath: '',
                        });
                      }
                    : undefined
                }
              />
              <ImageUploader
                label="About Us Sharing Platter Photo"
                bucket="platform-assets"
                currentUrl={platformSettings.aboutTertiaryImage || IMAGES.specialPlatter}
                currentPath={platformSettings.aboutTertiaryImagePath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    aboutTertiaryImage: res.url,
                    aboutTertiaryImagePath: res.path,
                  });
                }}
                onDeleted={
                  platformSettings.aboutTertiaryImagePath ||
                  (platformSettings.aboutTertiaryImage &&
                    platformSettings.aboutTertiaryImage !== IMAGES.specialPlatter)
                    ? async () => {
                        await savePlatformSettings({
                          aboutTertiaryImage: IMAGES.specialPlatter,
                          aboutTertiaryImagePath: '',
                        });
                      }
                    : undefined
                }
              />
              <ImageUploader
                label="Contact Us Showcase Photo"
                bucket="platform-assets"
                currentUrl={platformSettings.contactImage || IMAGES.terraceEvening}
                currentPath={platformSettings.contactImagePath}
                onUploaded={async (res) => {
                  await savePlatformSettings({
                    contactImage: res.url,
                    contactImagePath: res.path,
                  });
                }}
                onDeleted={
                  platformSettings.contactImagePath ||
                  (platformSettings.contactImage &&
                    platformSettings.contactImage !== IMAGES.terraceEvening)
                    ? async () => {
                        await savePlatformSettings({
                          contactImage: IMAGES.terraceEvening,
                          contactImagePath: '',
                        });
                      }
                    : undefined
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Restaurant Name</span>
                <input
                  type="text"
                  required
                  value={platformName}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setPlatformName(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Tagline</span>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setTagline(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Hero Headline</span>
              <input
                type="text"
                value={heroHeadline}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setHeroHeadline(e.target.value);
                }}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Hero Subheadline</span>
              <textarea
                rows={2}
                value={heroSubheadline}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setHeroSubheadline(e.target.value);
                }}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">About Us Heading</span>
              <input
                type="text"
                value={aboutTitle}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setAboutTitle(e.target.value);
                }}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">About Us Story</span>
              <textarea
                rows={4}
                value={aboutStory}
                onChange={(e) => {
                  setSettingsDirty(true);
                  setAboutStory(e.target.value);
                }}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Contact Email</span>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setContactEmail(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Phone Number</span>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setContactPhone(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">WhatsApp Number</span>
                <input
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setWhatsappNumber(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm">Street Address</span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setAddress(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Opening Hours</span>
                <input
                  type="text"
                  value={openingHours}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setOpeningHours(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Area / Neighborhood</span>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setArea(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Delivery Fee (TZS)</span>
                <input
                  type="number"
                  min={0}
                  value={deliveryFee}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setDeliveryFee(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Minimum Order (TZS)</span>
                <input
                  type="number"
                  min={0}
                  value={minimumOrder}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setMinimumOrder(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Prep Time Label</span>
                <input
                  type="text"
                  value={prepTime}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setPrepTime(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Instagram URL</span>
                <input
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setInstagramUrl(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Facebook URL</span>
                <input
                  type="url"
                  value={facebookUrl}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setFacebookUrl(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">TikTok URL</span>
                <input
                  type="url"
                  value={tiktokUrl}
                  onChange={(e) => {
                    setSettingsDirty(true);
                    setTiktokUrl(e.target.value);
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
              >
                {savingSettings ? 'Saving Settings...' : 'Save Restaurant Settings'}
              </button>
            </div>
          </form>
          </div>
        )}
      </div>
    </div>
  );
};
