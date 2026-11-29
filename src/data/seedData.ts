import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { GalleryCategory, Promotion } from '../types';

export const KISINIA_RESTAURANT_ID = 'kisinia-restaurant';
export const KISINIA_LOGO_URL = '/assets/aistudio/image_23b6abda.png';

export const IMAGES = {
  logo: KISINIA_LOGO_URL,
  heroFeast: '/assets/kisinia/hero-feast.jpg',
  diningInterior: '/assets/kisinia/dining-interior.jpg',
  terraceEvening: '/assets/kisinia/terrace-evening.jpg',
  specialPlatter: '/assets/kisinia/special-platter.jpg',
  dishSnapperPilau:
    'https://lh3.googleusercontent.com/aida/ALJJyrBOouusU0cFsnfr4xyhGt0UfF5XewIzCL5nilfb8bOYneEabSNv_A239LCCwAyBAOSkvsgXnXDH7UcYB7Qb262AkmrOXjhe9EglB64QsxbSZwu-g3-Ynhj5aezfWD9WzQdgjZaAO391SIwctVmI9-dz3vw2N13nK8F9c2cgBg23rAKBQKVozSHosqqXRdXOHMt9dpdPY0k-renaRTv4mDE6d9Ne0IcG7Rwupygfj-tq14_w1ZAmsu-j-Z0tLQ',
  dishNyamaChoma:
    'https://lh3.googleusercontent.com/aida/ALJJyrC2LztbaZkexqLY8ekfXikiJeIJy3qJ3gijqwJYsYsUAO1ActaiigwkM9oAGK-TzczIBtlsrbWWzPKKYWLWR0tAOLuTABrUmCxt0iklhReWeIBTCD49vMZZF0-_971V4wzj23LhyjeJY55Bc3EkEGIoK3ThuMYiQ_iWAM9FZX6ij3T1lFBHzq6mRn8uXopz2H8TRl9P4rMXZwsnK1sBwEPvbkps2e6drcMUNuSk69Ie_OKj4QUwCziaEAY',
  dishChickenBiryani:
    'https://lh3.googleusercontent.com/aida/ALJJyrDi1dUC2py1TPqdhorN8Oh_4FJ24klKVZy1AkpC52-FubRGRvgxdrbVl9gE6NWsIhNHZsziEj4aO2w6TYSsyOPFeShy6WxOgG0AtFSqxLQa_sd0_Kd2Z2MnNs7OkaTMnjWruBWHwCATFuo2MRh_HD1SZhbKpc_DkGrhtY9xZvCur2Nn0D_3sH_9jEa2gX3QMyoStj-my_wpk2YaHRjttWaxLPePjP2BxDIssXdFJbTd2Q3-2KuGn6zPNj2XtX4',
  dishSmashBurger:
    'https://lh3.googleusercontent.com/aida/ALJJyrBLygmnY3wSEbkIDeqveaM2fYBwoVppOaQtaGYGNGuvOB2z_yy6b-O5gkO-zdyGHFUGDlYL3vekzgdKPRDtViImyK_bJ24Gho84udcM3BxOqLnVmERqPwhhZK1ayc40zQSrNwY0tgDWr7AIMFbEE-Ca9w0QSXc3lWnZmGUx6Yt37diEnQ2PSwBhfCZ1S4iP7S4lYbO63mzf1rLNceBUf0IMDZIEEMVR1TcEcqSsca_XPPKbbg7ajzfjZLsF',
  dishMishkaki:
    'https://lh3.googleusercontent.com/aida/ALJJyrB5NeiUXRPM-_1ZXdRu4RNqVqBnDWdoUoI-k1wzDPswtE40fBbf7KphyvaMExFua6WBNflaArUrtm0vXPbW4oknvHe8FRMBNz3YrlyAuUG31HGQKhgdyKSzN-tDY7tAl4yBwOkOxpbMhlfNfMtY-XKrxzucsejn_KHWMvtfUudOalc2RzA5V_Dx7iQ3yYdAIpeTstSUwGKLUh1hn1905uFB8HqotdNiSVQTlFdCsIksxQaXAZgGzA',
};

export const DAR_AREAS = [
  'Dar es Salaam, Masaki',
  'Dar es Salaam, Oysterbay',
  'Dar es Salaam, Msasani',
  'Dar es Salaam, Mikocheni',
  'Dar es Salaam, Upanga',
  'Dar es Salaam, Kariakoo',
];

export const GALLERY_CATEGORIES: GalleryCategory[] = ['Food', 'Interior', 'Exterior', 'Events'];

export const CRAVING_ICONS: Record<string, { icon: string; tone: 'primary' | 'secondary' }> = {
  'Signature Platters': { icon: 'dinner_dining', tone: 'primary' },
  'Swahili & Coastal': { icon: 'rice_bowl', tone: 'secondary' },
  'Nyama Choma & Grills': { icon: 'outdoor_grill', tone: 'primary' },
  'Biryani & Pilau': { icon: 'skillet', tone: 'secondary' },
  'Burgers & Wraps': { icon: 'lunch_dining', tone: 'primary' },
  'Drinks & Vitafunio': { icon: 'bakery_dining', tone: 'secondary' },
};

export function formatTZS(amount: number): string {
  return `TZS ${Math.round(amount).toLocaleString('en-US')}`;
}

export function isPromotionCurrentlyActive(promo: Promotion, referenceDate?: Date): boolean {
  if (!promo.active) return false;
  const now = referenceDate ?? new Date();
  const today = now.toISOString().slice(0, 10);
  if (promo.startDate && today < promo.startDate.slice(0, 10)) return false;
  if (promo.endDate && today > promo.endDate.slice(0, 10)) return false;
  return true;
}

export function formatWhatsAppUrl(rawPhone: string, message?: string): string {
  let digits = rawPhone.replace(/[^0-9]/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `255${digits.slice(1)}`;
  }
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function extractInstagramInfo(rawUrl: string): {
  isValid: boolean;
  shortcode: string | null;
  embedUrl: string | null;
  permalink: string;
} {
  const trimmed = rawUrl.trim();
  const match = trimmed.match(
    /^https?:\/\/(?:www\.)?(?:instagram\.com|instagr\.am)\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (!match) {
    return {
      isValid: /^https?:\/\/(?:www\.)?(?:instagram\.com|instagr\.am)\//i.test(trimmed),
      shortcode: null,
      embedUrl: null,
      permalink: trimmed,
    };
  }
  const kind = match[1].toLowerCase();
  const shortcode = match[2];
  return {
    isValid: true,
    shortcode,
    embedUrl: `https://www.instagram.com/${kind}/${shortcode}/embed/`,
    permalink: `https://www.instagram.com/${kind}/${shortcode}/`,
  };
}

export async function seedKisiniaToFirestore(adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Kisinia Restaurant Public Settings
  batch.set(doc(db, 'settings', 'platform'), {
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
      'Born from the Swahili tradition of gathering around a generous Kisinia platter, Kisinia Restaurant brings together coastal spice blends, open-flame charcoal grilling, and contemporary East African hospitality. Inside our timber-slatted dining room and lantern-lit courtyard in Masaki, every meal is prepared fresh to order — from tamarind-glazed mishkaki and slow-simmered saffron biryani to freshly caught Indian Ocean red snapper.',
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
    updatedAt: now,
  });

  // 2. Canonical Kisinia Restaurant Operational Document (preserves server order validation)
  batch.set(doc(db, 'restaurants', KISINIA_RESTAURANT_ID), {
    id: KISINIA_RESTAURANT_ID,
    ownerId: adminUid,
    name: 'Kisinia Restaurant',
    slug: 'kisinia-restaurant',
    initials: 'KR',
    cuisine: 'Swahili, Coastal Seafood & Charcoal Grill',
    area: 'Masaki',
    address: 'Plot 42, Haile Selassie Road, Masaki, Dar es Salaam',
    phone: '+255 714 555 019',
    email: 'reservations@kisinia.co.tz',
    openingHours: 'Mon – Sun • 10:00 AM – 11:00 PM',
    description:
      'Signature Kisinia platters, charcoal-grilled Indian Ocean seafood, saffron biryani, and modern East African hospitality.',
    logo: KISINIA_LOGO_URL,
    logoColor: '#38251F',
    coverImage: IMAGES.heroFeast,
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
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'restaurants', KISINIA_RESTAURANT_ID, 'private', 'billing'), {
    ownerId: adminUid,
    businessName: 'Kisinia Restaurant Ltd',
    payoutAccount: 'Vodacom M-Pesa • +255 714 555 019',
    notifySound: true,
    notifySms: true,
    updatedAt: now,
  });

  // 3. Menu Categories
  const categories = [
    {
      id: 'cat-platters',
      name: 'Signature Platters',
      image: IMAGES.specialPlatter,
      description: 'Generous Kisinia sharing platters crafted for family & friends',
      sortOrder: 1,
    },
    {
      id: 'cat-coastal',
      name: 'Swahili & Coastal',
      image: IMAGES.dishSnapperPilau,
      description: 'Charcoal-grilled Indian Ocean snapper and coconut-infused classics',
      sortOrder: 2,
    },
    {
      id: 'cat-grills',
      name: 'Nyama Choma & Grills',
      image: IMAGES.dishNyamaChoma,
      description: 'Smoky mangrove-charcoal ribs, beef mishkaki, and roasted plantains',
      sortOrder: 3,
    },
    {
      id: 'cat-biryani',
      name: 'Biryani & Pilau',
      image: IMAGES.dishChickenBiryani,
      description: 'Aromatic saffron basmati biryani and spiced coastal pilau',
      sortOrder: 4,
    },
    {
      id: 'cat-burgers',
      name: 'Burgers & Wraps',
      image: IMAGES.dishSmashBurger,
      description: 'House smash burgers, grilled wraps, and crispy masala fries',
      sortOrder: 5,
    },
    {
      id: 'cat-drinks',
      name: 'Drinks & Vitafunio',
      image: IMAGES.dishMishkaki,
      description: 'Fresh tropical juices, spiced chai, warm chapati, and bites',
      sortOrder: 6,
    },
  ];

  for (const cat of categories) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      active: true,
    });
    batch.set(doc(db, 'restaurants', KISINIA_RESTAURANT_ID, 'menuCategories', cat.id), {
      id: cat.id,
      restaurantId: KISINIA_RESTAURANT_ID,
      name: cat.name,
      sortOrder: cat.sortOrder,
      active: true,
      createdAt: now,
    });
  }

  // 4. Kisinia Menu Dishes
  const products = [
    {
      id: 'kisinia-grand-platter',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-platters',
      categoryName: 'Signature Platters',
      name: 'The Grand Kisinia Sharing Platter',
      description:
        'Our namesake hammered-copper feast for 3–4: smoky nyama choma ribs, marinated chicken skewers, saffron pilau, golden fried plantains, kachumbari, and mango chili dip.',
      price: 58000,
      image: IMAGES.specialPlatter,
      featured: true,
      popular: true,
      weeklyOrders: 196,
      addOns: [
        { id: 'addon-extra-chapati', name: '4x Warm Layered Chapati', price: 6000 },
        { id: 'addon-tamarind-dip', name: 'House Tamarind & Mango Chili Trio', price: 3500 },
        { id: 'addon-passion-jug', name: '1L Fresh Passion Fruit Juice', price: 12000 },
      ],
    },
    {
      id: 'dish-snapper-pilau',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-coastal',
      categoryName: 'Swahili & Coastal',
      name: 'Grilled Red Snapper & Coconut Pilau',
      description:
        'Whole-fillet Indian Ocean red snapper marinated in lime, ginger, and coastal spices, charcoal-grilled and paired with fragrant coconut pilau and tamarind chutney.',
      price: 26500,
      image: IMAGES.dishSnapperPilau,
      featured: true,
      popular: true,
      weeklyOrders: 154,
      addOns: [
        { id: 'addon-extra-pilau', name: 'Extra Coconut Pilau Rice', price: 4500 },
        { id: 'addon-garlic-prawns', name: 'Grilled Garlic Prawns Skewer', price: 7500 },
        { id: 'addon-pili-pili', name: 'House Spicy Pili-Pili Sauce', price: 1500 },
      ],
    },
    {
      id: 'dish-nyama-choma-platter',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-grills',
      categoryName: 'Nyama Choma & Grills',
      name: 'Kisinia Signature Nyama Choma Ribs',
      description:
        'Slow-marinated prime beef ribs seared over mangrove charcoal, served with roasted ndizi plantains, crispy ugali bites, and fresh tomato-onion kachumbari.',
      price: 24500,
      image: IMAGES.dishNyamaChoma,
      featured: true,
      popular: true,
      weeklyOrders: 142,
      addOns: [
        { id: 'addon-chapati-2', name: '2x Warm Layered Chapati', price: 3000 },
        { id: 'addon-extra-ndizi', name: 'Roasted Plantains (Ndizi Choma)', price: 3500 },
      ],
    },
    {
      id: 'dish-swahili-biryani',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-biryani',
      categoryName: 'Biryani & Pilau',
      name: 'Saffron Swahili Chicken Biryani',
      description:
        'Tender spiced chicken slow-simmered with caramelized shallots, cardamom, saffron-kissed basmati rice, and cooling cucumber mint raita.',
      price: 18500,
      image: IMAGES.dishChickenBiryani,
      featured: true,
      popular: true,
      weeklyOrders: 178,
      addOns: [
        { id: 'addon-boiled-egg', name: 'Spiced Masala Egg', price: 1500 },
        { id: 'addon-raita', name: 'Extra Mint & Cucumber Raita', price: 2000 },
      ],
    },
    {
      id: 'dish-coastal-mishkaki',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-grills',
      categoryName: 'Nyama Choma & Grills',
      name: 'Tamarind Glazed Beef Mishkaki',
      description:
        'Four charcoal-seared tenderloin skewers brushed with house tamarind glaze, served alongside warm flaky chapati and fresh herb salad.',
      price: 16500,
      image: IMAGES.dishMishkaki,
      featured: false,
      popular: true,
      weeklyOrders: 112,
      addOns: [{ id: 'addon-extra-skewer', name: 'Extra Beef Mishkaki Skewer', price: 4500 }],
    },
    {
      id: 'dish-double-masaki-smash',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-burgers',
      categoryName: 'Burgers & Wraps',
      name: 'Kisinia Double Smash Burger',
      description:
        'Two seared beef patties, aged cheddar, caramelized onions, smoky house aioli on toasted brioche with crispy masala-dusted fries.',
      price: 19500,
      image: IMAGES.dishSmashBurger,
      featured: false,
      popular: false,
      weeklyOrders: 88,
      addOns: [
        { id: 'addon-cheese', name: 'Extra Aged Cheddar Slice', price: 2500 },
        { id: 'addon-masala-fries', name: 'Large Masala Fries Upgrade', price: 3500 },
      ],
    },
    {
      id: 'dish-tamarind-passion-cooler',
      restaurantId: KISINIA_RESTAURANT_ID,
      categoryId: 'cat-drinks',
      categoryName: 'Drinks & Vitafunio',
      name: 'Cold-Pressed Passion & Tamarind Refresher Trio',
      description:
        'Chilled freshly pressed Zanzibar passion fruit, spiced ukwaju tamarind cooler, and ginger hibiscus infusion served with warm Swahili vitafunio.',
      price: 11000,
      image: IMAGES.heroFeast,
      featured: false,
      popular: false,
      weeklyOrders: 74,
      addOns: [{ id: 'addon-samosas', name: '3x Crispy Beef Samosas', price: 4500 }],
    },
  ];

  for (const p of products) {
    batch.set(doc(db, 'products', p.id), {
      ...p,
      ownerId: adminUid,
      available: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 5. Special Offers (Current Date Window)
  const today = new Date();
  const startStr = new Date(today.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const endStr = new Date(today.getTime() + 90 * 86400000).toISOString().slice(0, 10);

  batch.set(doc(db, 'promotions', 'promo-kisinia-feast'), {
    id: 'promo-kisinia-feast',
    title: 'Weekend Kisinia Platter Feast for 4',
    badge: 'Chef Special • Save 14%',
    description:
      'Gather your table around our Grand Kisinia Sharing Platter — nyama choma ribs, chicken mishkaki, saffron rice, ndizi, and fresh dips at a special seasonal price.',
    image: IMAGES.specialPlatter,
    restaurantId: KISINIA_RESTAURANT_ID,
    productId: 'kisinia-grand-platter',
    originalPrice: 58000,
    discountedPrice: 49500,
    discountType: 'FIXED_TZS',
    discountValue: 8500,
    active: true,
    startDate: startStr,
    endDate: endStr,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'promotions', 'promo-coastal-lunch'), {
    id: 'promo-coastal-lunch',
    title: 'Coastal Snapper & Pilau Dinner Pairing',
    badge: 'Limited Time • 15% OFF',
    description:
      'Enjoy freshly charcoal-grilled Indian Ocean red snapper with coconut pilau, lime, and house kachumbari every evening.',
    image: IMAGES.heroFeast,
    restaurantId: KISINIA_RESTAURANT_ID,
    productId: 'dish-snapper-pilau',
    originalPrice: 26500,
    discountedPrice: 22500,
    discountType: 'PERCENTAGE',
    discountValue: 15,
    active: true,
    startDate: startStr,
    endDate: endStr,
    createdAt: now,
    updatedAt: now,
  });

  // 6. Categorized Restaurant Gallery
  const galleryItems: Array<{
    id: string;
    title: string;
    category: GalleryCategory;
    image: string;
    sortOrder: number;
  }> = [
    {
      id: 'gal-hero-feast',
      title: 'Coastal Red Snapper, Coconut Pilau & Mishkaki Table Spread',
      category: 'Food',
      image: IMAGES.heroFeast,
      sortOrder: 1,
    },
    {
      id: 'gal-dining-room',
      title: 'Kisinia Main Dining Room with Timber Slats & Blush Banquettes',
      category: 'Interior',
      image: IMAGES.diningInterior,
      sortOrder: 2,
    },
    {
      id: 'gal-evening-courtyard',
      title: 'Lantern-Lit Garden Terrace at Twilight in Masaki',
      category: 'Exterior',
      image: IMAGES.terraceEvening,
      sortOrder: 3,
    },
    {
      id: 'gal-grand-platter',
      title: 'The Grand Kisinia Sharing Platter for Group Celebrations',
      category: 'Events',
      image: IMAGES.specialPlatter,
      sortOrder: 4,
    },
    {
      id: 'gal-biryani',
      title: 'Saffron Swahili Chicken Biryani Prepared Fresh Daily',
      category: 'Food',
      image: IMAGES.dishChickenBiryani,
      sortOrder: 5,
    },
    {
      id: 'gal-nyama-choma',
      title: 'Mangrove-Charcoal Nyama Choma Ribs & Plantains',
      category: 'Food',
      image: IMAGES.dishNyamaChoma,
      sortOrder: 6,
    },
  ];

  for (const item of galleryItems) {
    batch.set(doc(db, 'gallery', item.id), {
      ...item,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 7. Instagram Showcase Posts
  batch.set(doc(db, 'instagramPosts', 'ig-kisinia-showcase'), {
    id: 'ig-kisinia-showcase',
    url: 'https://www.instagram.com/kisiniarestaurant',
    title: 'Follow @kisiniarestaurant for nightly grill flames & coastal specials',
    mediaType: 'POST',
    thumbnailUrl: IMAGES.heroFeast,
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  await batch.commit();
}

export function getKisiniaStarterBundle() {
  const today = new Date();
  const startStr = new Date(today.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const endStr = new Date(today.getTime() + 90 * 86400000).toISOString().slice(0, 10);

  return {
    settings: {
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
        'Born from the Swahili tradition of gathering around a generous Kisinia platter, Kisinia Restaurant brings together coastal spice blends, open-flame charcoal grilling, and contemporary East African hospitality. Inside our timber-slatted dining room and lantern-lit courtyard in Masaki, every meal is prepared fresh to order — from tamarind-glazed mishkaki and slow-simmered saffron biryani to freshly caught Indian Ocean red snapper.',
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
    },
    categories: [
      {
        id: 'cat-platters',
        name: 'Signature Platters',
        image: IMAGES.specialPlatter,
        description: 'Generous Kisinia sharing platters crafted for family & friends',
        active: true,
        sortOrder: 1,
      },
      {
        id: 'cat-coastal',
        name: 'Swahili & Coastal',
        image: IMAGES.dishSnapperPilau,
        description: 'Charcoal-grilled Indian Ocean snapper and coconut-infused classics',
        active: true,
        sortOrder: 2,
      },
      {
        id: 'cat-grills',
        name: 'Nyama Choma & Grills',
        image: IMAGES.dishNyamaChoma,
        description: 'Smoky mangrove-charcoal ribs, beef mishkaki, and roasted plantains',
        active: true,
        sortOrder: 3,
      },
      {
        id: 'cat-biryani',
        name: 'Biryani & Pilau',
        image: IMAGES.dishChickenBiryani,
        description: 'Aromatic saffron basmati biryani and spiced coastal pilau',
        active: true,
        sortOrder: 4,
      },
      {
        id: 'cat-burgers',
        name: 'Burgers & Wraps',
        image: IMAGES.dishSmashBurger,
        description: 'House smash burgers, grilled wraps, and crispy masala fries',
        active: true,
        sortOrder: 5,
      },
      {
        id: 'cat-drinks',
        name: 'Drinks & Vitafunio',
        image: IMAGES.dishMishkaki,
        description: 'Fresh tropical juices, spiced chai, warm chapati, and bites',
        active: true,
        sortOrder: 6,
      },
    ],
    products: [
      {
        id: 'kisinia-grand-platter',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-platters',
        categoryName: 'Signature Platters',
        name: 'The Grand Kisinia Sharing Platter',
        description:
          'Our namesake hammered-copper feast for 3–4: smoky nyama choma ribs, marinated chicken skewers, saffron pilau, golden fried plantains, kachumbari, and mango chili dip.',
        price: 58000,
        image: IMAGES.specialPlatter,
        available: true,
        featured: true,
        popular: true,
        weeklyOrders: 196,
        addOns: [
          { id: 'addon-extra-chapati', name: '4x Warm Layered Chapati', price: 6000 },
          { id: 'addon-tamarind-dip', name: 'House Tamarind & Mango Chili Trio', price: 3500 },
          { id: 'addon-passion-jug', name: '1L Fresh Passion Fruit Juice', price: 12000 },
        ],
      },
      {
        id: 'dish-snapper-pilau',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-coastal',
        categoryName: 'Swahili & Coastal',
        name: 'Grilled Red Snapper & Coconut Pilau',
        description:
          'Whole-fillet Indian Ocean red snapper marinated in lime, ginger, and coastal spices, charcoal-grilled and paired with fragrant coconut pilau and tamarind chutney.',
        price: 26500,
        image: IMAGES.dishSnapperPilau,
        available: true,
        featured: true,
        popular: true,
        weeklyOrders: 154,
        addOns: [
          { id: 'addon-extra-pilau', name: 'Extra Coconut Pilau Rice', price: 4500 },
          { id: 'addon-garlic-prawns', name: 'Grilled Garlic Prawns Skewer', price: 7500 },
          { id: 'addon-pili-pili', name: 'House Spicy Pili-Pili Sauce', price: 1500 },
        ],
      },
      {
        id: 'dish-nyama-choma-platter',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-grills',
        categoryName: 'Nyama Choma & Grills',
        name: 'Kisinia Signature Nyama Choma Ribs',
        description:
          'Slow-marinated prime beef ribs seared over mangrove charcoal, served with roasted ndizi plantains, crispy ugali bites, and fresh tomato-onion kachumbari.',
        price: 24500,
        image: IMAGES.dishNyamaChoma,
        available: true,
        featured: true,
        popular: true,
        weeklyOrders: 142,
        addOns: [
          { id: 'addon-chapati-2', name: '2x Warm Layered Chapati', price: 3000 },
          { id: 'addon-extra-ndizi', name: 'Roasted Plantains (Ndizi Choma)', price: 3500 },
        ],
      },
      {
        id: 'dish-swahili-biryani',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-biryani',
        categoryName: 'Biryani & Pilau',
        name: 'Saffron Swahili Chicken Biryani',
        description:
          'Tender spiced chicken slow-simmered with caramelized shallots, cardamom, saffron-kissed basmati rice, and cooling cucumber mint raita.',
        price: 18500,
        image: IMAGES.dishChickenBiryani,
        available: true,
        featured: true,
        popular: true,
        weeklyOrders: 178,
        addOns: [
          { id: 'addon-boiled-egg', name: 'Spiced Masala Egg', price: 1500 },
          { id: 'addon-raita', name: 'Extra Mint & Cucumber Raita', price: 2000 },
        ],
      },
      {
        id: 'dish-coastal-mishkaki',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-grills',
        categoryName: 'Nyama Choma & Grills',
        name: 'Tamarind Glazed Beef Mishkaki',
        description:
          'Four charcoal-seared tenderloin skewers brushed with house tamarind glaze, served alongside warm flaky chapati and fresh herb salad.',
        price: 16500,
        image: IMAGES.dishMishkaki,
        available: true,
        featured: false,
        popular: true,
        weeklyOrders: 112,
        addOns: [{ id: 'addon-extra-skewer', name: 'Extra Beef Mishkaki Skewer', price: 4500 }],
      },
      {
        id: 'dish-double-masaki-smash',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-burgers',
        categoryName: 'Burgers & Wraps',
        name: 'Kisinia Double Smash Burger',
        description:
          'Two seared beef patties, aged cheddar, caramelized onions, smoky house aioli on toasted brioche with crispy masala-dusted fries.',
        price: 19500,
        image: IMAGES.dishSmashBurger,
        available: true,
        featured: false,
        popular: false,
        weeklyOrders: 88,
        addOns: [
          { id: 'addon-cheese', name: 'Extra Aged Cheddar Slice', price: 2500 },
          { id: 'addon-masala-fries', name: 'Large Masala Fries Upgrade', price: 3500 },
        ],
      },
      {
        id: 'dish-tamarind-passion-cooler',
        restaurantId: KISINIA_RESTAURANT_ID,
        ownerId: 'kisinia-staff',
        categoryId: 'cat-drinks',
        categoryName: 'Drinks & Vitafunio',
        name: 'Cold-Pressed Passion & Tamarind Refresher Trio',
        description:
          'Chilled freshly pressed Zanzibar passion fruit, spiced ukwaju tamarind cooler, and ginger hibiscus infusion served with warm Swahili vitafunio.',
        price: 11000,
        image: IMAGES.heroFeast,
        available: true,
        featured: false,
        popular: false,
        weeklyOrders: 74,
        addOns: [{ id: 'addon-samosas', name: '3x Crispy Beef Samosas', price: 4500 }],
      },
    ],
    promotions: [
      {
        id: 'promo-kisinia-feast',
        title: 'Weekend Kisinia Platter Feast for 4',
        badge: 'Chef Special • Save 14%',
        description:
          'Gather your table around our Grand Kisinia Sharing Platter — nyama choma ribs, chicken mishkaki, saffron rice, ndizi, and fresh dips at a special seasonal price.',
        image: IMAGES.specialPlatter,
        restaurantId: KISINIA_RESTAURANT_ID,
        productId: 'kisinia-grand-platter',
        originalPrice: 58000,
        discountedPrice: 49500,
        discountType: 'FIXED_TZS',
        discountValue: 8500,
        active: true,
        startDate: startStr,
        endDate: endStr,
      },
      {
        id: 'promo-coastal-lunch',
        title: 'Coastal Snapper & Pilau Dinner Pairing',
        badge: 'Limited Time • 15% OFF',
        description:
          'Enjoy freshly charcoal-grilled Indian Ocean red snapper with coconut pilau, lime, and house kachumbari every evening.',
        image: IMAGES.heroFeast,
        restaurantId: KISINIA_RESTAURANT_ID,
        productId: 'dish-snapper-pilau',
        originalPrice: 26500,
        discountedPrice: 22500,
        discountType: 'PERCENTAGE',
        discountValue: 15,
        active: true,
        startDate: startStr,
        endDate: endStr,
      },
    ],
    galleryPhotos: [
      {
        id: 'gal-hero-feast',
        title: 'Coastal Red Snapper, Coconut Pilau & Mishkaki Table Spread',
        category: 'Food',
        image: IMAGES.heroFeast,
        active: true,
        sortOrder: 1,
      },
      {
        id: 'gal-dining-room',
        title: 'Kisinia Main Dining Room with Timber Slats & Blush Banquettes',
        category: 'Interior',
        image: IMAGES.diningInterior,
        active: true,
        sortOrder: 2,
      },
      {
        id: 'gal-evening-courtyard',
        title: 'Lantern-Lit Garden Terrace at Twilight in Masaki',
        category: 'Exterior',
        image: IMAGES.terraceEvening,
        active: true,
        sortOrder: 3,
      },
      {
        id: 'gal-grand-platter',
        title: 'The Grand Kisinia Sharing Platter for Group Celebrations',
        category: 'Events',
        image: IMAGES.specialPlatter,
        active: true,
        sortOrder: 4,
      },
      {
        id: 'gal-biryani',
        title: 'Saffron Swahili Chicken Biryani Prepared Fresh Daily',
        category: 'Food',
        image: IMAGES.dishChickenBiryani,
        active: true,
        sortOrder: 5,
      },
      {
        id: 'gal-nyama-choma',
        title: 'Mangrove-Charcoal Nyama Choma Ribs & Plantains',
        category: 'Food',
        image: IMAGES.dishNyamaChoma,
        active: true,
        sortOrder: 6,
      },
    ],
    instagramPosts: [
      {
        id: 'ig-kisinia-showcase',
        url: 'https://www.instagram.com/kisiniarestaurant',
        title: 'Follow @kisiniarestaurant for nightly grill flames & coastal specials',
        mediaType: 'POST',
        thumbnailUrl: IMAGES.heroFeast,
        active: true,
      },
    ],
  };
}

export const seedMarketplaceToFirestore = seedKisiniaToFirestore;

