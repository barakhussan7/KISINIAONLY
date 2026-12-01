import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  formatFirebaseAuthError,
  isEmbeddedIframe,
  shouldFallbackToRedirectOnPopupBlocked,
} from '../lib/firebaseAuthHelpers';
import {
  ApiHttpError,
  cancelOrderViaServer,
  cancelReservationViaServer,
  checkServerRoleStatus,
  createReservationViaServer,
  fetchCustomerServerOrders,
  fetchCustomerServerReservations,
  fetchPublicKisiniaOverrides,
  fetchServerHealth,
  fetchStaffOrders,
  fetchStaffReservations,
  fetchStaffSession,
  placeOrderViaServer,
  staffLogin,
  staffLogout,
  staffMutate,
  staffUpdateCredentials,
  submitReviewViaServer,
  updateStaffReservation,
  verifyPaymentViaServer,
  type PublicKisiniaOverrides,
} from '../lib/api';
import { deleteStoredImage } from '../lib/supabaseStorage';
import {
  isImagePathReferenced,
  mergeCartItems,
  mergeVersionedRecords,
  readGuestCart,
  writeGuestCart,
} from '../utils/storeHelpers';
import {
  IMAGES,
  KISINIA_LOGO_URL,
  KISINIA_RESTAURANT_ID,
  getKisiniaStarterBundle,
  isPromotionCurrentlyActive,
  seedKisiniaToFirestore,
} from '../data/seedData';
import { TRANSLATIONS, type TranslationBundle } from '../i18n/translations';
import {
  AppLanguage,
  AppRoute,
  CartItem,
  DishAddon,
  GalleryPhoto,
  GlobalCategory,
  InstagramPostItem,
  Order,
  OrderStatus,
  PaymentMethodCode,
  PaymentRecord,
  PlatformSettings,
  Product,
  Promotion,
  Reservation,
  ReservationStatus,
  Restaurant,
  Review,
  SavedAddress,
  ServerHealthStatus,
  UserProfile,
} from '../types';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

function isoFromTimestamp(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

interface StoreContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationBundle;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  staffToken: string | null;
  staffUsername: string | null;
  isStaffAuthenticated: boolean;
  loginStaff: (username: string, password: string) => Promise<void>;
  logoutStaff: () => Promise<void>;
  changeStaffCredentials: (params: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }) => Promise<void>;
  serverHealth: ServerHealthStatus | null;
  publicStateLoaded: boolean;
  publicStateError: string | null;
  ordersError: string | null;
  refreshPublicOverrides: () => Promise<void>;
  refreshCustomerServerOrders: () => Promise<void>;
  refreshStaffOrdersFromServer: (tokenOverride?: string | null) => Promise<void>;
  getIdToken: () => Promise<string | null>;

  // Auth modals & actions
  authModalMode: 'login' | 'signup' | 'reset' | null;
  authModalRoleHint: 'CUSTOMER' | 'ADMIN';
  openAuthModal: (mode: 'login' | 'signup' | 'reset' | null, roleHint?: 'CUSTOMER' | 'ADMIN') => void;
  signUpWithEmail: (params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: 'CUSTOMER' | 'ADMIN';
  }) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (intendedRole?: 'CUSTOMER' | 'ADMIN') => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  verificationCooldownSec: number;
  refreshAuthSession: () => Promise<void>;
  logout: () => Promise<void>;

  // Kisinia Live Data
  kisiniaRestaurant: Restaurant;
  hasSeededRestaurant: boolean;
  products: Product[];
  categories: GlobalCategory[];
  promotions: Promotion[];
  activePromotions: Promotion[];
  galleryPhotos: GalleryPhoto[];
  instagramPosts: InstagramPostItem[];
  reviews: Review[];
  orders: Order[];
  reservations: Reservation[];
  payments: PaymentRecord[];
  platformSettings: PlatformSettings;

  // Cart
  cart: CartItem[];
  cartCount: number;
  addToCart: (
    product: Product,
    selectedAddons?: DishAddon[],
    specialInstructions?: string,
    quantity?: number
  ) => void;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  removeCartItem: (cartItemId: string) => void;
  clearCart: () => void;
  reorderPastOrder: (order: Order) => void;

  // Checkout, Orders, Payments, Reviews
  placeOrder: (details: {
    fullName: string;
    phone: string;
    deliveryAddress: string;
    locationInstructions: string;
    notes: string;
    paymentMethod: PaymentMethodCode;
    fulfillmentType: 'DELIVERY' | 'PICKUP';
  }) => Promise<{ orderId: string; paymentId: string; mode: 'LIVE' | 'SANDBOX'; instructions: string } | null>;
  verifyPayment: (params: {
    paymentId: string;
    orderId: string;
    transactionReference: string;
    outcome: 'VERIFIED' | 'FAILED';
  }) => Promise<void>;
  updateOrderStatus: (
    orderId: string,
    nextStatus: OrderStatus,
    rejectionReason?: string
  ) => Promise<void>;
  markCodCollected: (orderId: string) => Promise<void>;
  submitReview: (params: {
    orderId: string;
    restaurantId: string;
    rating: number;
    comment: string;
  }) => Promise<void>;

  // Table Reservations & Advance Food Ordering
  createReservation: (payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    reservationDate: string;
    arrivalTime: string;
    partySize: number;
    preOrderItems: Array<{ productId: string; quantity: number }>;
    customerNotes?: string;
    localDate?: string;
    localTime?: string;
  }) => Promise<Reservation>;
  cancelCustomerReservation: (
    reservationId: string,
    payload: { reason?: string; referenceNumber?: string; contact?: string }
  ) => Promise<Reservation>;
  updateStaffReservationDetails: (
    reservationId: string,
    patch: {
      status?: ReservationStatus;
      rejectionReason?: string;
      staffNotes?: string;
      customerNotes?: string;
      reservationDate?: string;
      arrivalTime?: string;
      partySize?: number;
    }
  ) => Promise<Reservation | null>;

  // Customer Account
  updateCustomerProfile: (patch: {
    fullName?: string;
    phone?: string;
    profileImage?: string;
    profileImagePath?: string;
  }) => Promise<void>;
  addSavedAddress: (label: string, address: string) => Promise<void>;
  setDefaultAddress: (addressId: string) => Promise<void>;

  // Private Kisinia Staff Management
  toggleKisiniaOpen: () => Promise<void>;
  saveGlobalCategory: (cat: GlobalCategory) => Promise<void>;
  deleteGlobalCategory: (categoryId: string) => Promise<void>;
  saveProduct: (
    product: Omit<Product, 'id' | 'ownerId' | 'weeklyOrders' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteProduct: (product: Product) => Promise<void>;
  toggleProductAvailability: (product: Product) => Promise<void>;
  savePromotion: (promo: Promotion) => Promise<void>;
  deletePromotion: (promo: Promotion) => Promise<void>;
  saveGalleryPhoto: (photo: GalleryPhoto) => Promise<void>;
  deleteGalleryPhoto: (photo: GalleryPhoto) => Promise<void>;
  saveInstagramPost: (post: Omit<InstagramPostItem, 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteInstagramPost: (postId: string) => Promise<void>;
  savePlatformSettings: (patch: Partial<PlatformSettings>) => Promise<void>;
  seedStarterKisinia: (options?: { overwriteExisting?: boolean }) => Promise<void>;

  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
}

const ADMIN_EMAILS = new Set(['barakhussan7@gmail.com', 'nathy202444@gmail.com']);

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Kisinia Restaurant',
  currency: 'TZS',
  defaultCommission: 0,
  contactEmail: 'reservations@kisinia.co.tz',
  contactPhone: '+255 714 555 019',
  platformLogo: KISINIA_LOGO_URL,
  heroBannerImage: IMAGES.heroFeast,
  tagline: 'Charcoal Heritage, Coastal Soul & Elevated Dining',
  heroHeadline: 'Where charcoal fire meets coastal hospitality.',
  heroSubheadline:
    'Savor shared Kisinia platters, Indian Ocean red snapper, saffron biryani, and flame-grilled cuts crafted fresh daily in Masaki — dine with us or order straight to your table.',
  aboutTitle: 'Rooted in Tanzanian warmth, served on every platter.',
  aboutStory:
    'Born from the Swahili tradition of gathering around a generous Kisinia platter, Kisinia Restaurant brings together coastal spice blends, open-flame charcoal grilling, and contemporary East African hospitality. Inside our timber-slatted dining room and lantern-lit courtyard in Masaki, every meal is prepared fresh to order.',
  aboutImage: IMAGES.diningInterior,
  aboutSecondaryImage: IMAGES.terraceEvening,
  aboutTertiaryImage: IMAGES.specialPlatter,
  contactImage: IMAGES.terraceEvening,
  address: 'Plot 42, Haile Selassie Road, Masaki, Dar es Salaam',
  area: 'Dar es Salaam, Masaki',
  openingHours: 'Mon – Sun • 10:00 AM – 11:00 PM',
  deliveryFee: 3500,
  minimumOrder: 10000,
  prepTime: '25–35 min',
  prepMinutes: 25,
  isOpen: true,
  instagramUrl: 'https://www.instagram.com/kisiniarestaurant',
  facebookUrl: 'https://www.facebook.com/kisiniarestaurant',
  tiktokUrl: 'https://www.tiktok.com/@kisiniarestaurant',
  whatsappNumber: '0685919313',
  reservationEnabled: true,
  reservationOpenTime: '10:00',
  reservationCloseTime: '22:00',
  reservationSlotIntervalMinutes: 30,
  reservationMaxPartySize: 20,
  reservationSlotCapacity: 0,
  blockedReservationDates: [],
  blockedReservationSlots: [],
};

const DEFAULT_RESTAURANT: Restaurant = {
  id: KISINIA_RESTAURANT_ID,
  ownerId: 'kisinia-staff',
  name: 'Kisinia Restaurant',
  slug: 'kisinia-restaurant',
  initials: 'KR',
  description:
    'Signature Kisinia platters, charcoal-grilled Indian Ocean seafood, saffron biryani, and modern East African hospitality.',
  logo: KISINIA_LOGO_URL,
  logoColor: '#38251F',
  coverImage: IMAGES.heroFeast,
  cuisine: 'Swahili, Coastal Seafood & Charcoal Grill',
  area: 'Masaki',
  address: 'Plot 42, Haile Selassie Road, Masaki, Dar es Salaam',
  phone: '+255 714 555 019',
  email: 'reservations@kisinia.co.tz',
  openingHours: 'Mon – Sun • 10:00 AM – 11:00 PM',
  deliveryFee: 3500,
  minimumOrder: 10000,
  prepTime: '25–35 min',
  prepMinutes: 25,
  priceTier: '$$',
  menuLayout: 'grid',
  isOpen: true,
  isFeatured: true,
  approvalStatus: 'APPROVED',
  commissionRate: 0,
  rating: 4.9,
  ratingCount: 418,
};

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => {
    try {
      if (
        typeof window !== 'undefined' &&
        (window.location.hash === '#manage' || window.location.pathname === '/manage')
      ) {
        return { view: 'manage' };
      }
    } catch {
      // ignore location read restrictions
    }
    return { view: 'home' };
  });
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      return window.localStorage.getItem('kisinia_lang') === 'sw' ? 'sw' : 'en';
    } catch {
      return 'en';
    }
  });
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [staffUsername, setStaffUsername] = useState<string | null>(null);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [fsProducts, setFsProducts] = useState<Product[]>([]);
  const [fsCategories, setFsCategories] = useState<GlobalCategory[]>([]);
  const [fsPromotions, setFsPromotions] = useState<Promotion[]>([]);
  const [fsGalleryPhotos, setFsGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [fsInstagramPosts, setFsInstagramPosts] = useState<InstagramPostItem[]>([]);
  const [fsReviews, setFsReviews] = useState<Review[]>([]);
  const [fsOrders, setFsOrders] = useState<Order[]>([]);
  const [fsReservations, setFsReservations] = useState<Reservation[]>([]);
  const [fsPayments, setFsPayments] = useState<PaymentRecord[]>([]);
  const [fsPlatformSettings, setFsPlatformSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  const [publicOverrides, setPublicOverrides] = useState<PublicKisiniaOverrides | null>(null);
  const [publicStateLoaded, setPublicStateLoaded] = useState(false);
  const [publicStateError, setPublicStateError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [serverStaffOrders, setServerStaffOrders] = useState<Order[]>([]);
  const [serverStaffReservations, setServerStaffReservations] = useState<Reservation[]>([]);
  const [serverStaffPayments, setServerStaffPayments] = useState<PaymentRecord[]>([]);
  const [serverCustomerOrders, setServerCustomerOrders] = useState<Order[]>([]);
  const [serverCustomerReservations, setServerCustomerReservations] = useState<Reservation[]>([]);
  const [serverCustomerPayments, setServerCustomerPayments] = useState<PaymentRecord[]>([]);

  const isStaffAuthenticated = Boolean(staffToken);
  const isAdmin = isStaffAuthenticated || isFirebaseAdmin;

  const [cart, setCart] = useState<CartItem[]>(() => readGuestCart());
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'reset' | null>(null);
  const [authModalRoleHint, setAuthModalRoleHint] = useState<'CUSTOMER' | 'ADMIN'>('CUSTOMER');
  const [verificationCooldownSec, setVerificationCooldownSec] = useState(0);
  const [, setAuthRefreshTick] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const pendingSignupProfileRef = useRef<{
    email: string;
    fullName: string;
    phone: string;
  } | null>(null);

  useEffect(() => {
    if (verificationCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setVerificationCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verificationCooldownSec]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3800);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    try {
      if (nextRoute.view === 'manage') {
        window.history.replaceState(null, '', '#manage');
      } else if (window.location.hash === '#manage') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore history restrictions
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback(
    (nextLang: AppLanguage) => {
      setLanguageState(nextLang);
      try {
        window.localStorage.setItem('kisinia_lang', nextLang);
      } catch {
        // ignore storage restrictions
      }
      showToast(
        nextLang === 'sw' ? 'Lugha imebadilishwa kuwa Kiswahili' : 'Language switched to English',
        'info'
      );
    },
    [showToast]
  );

  const t = TRANSLATIONS[language];

  const openAuthModal = useCallback(
    (mode: 'login' | 'signup' | 'reset' | null, roleHint: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') => {
      setAuthModalRoleHint(roleHint);
      setAuthModalMode(mode);
    },
    []
  );

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const handleStaffUnauthorized = useCallback(() => {
    setStaffToken(null);
    setStaffUsername(null);
    setServerStaffOrders([]);
    setServerStaffReservations([]);
    setServerStaffPayments([]);
    showToast('Your staff session expired. Please sign in again.', 'warning');
  }, [showToast]);

  const refreshPublicOverrides = useCallback(async () => {
    try {
      const data = await fetchPublicKisiniaOverrides();
      setPublicOverrides(data);
      setPublicStateError(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not load Kisinia store state from server';
      setPublicStateError(msg);
      console.warn('Could not load Kisinia public state overrides:', err);
    } finally {
      setPublicStateLoaded(true);
    }
  }, []);

  const refreshStaffOrdersFromServer = useCallback(
    async (tokenOverride?: string | null) => {
      const activeToken = tokenOverride ?? staffToken;
      if (!activeToken) return;
      try {
        const [ordersData, resData] = await Promise.all([
          fetchStaffOrders(activeToken),
          fetchStaffReservations(activeToken).catch(() => null),
        ]);
        setServerStaffOrders(ordersData.orders as unknown as Order[]);
        setServerStaffPayments(ordersData.payments as unknown as PaymentRecord[]);
        if (resData) {
          setServerStaffReservations(resData.reservations);
        }
        setOrdersError(null);
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 401) {
          handleStaffUnauthorized();
          return;
        }
        setOrdersError(err instanceof Error ? err.message : 'Failed to load staff orders');
      }
    },
    [staffToken, handleStaffUnauthorized]
  );

  const refreshCustomerServerOrders = useCallback(async () => {
    if (!auth.currentUser) {
      setServerCustomerOrders([]);
      setServerCustomerReservations([]);
      setServerCustomerPayments([]);
      return;
    }
    try {
      const token = await auth.currentUser.getIdToken();
      const [ordersData, resData] = await Promise.all([
        fetchCustomerServerOrders(token),
        fetchCustomerServerReservations(token).catch(() => null),
      ]);
      setServerCustomerOrders(ordersData.orders as unknown as Order[]);
      setServerCustomerPayments(ordersData.payments as unknown as PaymentRecord[]);
      if (resData) {
        setServerCustomerReservations(resData.reservations);
      }
      setOrdersError(null);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Failed to load your order history');
    }
  }, []);

  // 1. Boot Connection, Public Server State, Staff Cookie Session & Health Check
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    fetchServerHealth()
      .then((h) => setServerHealth(h))
      .catch(() => {});
    void refreshPublicOverrides();
  }, [refreshPublicOverrides]);

  useEffect(() => {
    let cancelled = false;
    fetchStaffSession()
      .then(async (session) => {
        if (cancelled || !session.authenticated || !session.username || !session.token) return;
        setStaffToken(session.token);
        setStaffUsername(session.username);
        try {
          const [ordersData, resData] = await Promise.all([
            fetchStaffOrders(session.token),
            fetchStaffReservations(session.token).catch(() => null),
          ]);
          if (cancelled) return;
          setServerStaffOrders(ordersData.orders as unknown as Order[]);
          setServerStaffPayments(ordersData.payments as unknown as PaymentRecord[]);
          if (resData) {
            setServerStaffReservations(resData.reservations);
          }
        } catch {
          // Ignore transient staff prefetch errors
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Firebase Auth State Listener & Redirect Sign-In Result (Customer Accounts)
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then(async (result) => {
        if (!active || !result?.user) return;
        await upsertUserProfile(
          result.user,
          result.user.displayName || 'Kisinia Guest',
          result.user.phoneNumber || ''
        ).catch(() => {});
        setAuthModalMode(null);
        showToast(`Signed in as ${result.user.displayName || result.user.email}`);
      })
      .catch((err) => {
        if (!active) return;
        const host = typeof window !== 'undefined' ? window.location.hostname : undefined;
        showToast(formatFirebaseAuthError(err, host), 'error');
      });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setIsFirebaseAdmin(false);
        setServerCustomerOrders([]);
        setServerCustomerReservations([]);
        setServerCustomerPayments([]);
        setAuthReady(true);
        return;
      }

      try {
        const token = await user.getIdToken();
        const roleInfo = await checkServerRoleStatus(token).catch(() => ({
          isAdmin:
            user.emailVerified &&
            Boolean(user.email && ADMIN_EMAILS.has(user.email.toLowerCase())),
        }));
        setIsFirebaseAdmin(Boolean(roleInfo.isAdmin));

        const pending = pendingSignupProfileRef.current;
        const pendingMatch =
          pending && pending.email.toLowerCase() === (user.email || '').toLowerCase()
            ? pending
            : null;

        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const initialName =
            pendingMatch?.fullName.trim().slice(0, 120) ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'Kisinia Guest';
          const initialPhone =
            pendingMatch?.phone.trim().slice(0, 32) || user.phoneNumber || '';
          await setDoc(userRef, {
            id: user.uid,
            fullName: initialName,
            email: user.email || '',
            phone: initialPhone,
            role: 'CUSTOMER',
            profileImage: user.photoURL || '',
            status: 'active',
            selectedArea: 'Dar es Salaam, Masaki',
            savedAddresses: [],
            favouriteRestaurantIds: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        void refreshCustomerServerOrders();
      } catch (err) {
        console.warn('Auth profile bootstrap warning:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [refreshCustomerServerOrders, showToast]);

  // 3. Public Firestore Real-Time Listeners
  useEffect(() => {
    const unsubs: Array<() => void> = [];

    // Canonical Restaurant operational doc(s)
    const restQuery = query(
      collection(db, 'restaurants'),
      where('approvalStatus', '==', 'APPROVED')
    );
    unsubs.push(
      onSnapshot(
        restQuery,
        (snap) => {
          setRestaurants(
            snap.docs.map((d) => {
              const data = d.data() as Restaurant;
              return {
                ...data,
                id: d.id,
                createdAt: isoFromTimestamp(data.createdAt),
                updatedAt: isoFromTimestamp(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'restaurants')
      )
    );

    // Categories
    const catQuery = isFirebaseAdmin
      ? query(collection(db, 'categories'))
      : query(collection(db, 'categories'), where('active', '==', true));
    unsubs.push(
      onSnapshot(
        catQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ ...(d.data() as GlobalCategory), id: d.id }))
            .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
          setFsCategories(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
      )
    );

    // Menu Dishes
    const prodQuery = query(
      collection(db, 'products'),
      where('available', 'in', [true, false])
    );
    unsubs.push(
      onSnapshot(
        prodQuery,
        (snap) => {
          setFsProducts(
            snap.docs.map((d) => {
              const data = d.data() as Product;
              return {
                ...data,
                id: d.id,
                createdAt: isoFromTimestamp(data.createdAt),
                updatedAt: isoFromTimestamp(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      )
    );

    // Promotions
    const promoQuery = isFirebaseAdmin
      ? query(collection(db, 'promotions'))
      : query(collection(db, 'promotions'), where('active', '==', true));
    unsubs.push(
      onSnapshot(
        promoQuery,
        (snap) => {
          setFsPromotions(snap.docs.map((d) => ({ ...(d.data() as Promotion), id: d.id })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'promotions')
      )
    );

    // Gallery Photos
    const galleryQuery = isFirebaseAdmin
      ? query(collection(db, 'gallery'))
      : query(collection(db, 'gallery'), where('active', '==', true));
    unsubs.push(
      onSnapshot(
        galleryQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const data = d.data() as GalleryPhoto;
              return {
                ...data,
                id: d.id,
                createdAt: isoFromTimestamp(data.createdAt),
                updatedAt: isoFromTimestamp(data.updatedAt),
              };
            })
            .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
          setFsGalleryPhotos(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'gallery')
      )
    );

    // Instagram Posts
    const igQuery = isFirebaseAdmin
      ? query(collection(db, 'instagramPosts'))
      : query(collection(db, 'instagramPosts'), where('active', '==', true));
    unsubs.push(
      onSnapshot(
        igQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const data = d.data() as InstagramPostItem;
              return {
                ...data,
                id: d.id,
                createdAt: isoFromTimestamp(data.createdAt),
                updatedAt: isoFromTimestamp(data.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setFsInstagramPosts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'instagramPosts')
      )
    );

    // Guest Reviews
    const reviewsQuery = query(collection(db, 'reviews'), where('rating', '>=', 1));
    unsubs.push(
      onSnapshot(
        reviewsQuery,
        (snap) => {
          setFsReviews(
            snap.docs.map((d) => ({
              ...(d.data() as Review),
              id: d.id,
              createdAt: isoFromTimestamp(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      )
    );

    // Kisinia Website & Restaurant Settings
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'platform'),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data() as Partial<PlatformSettings>;
            // Merge cleanly with Kisinia defaults; preserve Kisinia branding if legacy Msosi Chap doc exists
            const isLegacyMsosi = raw.platformName === 'Msosi Chap';
            setFsPlatformSettings({
              ...DEFAULT_SETTINGS,
              ...raw,
              platformName: isLegacyMsosi
                ? DEFAULT_SETTINGS.platformName
                : raw.platformName || DEFAULT_SETTINGS.platformName,
              platformLogo: isLegacyMsosi
                ? KISINIA_LOGO_URL
                : raw.platformLogo || KISINIA_LOGO_URL,
              whatsappNumber:
                !raw.whatsappNumber || raw.whatsappNumber === '+255714555019'
                  ? DEFAULT_SETTINGS.whatsappNumber
                  : raw.whatsappNumber,
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/platform')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isFirebaseAdmin]);

  // 4. Authenticated Private Listeners (User Profile, Cart, Orders, Reservations, Payments)
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setFsOrders([]);
      setFsReservations([]);
      setFsPayments([]);
      return;
    }

    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setUserProfile({ ...(snap.data() as UserProfile), id: snap.id });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'carts', uid),
        (snap) => {
          const remoteItems =
            snap.exists() && Array.isArray((snap.data() as { items?: CartItem[] }).items)
              ? ((snap.data() as { items?: CartItem[] }).items as CartItem[])
              : [];
          const guestItems = readGuestCart();
          if (guestItems.length > 0) {
            const merged = mergeCartItems(remoteItems, guestItems);
            writeGuestCart([]);
            setCart(merged);
            void setDoc(doc(db, 'carts', uid), {
              userId: uid,
              restaurantId: merged[0]?.restaurantId || KISINIA_RESTAURANT_ID,
              items: merged,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          } else {
            setCart(remoteItems);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `carts/${uid}`)
      )
    );

    if (isFirebaseAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
          (snap) => {
            setFsOrders(
              snap.docs.map((d) => ({
                ...(d.data() as Order),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders/staff')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), orderBy('createdAt', 'desc')),
          (snap) => {
            setFsPayments(
              snap.docs.map((d) => ({
                ...(d.data() as PaymentRecord),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments/staff')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('customerId', '==', uid)),
          (snap) => {
            const sorted = snap.docs
              .map((d) => ({
                ...(d.data() as Order),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setFsOrders(sorted);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders/customer')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), where('customerId', '==', uid)),
          (snap) => {
            const sorted = snap.docs
              .map((d) => ({
                ...(d.data() as PaymentRecord),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setFsPayments(sorted);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments/customer')
        )
      );
    }

    // Table Reservations listener
    if (isFirebaseAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reservations'), orderBy('createdAt', 'desc')),
          (snap) => {
            setFsReservations(
              snap.docs.map((d) => ({
                ...(d.data() as Reservation),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'reservations/staff')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reservations'), where('customerId', '==', uid)),
          (snap) => {
            const sorted = snap.docs
              .map((d) => ({
                ...(d.data() as Reservation),
                id: d.id,
                createdAt: isoFromTimestamp(d.data().createdAt),
                updatedAt: isoFromTimestamp(d.data().updatedAt),
              }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setFsReservations(sorted);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'reservations/customer')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, isFirebaseAdmin]);

  // Poll Staff Orders & Reservations cleanly while Staff Portal is active
  useEffect(() => {
    if (!staffToken) {
      setServerStaffOrders([]);
      setServerStaffReservations([]);
      setServerStaffPayments([]);
      return;
    }
    void refreshStaffOrdersFromServer(staffToken);
    if (route.view !== 'manage') return;
    const timer = window.setInterval(() => {
      void refreshStaffOrdersFromServer(staffToken);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [staffToken, route.view, refreshStaffOrdersFromServer]);

  // Merge Firestore data + Staff server store overrides
  const platformSettings = useMemo<PlatformSettings>(() => {
    const serverSettings = (publicOverrides?.settings || null) as Partial<PlatformSettings> | null;
    if (!serverSettings) return fsPlatformSettings;
    return {
      ...fsPlatformSettings,
      ...serverSettings,
      whatsappNumber:
        serverSettings.whatsappNumber || fsPlatformSettings.whatsappNumber || DEFAULT_SETTINGS.whatsappNumber,
    };
  }, [fsPlatformSettings, publicOverrides]);

  const categories = useMemo<GlobalCategory[]>(() => {
    const deleted = new Set(publicOverrides?.deletedCategoryIds || []);
    const map = new Map<string, GlobalCategory>();
    for (const c of fsCategories) {
      if (!deleted.has(c.id)) map.set(c.id, c);
    }
    for (const c of (publicOverrides?.categories || []) as unknown as GlobalCategory[]) {
      if (c && typeof c.id === 'string' && !deleted.has(c.id)) {
        map.set(c.id, c);
      }
    }
    return Array.from(map.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  }, [fsCategories, publicOverrides]);

  const products = useMemo<Product[]>(() => {
    const deleted = new Set(publicOverrides?.deletedProductIds || []);
    const map = new Map<string, Product>();
    for (const p of fsProducts) {
      if (!deleted.has(p.id)) map.set(p.id, p);
    }
    for (const p of (publicOverrides?.products || []) as unknown as Product[]) {
      if (p && typeof p.id === 'string' && !deleted.has(p.id)) {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values());
  }, [fsProducts, publicOverrides]);

  const promotions = useMemo<Promotion[]>(() => {
    const deleted = new Set(publicOverrides?.deletedPromotionIds || []);
    const map = new Map<string, Promotion>();
    for (const p of fsPromotions) {
      if (!deleted.has(p.id)) map.set(p.id, p);
    }
    for (const p of (publicOverrides?.promotions || []) as unknown as Promotion[]) {
      if (p && typeof p.id === 'string' && !deleted.has(p.id)) {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
      if (orderDiff !== 0) return orderDiff;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [fsPromotions, publicOverrides]);

  const galleryPhotos = useMemo<GalleryPhoto[]>(() => {
    const deleted = new Set(publicOverrides?.deletedGalleryIds || []);
    const map = new Map<string, GalleryPhoto>();
    for (const g of fsGalleryPhotos) {
      if (!deleted.has(g.id)) map.set(g.id, g);
    }
    for (const g of (publicOverrides?.galleryPhotos || []) as unknown as GalleryPhoto[]) {
      if (g && typeof g.id === 'string' && !deleted.has(g.id)) {
        map.set(g.id, g);
      }
    }
    return Array.from(map.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  }, [fsGalleryPhotos, publicOverrides]);

  const instagramPosts = useMemo<InstagramPostItem[]>(() => {
    const deleted = new Set(publicOverrides?.deletedInstagramIds || []);
    const map = new Map<string, InstagramPostItem>();
    for (const post of fsInstagramPosts) {
      if (!deleted.has(post.id)) map.set(post.id, post);
    }
    for (const post of (publicOverrides?.instagramPosts || []) as unknown as InstagramPostItem[]) {
      if (post && typeof post.id === 'string' && !deleted.has(post.id)) {
        map.set(post.id, post);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [fsInstagramPosts, publicOverrides]);

  const reviews = useMemo<Review[]>(() => {
    const map = new Map<string, Review>();
    for (const r of fsReviews) map.set(r.id, r);
    for (const r of (publicOverrides?.reviews || []) as unknown as Review[]) {
      if (r && typeof r.id === 'string') map.set(r.id, r);
    }
    return Array.from(map.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [fsReviews, publicOverrides]);

  const orders = useMemo<Order[]>(
    () => mergeVersionedRecords(fsOrders, serverCustomerOrders, serverStaffOrders),
    [fsOrders, serverCustomerOrders, serverStaffOrders]
  );

  const reservations = useMemo<Reservation[]>(
    () =>
      mergeVersionedRecords(
        fsReservations,
        serverCustomerReservations,
        serverStaffReservations
      ),
    [fsReservations, serverCustomerReservations, serverStaffReservations]
  );

  const payments = useMemo<PaymentRecord[]>(
    () => mergeVersionedRecords(fsPayments, serverCustomerPayments, serverStaffPayments),
    [fsPayments, serverCustomerPayments, serverStaffPayments]
  );

  const effectiveUserProfile = useMemo<UserProfile | null>(() => {
    if (userProfile) return userProfile;
    if (!firebaseUser) return null;
    return {
      id: firebaseUser.uid,
      fullName:
        firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Kisinia Guest',
      email: firebaseUser.email || '',
      phone: firebaseUser.phoneNumber || '',
      role: isFirebaseAdmin ? 'ADMIN' : 'CUSTOMER',
      profileImage: firebaseUser.photoURL || '',
      status: 'active',
      savedAddresses: [],
    };
  }, [userProfile, firebaseUser, isFirebaseAdmin]);

  // Canonical Kisinia Restaurant record (falls back smoothly to settings or first doc)
  const kisiniaDoc = useMemo(() => {
    return (
      restaurants.find((r) => r.id === KISINIA_RESTAURANT_ID) ??
      restaurants.find((r) => r.slug === 'kisinia-restaurant') ??
      restaurants[0]
    );
  }, [restaurants]);

  const hasSeededRestaurant = Boolean(
    restaurants.find((r) => r.id === KISINIA_RESTAURANT_ID) ||
      products.length > 0 ||
      publicOverrides?.seeded
  );

  const kisiniaRestaurant: Restaurant = useMemo(() => {
    const base = kisiniaDoc ?? DEFAULT_RESTAURANT;
    return {
      ...base,
      name: platformSettings.platformName || base.name || 'Kisinia Restaurant',
      logo: platformSettings.platformLogo || KISINIA_LOGO_URL,
      coverImage: platformSettings.heroBannerImage || base.coverImage || IMAGES.heroFeast,
      phone: platformSettings.contactPhone || base.phone,
      email: platformSettings.contactEmail || base.email,
      address: platformSettings.address || base.address,
      area: platformSettings.area || base.area,
      openingHours: platformSettings.openingHours || base.openingHours,
      deliveryFee: platformSettings.deliveryFee ?? base.deliveryFee,
      minimumOrder: platformSettings.minimumOrder ?? base.minimumOrder,
      prepTime: platformSettings.prepTime || base.prepTime,
      prepMinutes: platformSettings.prepMinutes ?? base.prepMinutes,
      isOpen: platformSettings.isOpen ?? base.isOpen,
    };
  }, [kisiniaDoc, platformSettings]);

  const activePromotions = useMemo(
    () => promotions.filter((p) => isPromotionCurrentlyActive(p)),
    [promotions]
  );

  // --- Auth Actions ---
  const upsertUserProfile = async (
    user: FirebaseUser,
    fullName: string,
    phone: string
  ) => {
    const cleanName = fullName.trim().slice(0, 120) || 'Kisinia Guest';
    const cleanPhone = phone.trim().slice(0, 32);
    const userRef = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        id: user.uid,
        fullName: cleanName,
        email: user.email || '',
        phone: cleanPhone,
        role: 'CUSTOMER',
        profileImage: user.photoURL || '',
        status: 'active',
        selectedArea: 'Dar es Salaam, Masaki',
        savedAddresses: [],
        favouriteRestaurantIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data() as Partial<UserProfile>;
      const patch: Record<string, unknown> = {};
      if (cleanName && cleanName !== 'Kisinia Guest' && existingData.fullName !== cleanName) {
        patch.fullName = cleanName;
      }
      if (cleanPhone && !existingData.phone) {
        patch.phone = cleanPhone;
      }
      if (Object.keys(patch).length > 0) {
        await updateDoc(userRef, {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      }
    }
  };

  const formatAuthError = (err: unknown): string => {
    const host = typeof window !== 'undefined' ? window.location.hostname : undefined;
    return formatFirebaseAuthError(err, host);
  };

  const loginStaff: StoreContextValue['loginStaff'] = async (username, password) => {
    const result = await staffLogin(username, password);
    setStaffToken(result.token);
    setStaffUsername(result.username);
    showToast(`Signed in to Kisinia Staff Portal as ${result.username}`);
    void refreshStaffOrdersFromServer(result.token);
  };

  const logoutStaff: StoreContextValue['logoutStaff'] = async () => {
    if (staffToken) {
      await staffLogout(staffToken);
    }
    setStaffToken(null);
    setStaffUsername(null);
    setServerStaffOrders([]);
    setServerStaffReservations([]);
    setServerStaffPayments([]);
    showToast('Signed out of Staff Portal', 'info');
    navigate({ view: 'home' });
  };

  const changeStaffCredentials: StoreContextValue['changeStaffCredentials'] = async (params) => {
    if (!staffToken) {
      throw new Error('Staff session required');
    }
    const updated = await staffUpdateCredentials(staffToken, params);
    setStaffToken(updated.token);
    setStaffUsername(updated.username);
    showToast(`Staff credentials updated — username is now "${updated.username}"`);
  };

  const signUpWithEmail: StoreContextValue['signUpWithEmail'] = async ({
    fullName,
    email,
    phone,
    password,
  }) => {
    const normalizedEmail = email.trim();
    pendingSignupProfileRef.current = {
      email: normalizedEmail,
      fullName: fullName.trim(),
      phone: phone.trim(),
    };
    try {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      await upsertUserProfile(cred.user, fullName, phone);

      setAuthModalMode(null);
      showToast(`Welcome to Kisinia Restaurant, ${fullName.trim() || 'Guest'}!`);
    } catch (err) {
      throw new Error(formatAuthError(err));
    } finally {
      pendingSignupProfileRef.current = null;
    }
  };

  const signInWithEmail: StoreContextValue['signInWithEmail'] = async (email, password) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setAuthModalMode(null);
      showToast('Signed in successfully');
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const signInWithGoogle: StoreContextValue['signInWithGoogle'] = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await upsertUserProfile(
        cred.user,
        cred.user.displayName || 'Kisinia Guest',
        cred.user.phoneNumber || ''
      );
      setAuthModalMode(null);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email}`);
    } catch (err) {
      if (shouldFallbackToRedirectOnPopupBlocked(err, isEmbeddedIframe())) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw new Error(formatAuthError(err));
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('Password reset link sent to your email', 'info');
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const sendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    if (auth.currentUser.emailVerified) {
      await refreshAuthSession();
      return;
    }
    if (verificationCooldownSec > 0) {
      showToast(
        `Verification email already sent. Check your inbox/spam or wait ${verificationCooldownSec}s.`,
        'info'
      );
      return;
    }
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationCooldownSec(60);
      showToast('Verification email sent! Check your inbox/spam and click Refresh Session.', 'info');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests') {
        setVerificationCooldownSec(60);
        showToast('Verification email sent recently. Please wait a minute or use Google sign-in.', 'warning');
        return;
      }
      showToast(formatAuthError(err), 'error');
    }
  };

  const refreshAuthSession = async () => {
    if (!auth.currentUser) return;
    try {
      await auth.currentUser.reload();
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed);
      setAuthRefreshTick((tick) => tick + 1);
      const token = await refreshed.getIdToken(true);
      const roleInfo = await checkServerRoleStatus(token).catch(() => ({
        isAdmin:
          refreshed.emailVerified &&
          Boolean(refreshed.email && ADMIN_EMAILS.has(refreshed.email.toLowerCase())),
      }));
      setIsFirebaseAdmin(Boolean(roleInfo.isAdmin));
      showToast(
        refreshed.emailVerified
          ? 'Session refreshed'
          : 'Email not verified yet — check inbox/spam or use Google sign-in.',
        'info'
      );
    } catch (err) {
      showToast(formatAuthError(err), 'warning');
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUserProfile(null);
      setIsFirebaseAdmin(false);
      setServerCustomerOrders([]);
      setServerCustomerReservations([]);
      setServerCustomerPayments([]);
      writeGuestCart([]);
      setCart([]);
      showToast('Signed out', 'info');
      navigate({ view: 'home' });
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    }
  };

  // --- Cart Operations ---
  const persistCartItems = async (nextItems: CartItem[]) => {
    setCart(nextItems);
    if (!firebaseUser) {
      writeGuestCart(nextItems);
      return;
    }
    writeGuestCart([]);
    const cartRef = doc(db, 'carts', firebaseUser.uid);
    try {
      if (nextItems.length === 0) {
        await deleteDoc(cartRef);
      } else {
        await setDoc(cartRef, {
          userId: firebaseUser.uid,
          restaurantId: nextItems[0].restaurantId,
          items: nextItems,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      writeGuestCart(nextItems);
      handleFirestoreError(err, OperationType.WRITE, `carts/${firebaseUser.uid}`);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const insertCartLine = (
    current: CartItem[],
    product: Product,
    selectedAddons: DishAddon[],
    specialInstructions: string,
    quantity: number
  ): CartItem[] => {
    const addonKey = selectedAddons
      .map((a) => a.id)
      .sort()
      .join(',');
    const note = specialInstructions.trim();
    const existingIdx = current.findIndex(
      (i) =>
        i.productId === product.id &&
        i.selectedAddons
          .map((a) => a.id)
          .sort()
          .join(',') === addonKey &&
        i.specialInstructions.trim() === note
    );
    if (existingIdx >= 0) {
      return current.map((item, idx) =>
        idx === existingIdx ? { ...item, quantity: item.quantity + quantity } : item
      );
    }
    return [
      ...current,
      {
        id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: product.id,
        restaurantId: product.restaurantId,
        name: product.name,
        image: product.image,
        basePrice: product.price,
        selectedAddons,
        specialInstructions: note,
        quantity,
      },
    ];
  };

  const addToCart: StoreContextValue['addToCart'] = (
    product,
    selectedAddons = [],
    specialInstructions = '',
    quantity = 1
  ) => {
    if (!product.available) {
      showToast('This dish is currently unavailable', 'warning');
      return;
    }
    if (!kisiniaRestaurant.isOpen) {
      showToast('Kisinia Restaurant is currently closed for online orders', 'warning');
      return;
    }
    // Single-restaurant cart: keep items aligned with the item's restaurantId if legacy cart had old vendor
    const compatibleCart =
      cart.length > 0 && cart[0].restaurantId !== product.restaurantId ? [] : cart;
    const next = insertCartLine(
      compatibleCart,
      product,
      selectedAddons,
      specialInstructions,
      quantity
    );
    void persistCartItems(next);
    showToast(`Added ${product.name} to cart`);
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    const next = cart
      .map((i) => (i.id === cartItemId ? { ...i, quantity: i.quantity + delta } : i))
      .filter((i) => i.quantity > 0);
    void persistCartItems(next);
  };

  const removeCartItem = (cartItemId: string) => {
    const next = cart.filter((i) => i.id !== cartItemId);
    void persistCartItems(next);
    showToast('Removed item from cart', 'info');
  };

  const clearCart = () => {
    void persistCartItems([]);
    showToast('Cart cleared', 'info');
  };

  const reorderPastOrder = (order: Order) => {
    const next: CartItem[] = order.items.map((item, idx) => {
      const p = products.find((prod) => prod.id === item.productId);
      const matchedAddons =
        p && Array.isArray(item.addons)
          ? p.addOns.filter((a) => item.addons.includes(a.name))
          : [];
      return {
        id: `cart-reorder-${Date.now()}-${idx}`,
        productId: item.productId,
        restaurantId: p?.restaurantId || order.restaurantId,
        name: item.name,
        image: p?.image ?? IMAGES.specialPlatter,
        basePrice: p?.price ?? item.unitPrice,
        selectedAddons: matchedAddons,
        specialInstructions: item.specialInstructions ?? '',
        quantity: item.quantity,
      };
    });
    void persistCartItems(next);
    showToast('Loaded your previous Kisinia order into cart');
    navigate({ view: 'cart' });
  };

  // --- Authoritative Server Order Placement & Payment Verification ---
  const placeOrder: StoreContextValue['placeOrder'] = async (details) => {
    if (!firebaseUser) {
      openAuthModal('login', 'CUSTOMER');
      showToast('Please sign in to place your order', 'warning');
      return null;
    }
    if (cart.length === 0) return null;

    const idToken = await firebaseUser.getIdToken();
    const res = await placeOrderViaServer(idToken, {
      restaurantId: cart[0].restaurantId || kisiniaRestaurant.id,
      items: cart.map((c) => ({
        productId: c.productId,
        quantity: c.quantity,
        selectedAddonIds: c.selectedAddons.map((a) => a.id),
        specialInstructions: c.specialInstructions,
      })),
      deliveryAddress: details.deliveryAddress,
      customerDetails: {
        fullName: details.fullName,
        phone: details.phone,
        locationInstructions: details.locationInstructions,
      },
      paymentMethod: details.paymentMethod,
      fulfillmentType: details.fulfillmentType,
      notes: details.notes,
    });

    writeGuestCart([]);
    setCart([]);
    if (res.orderRecord) {
      const placedOrder = res.orderRecord as unknown as Order;
      setServerCustomerOrders((prev) => mergeVersionedRecords(prev, [placedOrder]));
      if (staffToken) {
        setServerStaffOrders((prev) => mergeVersionedRecords(prev, [placedOrder]));
      }
    }
    if (res.paymentRecord) {
      const placedPayment = res.paymentRecord as unknown as PaymentRecord;
      setServerCustomerPayments((prev) => mergeVersionedRecords(prev, [placedPayment]));
      if (staffToken) {
        setServerStaffPayments((prev) => mergeVersionedRecords(prev, [placedPayment]));
      }
    }
    await refreshCustomerServerOrders();
    if (staffToken) {
      void refreshStaffOrdersFromServer();
    }
    showToast(`Order ${res.orderNumber} placed!`);
    return {
      orderId: res.orderId,
      paymentId: res.paymentId,
      mode: res.payment.mode,
      instructions: res.payment.instructions,
    };
  };

  const verifyPayment: StoreContextValue['verifyPayment'] = async (params) => {
    const idToken = await getIdToken();
    if (!idToken) throw new Error('Authentication required');
    const result = await verifyPaymentViaServer(idToken, params);
    void refreshCustomerServerOrders();
    showToast(
      result.paymentStatus === 'PAID'
        ? 'Payment verified successfully!'
        : 'Payment marked failed',
      result.paymentStatus === 'PAID' ? 'success' : 'warning'
    );
  };

  const updateOrderStatus: StoreContextValue['updateOrderStatus'] = async (
    orderId,
    nextStatus,
    rejectionReason
  ) => {
    const path = `orders/${orderId}`;
    const existingOrder = orders.find((o) => o.id === orderId);
    try {
      if (!staffToken && nextStatus === 'CANCELLED') {
        const idToken = await getIdToken();
        if (!idToken) {
          showToast('Please sign in to cancel your order', 'warning');
          return;
        }
        await cancelOrderViaServer(idToken, orderId);
        await refreshCustomerServerOrders();
        showToast('Order cancelled', 'info');
        return;
      }

      if (staffToken) {
        await staffMutate(staffToken, 'PATCH', `/api/staff/orders/${orderId}/status`, {
          orderStatus: nextStatus,
          rejectionReason,
          existingOrder,
        });
        await refreshStaffOrdersFromServer();
      }
      if (isFirebaseAdmin) {
        const payload: Record<string, unknown> = {
          orderStatus: nextStatus,
          updatedAt: serverTimestamp(),
        };
        if (rejectionReason) payload.rejectionReason = rejectionReason.slice(0, 300);
        await updateDoc(doc(db, 'orders', orderId), payload).catch((err) => {
          if (!staffToken) throw err;
        });
      }
      if (!staffToken && !isFirebaseAdmin) {
        showToast('Staff Portal sign-in required to update order status', 'warning');
        return;
      }
      showToast(`Order status updated to ${nextStatus}`);
    } catch (err) {
      if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to update order status', 'error');
      }
    }
  };

  const markCodCollected = async (orderId: string) => {
    const path = `orders/${orderId}`;
    const existingOrder = orders.find((o) => o.id === orderId);
    try {
      if (staffToken) {
        await staffMutate(staffToken, 'PATCH', `/api/staff/orders/${orderId}/cod-paid`, {
          existingOrder,
        });
        await refreshStaffOrdersFromServer();
      }
      if (isFirebaseAdmin) {
        await updateDoc(doc(db, 'orders', orderId), {
          paymentStatus: 'PAID',
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          if (!staffToken) throw err;
        });
      }
      if (!staffToken && !isFirebaseAdmin) {
        showToast('Staff Portal sign-in required', 'warning');
        return;
      }
      showToast('Cash payment marked collected');
    } catch (err) {
      if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to mark cash collected', 'error');
      }
    }
  };

  const submitReview: StoreContextValue['submitReview'] = async ({
    orderId,
    restaurantId,
    rating,
    comment,
  }) => {
    if (!firebaseUser) return;
    try {
      const idToken = await firebaseUser.getIdToken();
      await submitReviewViaServer(idToken, orderId, {
        restaurantId,
        rating,
        comment,
        customerName: userProfile?.fullName || firebaseUser.displayName || 'Kisinia Guest',
      });
      await refreshPublicOverrides();
      showToast('Thank you for reviewing your meal!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit review', 'error');
    }
  };

  // --- Table Reservations & Advance Food Pre-Ordering ---
  const createReservation: StoreContextValue['createReservation'] = async (payload) => {
    const idToken = await getIdToken();
    const { reservation } = await createReservationViaServer(idToken, payload);
    if (idToken) {
      void refreshCustomerServerOrders();
    }
    showToast(`Reservation request ${reservation.referenceNumber} submitted!`);
    return reservation;
  };

  const cancelCustomerReservation: StoreContextValue['cancelCustomerReservation'] = async (
    reservationId,
    payload
  ) => {
    const idToken = await getIdToken();
    const { reservation } = await cancelReservationViaServer(idToken, reservationId, payload);
    if (idToken) {
      void refreshCustomerServerOrders();
    }
    showToast('Reservation cancelled', 'info');
    return reservation;
  };

  const updateStaffReservationDetails: StoreContextValue['updateStaffReservationDetails'] = async (
    reservationId,
    patch
  ) => {
    const path = `reservations/${reservationId}`;
    const existingReservation = reservations.find((r) => r.id === reservationId);
    try {
      let updated: Reservation | null = null;
      if (staffToken) {
        const res = await updateStaffReservation(staffToken, reservationId, {
          ...patch,
          existingReservation,
        });
        updated = res.reservation;
        await refreshStaffOrdersFromServer();
      }
      if (isFirebaseAdmin) {
        const fsPatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.status !== undefined) fsPatch.status = patch.status;
        if (patch.rejectionReason !== undefined) fsPatch.rejectionReason = patch.rejectionReason.slice(0, 300);
        if (patch.staffNotes !== undefined) fsPatch.staffNotes = patch.staffNotes.slice(0, 800);
        if (patch.customerNotes !== undefined) fsPatch.customerNotes = patch.customerNotes.slice(0, 800);
        if (patch.reservationDate !== undefined) fsPatch.reservationDate = patch.reservationDate;
        if (patch.arrivalTime !== undefined) fsPatch.arrivalTime = patch.arrivalTime;
        if (patch.partySize !== undefined) fsPatch.partySize = patch.partySize;
        if (updated?.notifications) fsPatch.notifications = updated.notifications;
        await updateDoc(doc(db, 'reservations', reservationId), fsPatch).catch((err) => {
          if (!staffToken) throw err;
        });
      }
      if (!staffToken && !isFirebaseAdmin) {
        showToast('Staff Portal sign-in required to update reservations', 'warning');
        return null;
      }
      showToast(
        patch.status ? `Reservation updated to ${patch.status}` : 'Reservation details saved'
      );
      return updated;
    } catch (err) {
      if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to update reservation', 'error');
      }
      return null;
    }
  };

  // --- Customer Profile Actions ---
  const updateCustomerProfile: StoreContextValue['updateCustomerProfile'] = async (patch) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      showToast('Profile saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const addSavedAddress = async (label: string, address: string) => {
    if (!firebaseUser || !effectiveUserProfile) return;
    const current = effectiveUserProfile.savedAddresses || [];
    const next: SavedAddress[] = [
      ...current,
      {
        id: `addr-${Date.now()}`,
        label: label.trim().slice(0, 60),
        address: address.trim().slice(0, 260),
        isDefault: current.length === 0,
      },
    ].slice(0, 10);
    try {
      await setDoc(
        doc(db, 'users', firebaseUser.uid),
        {
          id: firebaseUser.uid,
          fullName: effectiveUserProfile.fullName,
          email: effectiveUserProfile.email,
          phone: effectiveUserProfile.phone,
          role: effectiveUserProfile.role,
          savedAddresses: next,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Address saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const setDefaultAddress = async (addressId: string) => {
    if (!firebaseUser || !effectiveUserProfile) return;
    const next = (effectiveUserProfile.savedAddresses || []).map((a) => ({
      ...a,
      isDefault: a.id === addressId,
    }));
    try {
      await setDoc(
        doc(db, 'users', firebaseUser.uid),
        {
          savedAddresses: next,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Default delivery address updated', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  // --- Kisinia Staff Management Actions ---
  const ensureCanonicalRestaurantExists = async (): Promise<string> => {
    if (kisiniaDoc) return kisiniaDoc.id;
    if (!isFirebaseAdmin || !firebaseUser) return KISINIA_RESTAURANT_ID;
    await setDoc(doc(db, 'restaurants', KISINIA_RESTAURANT_ID), {
      ...DEFAULT_RESTAURANT,
      ownerId: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return KISINIA_RESTAURANT_ID;
  };

  const toggleKisiniaOpen = async () => {
    const nextOpen = !kisiniaRestaurant.isOpen;
    await savePlatformSettings({ isOpen: nextOpen });
    showToast(
      nextOpen ? 'Kisinia is now Open for online orders' : 'Kisinia marked Closed for online orders',
      'info'
    );
  };

  const saveGlobalCategory = async (cat: GlobalCategory) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to save categories');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/categories/${cat.id}`, cat);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'categories', cat.id), cat).catch(() => {});
      }
      showToast(`Saved category "${cat.name}"`);
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save category', 'error');
      }
      throw err;
    }
  };

  const deleteGlobalCategory = async (categoryId: string) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to delete categories');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'DELETE', `/api/staff/categories/${categoryId}`);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await deleteDoc(doc(db, 'categories', categoryId)).catch(() => {});
      }
      showToast('Menu category deleted', 'info');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not delete category', 'error');
      }
      throw err;
    }
  };

  const saveProduct: StoreContextValue['saveProduct'] = async (productInput, existingId) => {
    const prodId = existingId || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const restId = productInput.restaurantId || KISINIA_RESTAURANT_ID;
    const ownerId = kisiniaDoc?.ownerId || firebaseUser?.uid || 'kisinia-staff';
    const existingProd = existingId ? products.find((p) => p.id === existingId) : undefined;
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to save dishes');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/products/${prodId}`, {
          ...existingProd,
          ...productInput,
          id: prodId,
          restaurantId: restId,
          ownerId: existingProd?.ownerId || ownerId,
          popular: productInput.popular ?? productInput.featured,
          weeklyOrders: existingProd?.weeklyOrders ?? 0,
        });
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin && firebaseUser) {
        const fsRestId = await ensureCanonicalRestaurantExists();
        if (existingId) {
          await updateDoc(doc(db, 'products', existingId), {
            categoryId: productInput.categoryId,
            categoryName: productInput.categoryName,
            name: productInput.name,
            description: productInput.description,
            image: productInput.image,
            ...(productInput.imagePath ? { imagePath: productInput.imagePath } : {}),
            price: productInput.price,
            available: productInput.available,
            featured: productInput.featured,
            popular: productInput.popular ?? productInput.featured,
            addOns: productInput.addOns,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        } else {
          await setDoc(doc(db, 'products', prodId), {
            ...productInput,
            restaurantId: fsRestId,
            id: prodId,
            ownerId,
            popular: productInput.popular ?? productInput.featured,
            weeklyOrders: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
      if (
        existingProd?.imagePath &&
        existingProd.imagePath !== productInput.imagePath &&
        !isImagePathReferenced(
          existingProd.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'products', id: existingProd.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          void deleteStoredImage('food-images', existingProd.imagePath, token, restId).catch(() => {});
        }
      }
      showToast(
        existingId
          ? `Updated "${productInput.name}"`
          : `Added "${productInput.name}" to Kisinia menu`
      );
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, `products/${prodId}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save dish', 'error');
      }
      throw err;
    }
  };

  const deleteProduct = async (product: Product) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to delete dishes');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'DELETE', `/api/staff/products/${product.id}`);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await deleteDoc(doc(db, 'products', product.id)).catch(() => {});
      }
      if (
        product.imagePath &&
        !isImagePathReferenced(
          product.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'products', id: product.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          await deleteStoredImage('food-images', product.imagePath, token, product.restaurantId).catch(() => {});
        }
      }
      showToast(`Deleted "${product.name}"`, 'info');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not delete dish', 'error');
      }
      throw err;
    }
  };

  const toggleProductAvailability = async (product: Product) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/products/${product.id}`, {
          ...product,
          available: !product.available,
        });
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await updateDoc(doc(db, 'products', product.id), {
          available: !product.available,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast(
        !product.available ? `"${product.name}" marked available` : `"${product.name}" marked sold out`,
        'info'
      );
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not update dish', 'error');
      }
    }
  };

  const savePromotion = async (promo: Promotion) => {
    const existingPromo = promotions.find((p) => p.id === promo.id);
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to save special offers');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/promotions/${promo.id}`, {
          ...promo,
          restaurantId: promo.restaurantId || kisiniaRestaurant.id,
        });
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'promotions', promo.id), {
          ...promo,
          restaurantId: promo.restaurantId || kisiniaRestaurant.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      if (
        existingPromo?.imagePath &&
        existingPromo.imagePath !== promo.imagePath &&
        !isImagePathReferenced(
          existingPromo.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'promotions', id: existingPromo.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          void deleteStoredImage('promotion-images', existingPromo.imagePath, token).catch(() => {});
        }
      }
      showToast(`Saved offer "${promo.title}"`);
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, `promotions/${promo.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save offer', 'error');
      }
      throw err;
    }
  };

  const deletePromotion = async (promo: Promotion) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to delete special offers');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'DELETE', `/api/staff/promotions/${promo.id}`);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await deleteDoc(doc(db, 'promotions', promo.id)).catch(() => {});
      }
      if (
        promo.imagePath &&
        !isImagePathReferenced(
          promo.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'promotions', id: promo.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          await deleteStoredImage('promotion-images', promo.imagePath, token).catch(() => {});
        }
      }
      showToast('Special offer deleted', 'info');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.DELETE, `promotions/${promo.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not delete offer', 'error');
      }
      throw err;
    }
  };

  const saveGalleryPhoto: StoreContextValue['saveGalleryPhoto'] = async (photo) => {
    const existingPhoto = galleryPhotos.find((g) => g.id === photo.id);
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to save gallery photos');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/gallery/${photo.id}`, photo);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'gallery', photo.id), {
          ...photo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      if (
        existingPhoto?.imagePath &&
        existingPhoto.imagePath !== photo.imagePath &&
        !isImagePathReferenced(
          existingPhoto.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'galleryPhotos', id: existingPhoto.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          void deleteStoredImage('gallery-images', existingPhoto.imagePath, token).catch(() => {});
        }
      }
      showToast(`Saved photo "${photo.title}" to gallery`);
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, `gallery/${photo.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save gallery photo', 'error');
      }
      throw err;
    }
  };

  const deleteGalleryPhoto = async (photo: GalleryPhoto) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to delete gallery photos');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'DELETE', `/api/staff/gallery/${photo.id}`);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await deleteDoc(doc(db, 'gallery', photo.id)).catch(() => {});
      }
      if (
        photo.imagePath &&
        !isImagePathReferenced(
          photo.imagePath,
          { products, promotions, galleryPhotos, categories, settings: platformSettings },
          { collection: 'galleryPhotos', id: photo.id }
        )
      ) {
        const token = staffToken || (await getIdToken());
        if (token) {
          await deleteStoredImage('gallery-images', photo.imagePath, token).catch(() => {});
        }
      }
      showToast('Gallery photo removed', 'info');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.DELETE, `gallery/${photo.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not delete gallery photo', 'error');
      }
      throw err;
    }
  };

  const saveInstagramPost: StoreContextValue['saveInstagramPost'] = async (post) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', `/api/staff/instagram/${post.id}`, post);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'instagramPosts', post.id), {
          ...post,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast('Instagram link saved to Gallery');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, `instagramPosts/${post.id}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save Instagram post', 'error');
      }
      throw err;
    }
  };

  const deleteInstagramPost = async (postId: string) => {
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'DELETE', `/api/staff/instagram/${postId}`);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await deleteDoc(doc(db, 'instagramPosts', postId)).catch(() => {});
      }
      showToast('Instagram post removed', 'info');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.DELETE, `instagramPosts/${postId}`);
      } else {
        showToast(err instanceof Error ? err.message : 'Could not delete Instagram post', 'error');
      }
      throw err;
    }
  };

  const savePlatformSettings = async (patch: Partial<PlatformSettings>) => {
    const previousSettings = platformSettings;
    const merged: PlatformSettings = {
      ...platformSettings,
      ...patch,
    };
    try {
      if (!staffToken && !isFirebaseAdmin) {
        throw new Error('Staff Portal sign-in required to save settings');
      }
      if (staffToken) {
        await staffMutate(staffToken, 'PUT', '/api/staff/settings', merged);
        await refreshPublicOverrides();
      }
      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'settings', 'platform'), {
          ...merged,
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        const restId = await ensureCanonicalRestaurantExists();
        await updateDoc(doc(db, 'restaurants', restId), {
          name: merged.platformName || 'Kisinia Restaurant',
          phone: merged.contactPhone,
          email: merged.contactEmail,
          address: merged.address || DEFAULT_SETTINGS.address,
          area: merged.area || DEFAULT_SETTINGS.area,
          openingHours: merged.openingHours || DEFAULT_SETTINGS.openingHours,
          deliveryFee: Number(merged.deliveryFee ?? 3500),
          minimumOrder: Number(merged.minimumOrder ?? 10000),
          prepTime: merged.prepTime || '25–35 min',
          prepMinutes: Number(merged.prepMinutes ?? 25),
          isOpen: merged.isOpen ?? true,
          logo: merged.platformLogo || KISINIA_LOGO_URL,
          coverImage: merged.heroBannerImage || IMAGES.heroFeast,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      const imageFieldBuckets: Array<{
        key: keyof PlatformSettings;
        bucket: 'restaurant-logos' | 'platform-assets';
      }> = [
        { key: 'platformLogoPath', bucket: 'restaurant-logos' },
        { key: 'heroBannerPath', bucket: 'platform-assets' },
        { key: 'aboutImagePath', bucket: 'platform-assets' },
        { key: 'aboutSecondaryImagePath', bucket: 'platform-assets' },
        { key: 'aboutTertiaryImagePath', bucket: 'platform-assets' },
        { key: 'contactImagePath', bucket: 'platform-assets' },
      ];
      for (const { key, bucket } of imageFieldBuckets) {
        const oldPath = previousSettings[key];
        const newPath = merged[key];
        if (
          typeof oldPath === 'string' &&
          oldPath &&
          oldPath !== newPath &&
          !isImagePathReferenced(oldPath, {
            products,
            promotions,
            galleryPhotos,
            categories,
            settings: merged as unknown as Record<string, unknown>,
          })
        ) {
          const token = staffToken || (await getIdToken());
          if (token) {
            void deleteStoredImage(
              bucket,
              oldPath,
              token,
              bucket === 'restaurant-logos' ? kisiniaRestaurant.id : undefined
            ).catch(() => {});
          }
        }
      }

      showToast('Kisinia Restaurant settings saved');
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleStaffUnauthorized();
      } else if (!staffToken && isFirebaseAdmin) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/platform');
      } else {
        showToast(err instanceof Error ? err.message : 'Could not save settings', 'error');
      }
      throw err;
    }
  };

  const seedStarterKisinia: StoreContextValue['seedStarterKisinia'] = async (options) => {
    const overwriteExisting = Boolean(options?.overwriteExisting);
    if (!staffToken && !isFirebaseAdmin) {
      showToast('Staff Portal sign-in required to seed data', 'error');
      return;
    }
    if (staffToken) {
      const bundle = getKisiniaStarterBundle();
      await staffMutate(staffToken, 'POST', '/api/staff/seed', {
        ...bundle,
        overwriteExisting,
      });
      await refreshPublicOverrides();
    }
    if (overwriteExisting && isFirebaseAdmin && firebaseUser) {
      await seedKisiniaToFirestore(firebaseUser.uid).catch(() => {});
    }
    showToast(
      overwriteExisting
        ? 'Restored starter Kisinia defaults.'
        : 'Added missing starter items while preserving your existing edits!'
    );
  };

  return (
    <StoreContext.Provider
      value={{
        route,
        navigate,
        language,
        setLanguage,
        t,
        authReady,
        firebaseUser,
        userProfile: effectiveUserProfile,
        isAdmin,
        staffToken,
        staffUsername,
        isStaffAuthenticated,
        loginStaff,
        logoutStaff,
        changeStaffCredentials,
        serverHealth,
        publicStateLoaded,
        publicStateError,
        ordersError,
        refreshPublicOverrides,
        refreshCustomerServerOrders,
        refreshStaffOrdersFromServer,
        getIdToken,
        authModalMode,
        authModalRoleHint,
        openAuthModal,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        sendVerificationEmail,
        verificationCooldownSec,
        refreshAuthSession,
        logout,
        kisiniaRestaurant,
        hasSeededRestaurant,
        products,
        categories,
        promotions,
        activePromotions,
        galleryPhotos,
        instagramPosts,
        reviews,
        orders,
        reservations,
        payments,
        platformSettings,
        cart,
        cartCount,
        addToCart,
        updateCartQuantity,
        removeCartItem,
        clearCart,
        reorderPastOrder,
        placeOrder,
        verifyPayment,
        updateOrderStatus,
        markCodCollected,
        submitReview,
        createReservation,
        cancelCustomerReservation,
        updateStaffReservationDetails,
        updateCustomerProfile,
        addSavedAddress,
        setDefaultAddress,
        toggleKisiniaOpen,
        saveGlobalCategory,
        deleteGlobalCategory,
        saveProduct,
        deleteProduct,
        toggleProductAvailability,
        savePromotion,
        deletePromotion,
        saveGalleryPhoto,
        deleteGalleryPhoto,
        saveInstagramPost,
        deleteInstagramPost,
        savePlatformSettings,
        seedStarterKisinia,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
