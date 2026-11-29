import type { AppLanguage } from '../types';

export interface TranslationBundle {
  nav: {
    home: string;
    menu: string;
    offers: string;
    gallery: string;
    about: string;
    contact: string;
    reserve: string;
    trackOrder: string;
    manage: string;
    logIn: string;
    signUp: string;
    languageLabel: string;
    english: string;
    kiswahili: string;
  };
  footer: {
    home: string;
    menu: string;
    offers: string;
    gallery: string;
    about: string;
    contact: string;
    reserve: string;
    myAccount: string;
    staffPortal: string;
    tagline: string;
  };
  auth: {
    signInTitle: string;
    signUpTitle: string;
    resetTitle: string;
    staffBadge: string;
    staffSignInTitle: string;
    staffNotice: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
    passwordPlaceholder: string;
    pleaseWait: string;
    signIn: string;
    createAccount: string;
    sendResetLink: string;
    or: string;
    continueGoogle: string;
    forgotPassword: string;
    alreadyHaveAccount: string;
  };
  home: {
    openBadge: string;
    closedBadge: string;
    orderNow: string;
    exploreMenu: string;
    reserveTable: string;
    featuredDishes: string;
    featuredSubtitle: string;
    viewFullMenu: string;
    specialOffersTitle: string;
    specialOffersSubtitle: string;
    viewAllOffers: string;
    galleryTitle: string;
    gallerySubtitle: string;
    viewFullGallery: string;
    aboutLabel: string;
    readOurStory: string;
    contactTitle: string;
    contactSubtitle: string;
    getDirections: string;
    addToCart: string;
    unavailable: string;
    dbReady: string;
    dbEmpty: string;
    seedStarter: string;
  };
  menu: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    availableCount: string;
    noMatches: string;
    tryClearing: string;
    unavailable: string;
  };
  offers: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    browseMenu: string;
    validThrough: string;
    orderOffer: string;
    saveBadge: string;
  };
  gallery: {
    title: string;
    subtitle: string;
    all: string;
    emptyPhotos: string;
    instagramTitle: string;
    instagramSubtitle: string;
    openInstagram: string;
  };
  about: {
    eyebrow: string;
    hoursLabel: string;
    locationLabel: string;
    reviewsTitle: string;
    exploreMenu: string;
  };
  contact: {
    title: string;
    subtitle: string;
    addressLabel: string;
    hoursLabel: string;
    phoneLabel: string;
    emailLabel: string;
    socialLabel: string;
    inquiryTitle: string;
    inquirySubtitle: string;
    sendWhatsApp: string;
    sendEmail: string;
  };
  dish: {
    notFound: string;
    browseMenu: string;
    home: string;
    menu: string;
    optionalAddons: string;
    specialInstructions: string;
    instructionsPlaceholder: string;
    addToCart: string;
    unavailable: string;
  };
  cart: {
    emptyTitle: string;
    emptyDesc: string;
    browseMenu: string;
    title: string;
    orderingFrom: string;
    clearCart: string;
    each: string;
    orderSummary: string;
    subtotal: string;
    deliveryFee: string;
    total: string;
    signInToCheckout: string;
    proceedToCheckout: string;
  };
  checkout: {
    signInTitle: string;
    signInDesc: string;
    signInBtn: string;
    emptyTitle: string;
    browseMenu: string;
    title: string;
    deliveryPaymentFor: string;
    fulfillmentLabel: string;
    deliveryOption: string;
    pickupOption: string;
    deliveryInfo: string;
    recipientName: string;
    phone: string;
    streetAddress: string;
    landmark: string;
    kitchenNotes: string;
    paymentMethod: string;
    available: string;
    comingSoon: string;
    comingSoonShort: string;
    orderSummary: string;
    estSubtotal: string;
    totalPayable: string;
    verifiedNote: string;
    submitting: string;
    placeOrder: string;
  };
  tracking: {
    notFound: string;
    viewHistory: string;
    liveTracking: string;
    estReady: string;
    callRestaurant: string;
    cancelOrder: string;
    steps: {
      PENDING: string;
      ACCEPTED: string;
      PREPARING: string;
      READY: string;
      COMPLETED: string;
    };
  };
  account: {
    signInTitle: string;
    signInDesc: string;
    signIn: string;
    createAccount: string;
    openManage: string;
    logOut: string;
    personalDetails: string;
    languagePreference: string;
    languageHint: string;
    fullName: string;
    phone: string;
    saveChanges: string;
    savedAddresses: string;
    noAddresses: string;
    defaultBadge: string;
    setDefault: string;
    addAddress: string;
    orderHistory: string;
    noOrders: string;
    track: string;
    reorder: string;
    myReservations: string;
    noReservations: string;
  };
  manage: {
    portalTitle: string;
    portalSubtitle: string;
    dashboard: string;
    orders: string;
    reservations: string;
    menu: string;
    promotions: string;
    gallery: string;
    settings: string;
    backWebsite: string;
    signIn: string;
    switchAccount: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  en: {
    nav: {
      home: 'Home',
      menu: 'Menu',
      offers: 'Special Offers',
      gallery: 'Gallery',
      about: 'About Us',
      contact: 'Contact Us',
      reserve: 'Make a Reservation',
      trackOrder: 'Track Order',
      manage: 'Manage',
      logIn: 'Log in',
      signUp: 'Sign Up',
      languageLabel: 'Language',
      english: 'English',
      kiswahili: 'Kiswahili',
    },
    footer: {
      home: 'Home',
      menu: 'Menu',
      offers: 'Special Offers',
      gallery: 'Gallery',
      about: 'About Us',
      contact: 'Contact Us',
      reserve: 'Make a Reservation',
      myAccount: 'My Account',
      staffPortal: 'Staff Portal',
      tagline: '© 2026 Kisinia Restaurant',
    },
    auth: {
      signInTitle: 'Sign in to Kisinia',
      signUpTitle: 'Create your Kisinia account',
      resetTitle: 'Reset your password',
      staffBadge: 'Private Kisinia Staff Access',
      staffSignInTitle: 'Kisinia Staff Sign In',
      staffNotice:
        'Staff management access is reserved exclusively for authorized Kisinia Restaurant team accounts.',
      fullName: 'Full name',
      email: 'Email address',
      phone: 'Phone number',
      password: 'Password',
      passwordPlaceholder: 'At least 6 characters',
      pleaseWait: 'Please wait...',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      sendResetLink: 'Send Reset Link',
      or: 'or',
      continueGoogle: 'Continue with Google',
      forgotPassword: 'Forgot password?',
      alreadyHaveAccount: 'Already have an account? Sign in',
    },
    home: {
      openBadge: 'Open Today',
      closedBadge: 'Currently Closed',
      orderNow: 'Order Now',
      exploreMenu: 'Explore Menu',
      reserveTable: 'Make a Reservation',
      featuredDishes: 'Signature & Featured Dishes',
      featuredSubtitle: 'Prepared fresh from our charcoal grill and coastal spice kitchen',
      viewFullMenu: 'View Full Menu',
      specialOffersTitle: 'Current Special Offers',
      specialOffersSubtitle: 'Seasonal platters and limited-time pairings from Kisinia',
      viewAllOffers: 'All Special Offers',
      galleryTitle: 'Inside Kisinia',
      gallerySubtitle: 'A glimpse of our platters, dining room, and evening courtyard',
      viewFullGallery: 'Explore Gallery',
      aboutLabel: 'Our Story',
      readOurStory: 'About Kisinia',
      contactTitle: 'Visit & Contact Kisinia',
      contactSubtitle: 'Dine with us in Masaki or order fresh to your doorstep',
      getDirections: 'Contact & Hours',
      addToCart: '+ Add',
      unavailable: 'Unavailable',
      dbReady: 'Kisinia Restaurant Database Ready',
      dbEmpty:
        'Seed Kisinia Restaurant dishes, categories, special offers, gallery photos, and contact settings into Firestore.',
      seedStarter: 'Seed Kisinia Menu & Gallery',
    },
    menu: {
      title: 'Kisinia Menu',
      subtitle: 'Fresh coastal dishes, shared Kisinia platters, and charcoal grills made to order.',
      searchPlaceholder: 'Search Kisinia dishes...',
      allCategories: 'All Dishes',
      availableCount: 'dishes available',
      noMatches: 'No matching dishes found',
      tryClearing: 'Try clearing your search or selecting another menu category.',
      unavailable: 'Unavailable',
    },
    offers: {
      title: 'Special Offers',
      subtitle: 'Active seasonal offers and featured savings available now at Kisinia Restaurant.',
      emptyTitle: 'No active offers right now',
      emptyDesc: 'Check back soon for new Kisinia platter specials, or browse our full daily menu.',
      browseMenu: 'Browse Full Menu',
      validThrough: 'Valid until',
      orderOffer: 'Order This Dish',
      saveBadge: 'Save',
    },
    gallery: {
      title: 'Kisinia Gallery',
      subtitle: 'Culinary craft, dining ambiance, garden courtyard evenings, and moments from our kitchen.',
      all: 'All',
      emptyPhotos: 'No photographs published in this category yet.',
      instagramTitle: 'From Our Instagram',
      instagramSubtitle: 'Fresh reels, grill moments, and weekend highlights from Kisinia Restaurant.',
      openInstagram: 'Open on Instagram',
    },
    about: {
      eyebrow: 'About Kisinia Restaurant',
      hoursLabel: 'Opening Hours',
      locationLabel: 'Location',
      reviewsTitle: 'Guest Reviews',
      exploreMenu: 'Explore Our Menu',
    },
    contact: {
      title: 'Contact & Visit Us',
      subtitle: 'Reserve a table, ask about private platters, or reach our kitchen team directly.',
      addressLabel: 'Restaurant Address',
      hoursLabel: 'Opening Hours',
      phoneLabel: 'Phone & Reservations',
      emailLabel: 'Email',
      socialLabel: 'Follow Kisinia',
      inquiryTitle: 'Send a Direct Message',
      inquirySubtitle: 'Reach our front-of-house team directly via WhatsApp or email for group tables and catering.',
      sendWhatsApp: 'Message on WhatsApp',
      sendEmail: 'Send Email',
    },
    dish: {
      notFound: 'Dish not found',
      browseMenu: 'Browse Kisinia Menu',
      home: 'Home',
      menu: 'Menu',
      optionalAddons: 'Optional Extras & Add-ons',
      specialInstructions: 'Special Instructions (optional)',
      instructionsPlaceholder: 'e.g. Medium spice, pack chili sauce separately...',
      addToCart: 'Add to Cart',
      unavailable: 'Currently Unavailable',
    },
    cart: {
      emptyTitle: 'Your Kisinia cart is empty',
      emptyDesc: 'Explore our signature platters, grilled seafood, and Swahili classics to start your order.',
      browseMenu: 'Explore Menu',
      title: 'Your Order Cart',
      orderingFrom: 'Prepared fresh by',
      clearCart: 'Clear Cart',
      each: 'each',
      orderSummary: 'Order Summary',
      subtotal: 'Subtotal',
      deliveryFee: 'Delivery Fee',
      total: 'Total',
      signInToCheckout: 'Sign in to Checkout',
      proceedToCheckout: 'Proceed to Checkout',
    },
    checkout: {
      signInTitle: 'Sign in to complete your order',
      signInDesc: 'Your order and delivery address are saved safely under your Kisinia account.',
      signInBtn: 'Sign In / Create Account',
      emptyTitle: 'No items to check out',
      browseMenu: 'Browse Kisinia Menu',
      title: 'Checkout',
      deliveryPaymentFor: 'Freshly prepared by',
      fulfillmentLabel: 'Order Fulfillment',
      deliveryOption: 'Delivery to Address',
      pickupOption: 'Pickup at Kisinia',
      deliveryInfo: 'Customer & Delivery Details',
      recipientName: 'Recipient Name',
      phone: 'Phone Number',
      streetAddress: 'Street / Plot / Neighborhood',
      landmark: 'Gate / Landmark Instructions',
      kitchenNotes: 'Kitchen Order Notes',
      paymentMethod: 'Payment Method',
      available: 'Available',
      comingSoon: 'Coming Soon',
      comingSoonShort: 'Coming soon — online payment API not connected yet',
      orderSummary: 'Order Summary',
      estSubtotal: 'Subtotal',
      totalPayable: 'Total Payable',
      verifiedNote:
        'Prices, availability, and totals are verified securely against Kisinia Restaurant menu records on submission.',
      submitting: 'Placing Your Order...',
      placeOrder: 'Place Order',
    },
    tracking: {
      notFound: 'Order not found',
      viewHistory: 'View Order History',
      liveTracking: 'Live Order Tracking',
      estReady: 'Est. ready by',
      callRestaurant: 'Call Kisinia',
      cancelOrder: 'Cancel Order',
      steps: {
        PENDING: 'Order placed',
        ACCEPTED: 'Kitchen accepted',
        PREPARING: 'Preparing meal',
        READY: 'Ready for handoff',
        COMPLETED: 'Completed',
      },
    },
    account: {
      signInTitle: 'Sign in to view your account',
      signInDesc: 'Manage your delivery addresses, profile photo, language, and Kisinia order history.',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      openManage: 'Open Kisinia Management',
      logOut: 'Log out',
      personalDetails: 'Personal Details & Avatar',
      languagePreference: 'Website Language',
      languageHint: 'Choose your preferred language for Kisinia Restaurant.',
      fullName: 'Full Name',
      phone: 'Phone Number',
      saveChanges: 'Save Changes',
      savedAddresses: 'Saved Addresses',
      noAddresses: 'No saved addresses yet. Add your delivery location below.',
      defaultBadge: 'Default',
      setDefault: 'Set default',
      addAddress: '+ Add Address',
      orderHistory: 'Order History',
      noOrders: "You haven't placed any orders yet.",
      track: 'Track',
      reorder: 'Reorder',
      myReservations: 'My Table Reservations',
      noReservations: "You haven't submitted any table reservations yet.",
    },
    manage: {
      portalTitle: 'Kisinia Staff Management',
      portalSubtitle:
        'Private management area for authorized Kisinia Restaurant staff to manage orders, menu items, promotions, gallery, and restaurant details.',
      dashboard: 'Dashboard',
      orders: 'Orders',
      reservations: 'Reservations',
      menu: 'Menu',
      promotions: 'Promotions',
      gallery: 'Gallery',
      settings: 'Settings',
      backWebsite: 'Back to Website',
      signIn: 'Staff Sign In',
      switchAccount: 'Switch Account',
    },
  },
  sw: {
    nav: {
      home: 'Nyumbani',
      menu: 'Menyu',
      offers: 'Ofa Maalum',
      gallery: 'Matunzio',
      about: 'Kuhusu Sisi',
      contact: 'Wasiliana Nasi',
      reserve: 'Weka Nafasi ya Meza',
      trackOrder: 'Fuatilia Oda',
      manage: 'Usimamizi',
      logIn: 'Ingia',
      signUp: 'Jisajili',
      languageLabel: 'Lugha',
      english: 'English',
      kiswahili: 'Kiswahili',
    },
    footer: {
      home: 'Nyumbani',
      menu: 'Menyu',
      offers: 'Ofa Maalum',
      gallery: 'Matunzio',
      about: 'Kuhusu Sisi',
      contact: 'Wasiliana Nasi',
      reserve: 'Weka Nafasi ya Meza',
      myAccount: 'Akaunti Yangu',
      staffPortal: 'Eneo la Wafanyakazi',
      tagline: '© 2026 Kisinia Restaurant',
    },
    auth: {
      signInTitle: 'Ingia Kisinia Restaurant',
      signUpTitle: 'Fungua akaunti yako ya Kisinia',
      resetTitle: 'Badilisha nenosiri lako',
      staffBadge: 'Ufikiaji wa Wafanyakazi wa Kisinia',
      staffSignInTitle: 'Ingia kama Mfanyakazi wa Kisinia',
      staffNotice:
        'Eneo hili la usimamizi limetengwa kwa wafanyakazi walioidhinishwa wa Kisinia Restaurant pekee.',
      fullName: 'Jina kamili',
      email: 'Barua pepe',
      phone: 'Namba ya simu',
      password: 'Nenosiri',
      passwordPlaceholder: 'Angalau herufi 6',
      pleaseWait: 'Tafadhali subiri...',
      signIn: 'Ingia',
      createAccount: 'Fungua Akaunti',
      sendResetLink: 'Tuma Kiungo cha Kubadilisha',
      or: 'au',
      continueGoogle: 'Endelea na Google',
      forgotPassword: 'Umesahau nenosiri?',
      alreadyHaveAccount: 'Tayari una akaunti? Ingia',
    },
    home: {
      openBadge: 'Wazi Leo',
      closedBadge: 'Imefungwa Kwa Sasa',
      orderNow: 'Agiza Sasa',
      exploreMenu: 'Tazama Menyu',
      reserveTable: 'Weka Nafasi ya Meza',
      featuredDishes: 'Vyakula Maalum vya Kisinia',
      featuredSubtitle: 'Vinaandaliwa vibichi kwenye jiko letu la mkaa na viungo vya pwani',
      viewFullMenu: 'Menyu Kamili',
      specialOffersTitle: 'Ofa Maalum za Sasa',
      specialOffersSubtitle: 'Sinia za msimu na ofa za muda mfupi kutoka Kisinia',
      viewAllOffers: 'Ofa Zote',
      galleryTitle: 'Ndani ya Kisinia',
      gallerySubtitle: 'Picha za vyakula vyetu, ukumbi wa kulia, na bustani ya jioni',
      viewFullGallery: 'Fungua Matunzio',
      aboutLabel: 'Hadithi Yetu',
      readOurStory: 'Kuhusu Kisinia',
      contactTitle: 'Tembelea & Wasiliana na Kisinia',
      contactSubtitle: 'Karibu kula nasi Masaki au agiza chakula kikufikie nyumbani',
      getDirections: 'Mawasiliano & Saa',
      addToCart: '+ Ongeza',
      unavailable: 'Haipatikani',
      dbReady: 'Hifadhidata ya Kisinia Iko Tayari',
      dbEmpty:
        'Weka menyu ya awali ya Kisinia Restaurant, ofa maalum, matunzio ya picha, na taarifa za mawasiliano kwenye Firestore.',
      seedStarter: 'Weka Data ya Awali ya Kisinia',
    },
    menu: {
      title: 'Menyu ya Kisinia',
      subtitle: 'Vyakula vya pwani, sinia za kushirikiana, na nyama choma moto zinazoandaliwa kwa oda.',
      searchPlaceholder: 'Tafuta chakula cha Kisinia...',
      allCategories: 'Vyakula Vyote',
      availableCount: 'vyakula vinapatikana',
      noMatches: 'Hakuna chakula kilichopatikana',
      tryClearing: 'Jaribu kuondoa neno ulilotafuta au chagua kategoria nyingine.',
      unavailable: 'Haipatikani',
    },
    offers: {
      title: 'Ofa Maalum',
      subtitle: 'Ofa zinazoendelea sasa hivi katika Kisinia Restaurant.',
      emptyTitle: 'Hakuna ofa zinazoendelea kwa sasa',
      emptyDesc: 'Rudi hivi karibuni kwa ofa mpya, au tazama menyu yetu kamili.',
      browseMenu: 'Tazama Menyu Kamili',
      validThrough: 'Halali hadi',
      orderOffer: 'Agiza Ofa Hii',
      saveBadge: 'Okoa',
    },
    gallery: {
      title: 'Matunzio ya Kisinia',
      subtitle: 'Ubunifu wa upishi, mandhari ya ukumbi, bustani ya jioni, na matukio yetu.',
      all: 'Zote',
      emptyPhotos: 'Bado hakuna picha katika kategoria hii.',
      instagramTitle: 'Kutoka Instagram Yetu',
      instagramSubtitle: 'Video fupi na picha mpya kutoka jikoni Kisinia Restaurant.',
      openInstagram: 'Fungua Instagram',
    },
    about: {
      eyebrow: 'Kuhusu Kisinia Restaurant',
      hoursLabel: 'Saa za Kufungua',
      locationLabel: 'Mahali',
      reviewsTitle: 'Maoni ya Wageni',
      exploreMenu: 'Tazama Menyu Yetu',
    },
    contact: {
      title: 'Wasiliana & Tutembelee',
      subtitle: 'Weka nafasi ya meza, uliza kuhusu sinia za sherehe, au wasiliana na timu yetu moja kwa moja.',
      addressLabel: 'Anwani ya Mgahawa',
      hoursLabel: 'Saa za Kufungua',
      phoneLabel: 'Simu & Uhifadhi',
      emailLabel: 'Barua pepe',
      socialLabel: 'Tufuate Kisinia',
      inquiryTitle: 'Tuma Ujumbe Moja kwa Moja',
      inquirySubtitle: 'Wasiliana na timu yetu kupitia WhatsApp au barua pepe kwa uhifadhi wa meza na sherehe.',
      sendWhatsApp: 'Tuma Ujumbe WhatsApp',
      sendEmail: 'Tuma Barua Pepe',
    },
    dish: {
      notFound: 'Chakula hakijapatikana',
      browseMenu: 'Tazama Menyu ya Kisinia',
      home: 'Nyumbani',
      menu: 'Menyu',
      optionalAddons: 'Viongezeo vya Hiari',
      specialInstructions: 'Maelekezo Maalum (hiari)',
      instructionsPlaceholder: 'mf. Pilipili kiasi, fungasha mchuzi pembeni...',
      addToCart: 'Ongeza Kwenye Kikapu',
      unavailable: 'Hakipatikani kwa Sasa',
    },
    cart: {
      emptyTitle: 'Kikapu chako kiko tupu',
      emptyDesc: 'Gundua sinia zetu maalum, samaki wa kuchoma, na vyakula vya pwani kuanza oda yako.',
      browseMenu: 'Tazama Menyu',
      title: 'Kikapu Chako cha Oda',
      orderingFrom: 'Inaandaliwa na',
      clearCart: 'Futa Kikapu',
      each: 'kila kimoja',
      orderSummary: 'Muhtasari wa Oda',
      subtotal: 'Jumla Ndogo',
      deliveryFee: 'Ada ya Uwasilishaji',
      total: 'Jumla',
      signInToCheckout: 'Ingia Ili Kukamilisha',
      proceedToCheckout: 'Endelea Kulipa',
    },
    checkout: {
      signInTitle: 'Ingia ili kukamilisha oda yako',
      signInDesc: 'Oda na anwani yako zinalindwa chini ya akaunti yako ya Kisinia.',
      signInBtn: 'Ingia / Fungua Akaunti',
      emptyTitle: 'Hakuna bidhaa za kulipia',
      browseMenu: 'Tazama Menyu ya Kisinia',
      title: 'Malipo na Uwasilishaji',
      deliveryPaymentFor: 'Inaandaliwa na',
      fulfillmentLabel: 'Jinsi ya Kupokea Oda',
      deliveryOption: 'Letewe Anwani Yako',
      pickupOption: 'Chukua Kisinia Restaurant',
      deliveryInfo: 'Taarifa za Mteja na Uwasilishaji',
      recipientName: 'Jina la Mpokeaji',
      phone: 'Namba ya Simu',
      streetAddress: 'Mtaa / Kiwanja / Eneo',
      landmark: 'Maelekezo ya Geti / Alama',
      kitchenNotes: 'Maelezo kwa Jiko',
      paymentMethod: 'Njia ya Malipo',
      available: 'Inapatikana',
      comingSoon: 'Inakuja Hivi Karibuni',
      comingSoonShort: 'Inakuja hivi karibuni — API ya malipo ya mtandaoni haijaunganishwa bado',
      orderSummary: 'Muhtasari wa Oda',
      estSubtotal: 'Jumla Ndogo',
      totalPayable: 'Jumla ya Kulipa',
      verifiedNote:
        'Bei na upatikanaji vinathibitishwa kwa usalama dhidi ya menyu ya Kisinia Restaurant.',
      submitting: 'Inatuma Oda Yako...',
      placeOrder: 'Tuma Oda',
    },
    tracking: {
      notFound: 'Oda haijapatikana',
      viewHistory: 'Tazama Historia ya Oda',
      liveTracking: 'Ufuatiliaji wa Oda Moja kwa Moja',
      estReady: 'Muda wa kuwa tayari:',
      callRestaurant: 'Piga Simu Kisinia',
      cancelOrder: 'Ghairi Oda',
      steps: {
        PENDING: 'Oda imetumwa',
        ACCEPTED: 'Jiko limekubali',
        PREPARING: 'Chakula kinaandaliwa',
        READY: 'Tayari kukabidhiwa',
        COMPLETED: 'Imekamilika',
      },
    },
    account: {
      signInTitle: 'Ingia kuona akaunti yako',
      signInDesc: 'Simamia anwani zako, picha ya wasifu, lugha, na historia ya oda za Kisinia.',
      signIn: 'Ingia',
      createAccount: 'Fungua Akaunti',
      openManage: 'Fungua Usimamizi wa Kisinia',
      logOut: 'Toka',
      personalDetails: 'Taarifa Binafsi na Picha',
      languagePreference: 'Lugha ya Tovuti',
      languageHint: 'Chagua lugha unayopendelea kwa Kisinia Restaurant.',
      fullName: 'Jina Kamili',
      phone: 'Namba ya Simu',
      saveChanges: 'Hifadhi Mabadiliko',
      savedAddresses: 'Anwani Zilizohifadhiwa',
      noAddresses: 'Hakuna anwani bado. Ongeza eneo lako hapa chini.',
      defaultBadge: 'Msingi',
      setDefault: 'Weka kama msingi',
      addAddress: '+ Ongeza Anwani',
      orderHistory: 'Historia ya Oda',
      noOrders: 'Bado hujaagiza chakula chochote.',
      track: 'Fuatilia',
      reorder: 'Agiza Tena',
      myReservations: 'Uhifadhi Wangu wa Meza',
      noReservations: 'Bado hujaomba nafasi yoyote ya meza.',
    },
    manage: {
      portalTitle: 'Usimamizi wa Kisinia Restaurant',
      portalSubtitle:
        'Eneo la siri kwa wafanyakazi wa Kisinia kusimamia oda, menyu, ofa maalum, matunzio ya picha, na mipangilio ya mgahawa.',
      dashboard: 'Dashibodi',
      orders: 'Oda',
      reservations: 'Uhifadhi wa Meza',
      menu: 'Menyu',
      promotions: 'Ofa Maalum',
      gallery: 'Matunzio',
      settings: 'Mipangilio',
      backWebsite: 'Rudi Tovutini',
      signIn: 'Ingia kama Mfanyakazi',
      switchAccount: 'Badilisha Akaunti',
    },
  },
};
