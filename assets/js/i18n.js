// ============================================================
// Bilingual text dictionary (Bangla / English)
// ============================================================

const DICT = {
  en: {
    // nav + common
    home: 'Home', shop: 'Shop', cart: 'Cart', account: 'My Account', admin: 'Admin',
    login: 'Sign in', logout: 'Sign out', search: 'Search', all: 'All',
    addToCart: 'Add to cart', buyNow: 'Buy now', viewDetails: 'View details',
    price: 'Price', inStock: 'In stock', outOfStock: 'Out of stock',
    loading: 'Loading…', save: 'Save', cancel: 'Cancel', close: 'Close',
    copy: 'Copy', copied: 'Copied!', status: 'Status', date: 'Date',
    total: 'Total', subtotal: 'Subtotal', discount: 'Discount', quantity: 'Qty',
    remove: 'Remove', continueShopping: 'Continue shopping', checkout: 'Checkout',
    orderNow: 'Place order', backToShop: 'Back to shop', lang: 'বাংলা',
    setupNeeded: 'Backend setup required. Add your Supabase keys in assets/js/config.js.',
    optional: 'Optional', required: 'Required', note: 'Note', yes: 'Yes', no: 'No',
    delete: 'Delete', edit: 'Edit', confirmDelete: 'Are you sure?',
    // home
    heroBadge: 'Instant digital delivery',
    heroTitle: 'Digital goods, delivered fast & securely',
    heroSub: 'Discord Nitro, gaming accounts, gift cards and software — verified stock, instant delivery after payment confirmation.',
    heroCta: 'Browse products', heroCta2: 'How it works',
    trust1: 'Verified stock', trust1d: 'Every key checked before it goes live',
    trust2: 'Fast delivery', trust2d: 'Keys appear in your account instantly',
    trust3: 'Local payments', trust3d: 'bKash, Nagad, Rocket, LTC & USDT',
    featured: 'Featured products', featuredSub: 'Hand-picked best sellers for you',
    categories: 'Shop by category', categoriesSub: 'Find exactly what you need',
    viewAll: 'View all', latest: 'Recently added',
    howTitle: 'How it works', how1: 'Choose your product', how1d: 'Browse the catalog and add items to your cart.',
    how2: 'Pay & submit TXID', how2d: 'Pay with bKash, Nagad, Rocket, LTC or USDT and submit your transaction ID.',
    how3: 'Receive your keys', how3d: 'We verify the payment and deliver your keys to your account.',
    ctaTitle: 'Ready to get started?', ctaSub: 'Create a free account and grab your favorite digital goods today.',
    // shop
    shopTitle: 'All products', shopSub: 'Browse our full catalog of verified digital goods',
    searchPlaceholder: 'Search products…', sort: 'Sort by', sortNew: 'Newest',
    sortLow: 'Price: low to high', sortHigh: 'Price: high to low',
    results: 'products found', noResults: 'No products found. Try a different search.',
    filterCategory: 'Category', clearFilters: 'Clear filters',
    // product
    notFound: 'Product not found', description: 'Description', deliveryInfo: 'Delivery information',
    deliveryText: 'After payment confirmation, the key is added to your account automatically. No manual contact needed.',
    related: 'You may also like', stock: 'available', minOrder: 'per order',
    // cart
    cartTitle: 'Your cart', cartEmpty: 'Your cart is empty',
    cartEmptySub: 'Browse the shop and add something you like.', summary: 'Order summary',
    items: 'items', clear: 'Clear cart', proceed: 'Proceed to checkout',
    shippingNote: 'Digital delivery — no shipping fee.',
    // checkout
    checkoutTitle: 'Checkout', loginRequired: 'Please sign in to place an order.',
    contactInfo: 'Contact information', paymentMethod: 'Payment method',
    txid: 'Transaction ID', txidPlaceholder: 'Enter the TXID from your payment',
    coupon: 'Coupon code', couponPlaceholder: 'Have a coupon?', apply: 'Apply',
    paymentInfo: 'Payment details', copyAddress: 'Copy',
    orderNote: 'Submit your order with the TXID. Our team verifies it and delivers your keys to My Account.',
    fullName: 'Full name', email: 'Email address', password: 'Password',
    placeOrderNote: 'By placing an order you agree to our verification process.',
    processing: 'Placing order…', invalidCart: 'Your cart is empty.',
    // login
    loginTitle: 'Welcome back', loginSub: 'Sign in to your Vortexia account',
    signIn: 'Sign in', signUp: 'Create account', haveAccount: 'Already have an account?',
    noAccount: "Don't have an account?", checkEmail: 'Check your email to confirm your account.',
    loginFailed: 'Invalid email or password.', name: 'Full name',
    // account
    accountTitle: 'My account', orders: 'Orders', keys: 'My keys', profile: 'Profile',
    noOrders: 'No orders yet.', noKeys: 'No delivered keys yet.',
    orderId: 'Order', payment: 'Payment', statusPending: 'Pending verification',
    statusPaid: 'Completed', statusRejected: 'Rejected',
    viewKeys: 'View keys', hideKeys: 'Hide keys', welcome: 'Welcome',
    copyKey: 'Copy key', copyAll: 'Copy all',
    // admin
    adminTitle: 'Admin panel', dashboard: 'Overview', products: 'Products',
    quickAdd: 'Quick add product', priceHint: 'Set any price you like', added: 'Product added',
    stock: 'Stock keys', ordersAdmin: 'Orders', coupons: 'Coupons',
    settings: 'Settings', users: 'Users', revenue: 'Revenue',
    pendingOrders: 'Pending orders', totalOrders: 'Total orders', activeProducts: 'Active products',
    addProduct: 'Add product', editProduct: 'Edit product', nameBn: 'Name (Bangla)',
    nameEn: 'Name (English)', descBn: 'Description (Bangla)', descEn: 'Description (English)',
    category: 'Category', imageUrl: 'Image URL', uploadImage: 'Upload image',
    uploading: 'Uploading…', chooseImage: 'Choose image', imagePreview: 'Preview',
    badge: 'Badge', active: 'Active',
    saveProduct: 'Save product', addStock: 'Add stock', stockKeys: 'Stock keys',
    keysPlaceholder: 'One key per line', bulkAdd: 'Add keys', approve: 'Approve & deliver',
    reject: 'Reject', noOrdersAdmin: 'No orders to show.',
    couponCode: 'Code', discountPct: 'Discount %', expires: 'Expires', addCoupon: 'Add coupon',
    paymentSettings: 'Payment details', saved: 'Saved successfully',
    // wallet
    wallet: 'Wallet', balance: 'Balance', topup: 'Add money', transactions: 'Transactions',
    amount: 'Amount', approveTopup: 'Approve', rejectTopup: 'Reject',
    adjustBalance: 'Adjust balance', insufficientBalance: 'Insufficient wallet balance',
    payWithWallet: 'Pay with wallet', walletBalance: 'Wallet balance',
    topupNote: 'Submit your payment TXID. Admin will credit your wallet after verification.',
    noTransactions: 'No transactions yet.', user: 'User', reason: 'Note', type: 'Type',
    // reviews
    reviews: 'Reviews', rating: 'Rating', yourRating: 'Your rating',
    writeReview: 'Write a review', submitReview: 'Submit review',
    verifiedBuyer: 'Verified buyer', noReviews: 'No reviews yet.',
    pendingReview: 'Awaiting approval', approved: 'Approved',
    // banners
    banners: 'Home banners', addBanner: 'Add banner', editBanner: 'Edit banner',
    titleBn: 'Title (Bangla)', titleEn: 'Title (English)',
    subtitleBn: 'Subtitle (Bangla)', subtitleEn: 'Subtitle (English)',
    ctaText: 'Button text', ctaLink: 'Button link', bannerImage: 'Banner image',
    showBanner: 'Show', hideBanner: 'Hide', closeBanner: 'Close', offer: 'Offer',
    needAdmin: 'Admin access required.', accessDenied: 'You do not have admin access.',
    stockCount: 'Available', delivered: 'Delivered', notDelivered: 'Not delivered yet',
    orderItems: 'Items', markPaid: 'Approve', copyTxid: 'TXID',
    // footer
    aboutText: 'Vortexia Store is a digital marketplace for Nitro, accounts, gift cards and software with fast, verified delivery.',
    quickLinks: 'Quick links', support: 'Support', contact: 'Contact',
    copyright: 'All rights reserved.', disclaimer: 'Digital products only. Please read product descriptions before ordering.',
  },
  bn: {
    home: 'হোম', shop: 'শপ', cart: 'কার্ট', account: 'আমার অ্যাকাউন্ট', admin: 'অ্যাডমিন',
    login: 'সাইন ইন', logout: 'লগ আউট', search: 'খুঁজুন', all: 'সব',
    addToCart: 'কার্টে যোগ করুন', buyNow: 'এখন কিনুন', viewDetails: 'বিস্তারিত দেখুন',
    price: 'মূল্য', inStock: 'স্টকে আছে', outOfStock: 'স্টক নেই',
    loading: 'লোড হচ্ছে…', save: 'সংরক্ষণ', cancel: 'বাতিল', close: 'বন্ধ',
    copy: 'কপি', copied: 'কপি হয়েছে!', status: 'স্ট্যাটাস', date: 'তারিখ',
    total: 'মোট', subtotal: 'সাবটোটাল', discount: 'ছাড়', quantity: 'পরিমাণ',
    remove: 'সরান', continueShopping: 'কেনাকাটা চালিয়ে যান', checkout: 'চেকআউট',
    orderNow: 'অর্ডার দিন', backToShop: 'শপে ফিরে যান', lang: 'English',
    setupNeeded: 'ব্যাকএন্ড সেটআপ প্রয়োজন। assets/js/config.js ফাইলে Supabase key যোগ করুন।',
    optional: 'ঐচ্ছিক', required: 'আবশ্যক', note: 'খবর', yes: 'হ্যাঁ', no: 'না',
    delete: 'মুছুন', edit: 'সম্পাদনা', confirmDelete: 'আপনি কি নিশ্চিত?',
    heroBadge: 'তাৎক্ষণিক ডিজিটাল ডেলিভারি',
    heroTitle: 'ডিজিটাল পণ্য — দ্রুত ও নিরাপদ ডেলিভারি',
    heroSub: 'ডিসকর্ড নাইট্রো, গেমিং অ্যাকাউন্ট, গিফট কার্ড ও সফটওয়্যার — যাচাইকৃত স্টক, পেমেন্ট কনফার্মেশনের পর তাৎক্ষণিক ডেলিভারি।',
    heroCta: 'পণ্য দেখুন', heroCta2: 'কীভাবে কাজ করে',
    trust1: 'যাচাইকৃত স্টক', trust1d: 'প্রতিটি কী প্রকাশের আগে চেক করা হয়',
    trust2: 'দ্রুত ডেলিভারি', trust2d: 'কীগুলো স্বয়ংক্রিয়ভাবে আপনার অ্যাকাউন্টে যোগ হয়',
    trust3: 'লোকাল পেমেন্ট', trust3d: 'বিকাশ, নগদ, রকেট, LTC ও USDT',
    featured: 'জনপ্রিয় পণ্য', featuredSub: 'আপনার জন্য বেছে নেওয়া বেস্ট সেলার',
    categories: 'ক্যাটাগরি অনুযায়ী', categoriesSub: 'আপনার প্রয়োজনীয় পণ্য খুঁজে নিন',
    viewAll: 'সব দেখুন', latest: 'নতুন যোগ করা',
    howTitle: 'কীভাবে কাজ করে', how1: 'পণ্য বেছে নিন', how1d: 'ক্যাটালগ ব্রাউজ করে কার্টে পণ্য যোগ করুন।',
    how2: 'পেমেন্ট ও TXID দিন', how2d: 'বিকাশ, নগদ, রকেট, LTC বা USDT দিয়ে পেমেন্ট করে ট্রানজেশন আইডি জমা দিন।',
    how3: 'কী পান', how3d: 'আমরা পেমেন্ট যাচাই করে কীগুলো আপনার অ্যাকাউন্টে ডেলিভারি করি।',
    ctaTitle: 'শুরু করতে প্রস্তুত?', ctaSub: 'ফ্রি অ্যাকাউন্ট তৈরি করে আজই আপনার পছন্দের ডিজিটাল পণ্য নিন।',
    shopTitle: 'সমস্ত পণ্য', shopSub: 'যাচাইকৃত ডিজিটাল পণ্যের সম্পূর্ণ ক্যাটালগ',
    searchPlaceholder: 'পণ্য খুঁজুন…', sort: 'সাজান', sortNew: 'নতুন',
    sortLow: 'মূল্য: কম থেকে বেশি', sortHigh: 'মূল্য: বেশি থেকে কম',
    results: 'টি পণ্য পাওয়া গেছে', noResults: 'কোনো পণ্য পাওয়া যায়নি। অন্য কীওয়ার্ড চেষ্টা করুন।',
    filterCategory: 'ক্যাটাগরি', clearFilters: 'ফিল্টার সাফ করুন',
    notFound: 'পণ্য পাওয়া যায়নি', description: 'বিবরণ', deliveryInfo: 'ডেলিভারি তথ্য',
    deliveryText: 'পেমেন্ট কনফার্মেশনের পর কী স্বয়ংক্রিয়ভাবে আপনার অ্যাকাউন্টে যোগ হয়। কোনো ম্যানুয়াল যোগাযোগ লাগবে না।',
    related: 'আপনারও পছন্দ হতে পারে', stock: 'টি স্টকে আছে', minOrder: 'প্রতি অর্ডারে',
    cartTitle: 'আপনার কার্ট', cartEmpty: 'আপনার কার্ট খালি',
    cartEmptySub: 'শপ ব্রাউজ করে কিছু পণ্য যোগ করুন।', summary: 'অর্ডার সারাংশ',
    items: 'টি পণ্য', clear: 'কার্ট সাফ করুন', proceed: 'চেকআউটে যান',
    shippingNote: 'ডিজিটাল ডেলিভারি — কোনো শিপিং ফি নেই।',
    checkoutTitle: 'চেকআউট', loginRequired: 'অর্ডার দিতে প্রথমে সাইন ইন করুন।',
    contactInfo: 'যোগাযোগের তথ্য', paymentMethod: 'পেমেন্ট পদ্ধতি',
    txid: 'ট্রানজেশন আইডি', txidPlaceholder: 'আপনার পেমেন্টের TXID লিখুন',
    coupon: 'কুপন কোড', couponPlaceholder: 'কুপন আছে?', apply: 'প্রয়োগ',
    paymentInfo: 'পেমেন্ট বিশদ', copyAddress: 'কপি',
    orderNote: 'TXID সহ অর্ডার জমা দিন। আমাদের দল যাচাই করে কীগুলো আমার অ্যাকাউন্টে ডেলিভারি করবে।',
    fullName: 'পূর্ণ নাম', email: 'ইমেইল', password: 'পাসওয়ার্ড',
    placeOrderNote: 'অর্ডার দিয়ে আপনি আমাদের যাচাই প্রক্রিয়ায় সম্মত হচ্ছেন।',
    processing: 'অর্ডার দেওয়া হচ্ছে…', invalidCart: 'আপনার কার্ট খালি।',
    loginTitle: 'আবার স্বাগতম', loginSub: 'আপনার Vortexia অ্যাকাউন্টে সাইন ইন করুন',
    signIn: 'সাইন ইন', signUp: 'অ্যাকাউন্ট তৈরি করুন', haveAccount: 'ইতিমধ্যে অ্যাকাউন্ট আছে?',
    noAccount: 'অ্যাকাউন্ট নেই?', checkEmail: 'অ্যাকাউন্ট কনফার্ম করতে আপনার ইমেইল চেক করুন।',
    emailVerified: 'ইমেইল যাচাই হয়েছে — স্বাগতম!', resendEmail: 'আবার ইমেইল পাঠান', emailSent: 'ভেরিফিকেশন ইমেইল আবার পাঠানো হয়েছে।',
    loginFailed: 'ইমেইল বা পাসওয়ার্ড ভুল।', name: 'পূর্ণ নাম',
    accountTitle: 'আমার অ্যাকাউন্ট', orders: 'অর্ডার', keys: 'আমার কী', profile: 'প্রোফাইল',
    noOrders: 'এখনো কোনো অর্ডার নেই।', noKeys: 'এখনো কোনো কী ডেলিভারি হয়নি।',
    orderId: 'অর্ডার', payment: 'পেমেন্ট', statusPending: 'যাচাই অপেক্ষায়',
    statusPaid: 'সম্পন্ন', statusRejected: 'বাতিল',
    viewKeys: 'কী দেখুন', hideKeys: 'কী লুকান', welcome: 'স্বাগতম',
    copyKey: 'কী কপি', copyAll: 'সব কপি',
    adminTitle: 'অ্যাডমিন প্যানেল', dashboard: 'ওভারভিউ', products: 'পণ্য',
    quickAdd: 'দ্রুত পণ্য যোগ করুন', priceHint: 'আপনি যেকোনো দাম দিতে পারেন', added: 'পণ্য যোগ হয়েছে',
    stock: 'স্টক কী', ordersAdmin: 'অর্ডার', coupons: 'কুপন',
    settings: 'সেটিংস', users: 'ইউজার', revenue: 'রেভেনিউ',
    pendingOrders: 'অপেক্ষমান অর্ডার', totalOrders: 'মোট অর্ডার', activeProducts: 'সক্রিয় পণ্য',
    addProduct: 'পণ্য যোগ করুন', editProduct: 'পণ্য সম্পাদনা', nameBn: 'নাম (বাংলা)',
    nameEn: 'নাম (ইংরেজি)', descBn: 'বিবরণ (বাংলা)', descEn: 'বিবরণ (ইংরেজি)',
    category: 'ক্যাটাগরি', imageUrl: 'ইমেজ URL', uploadImage: 'ছবি আপলোড',
    uploading: 'আপলোড হচ্ছে…', chooseImage: 'ছবি বেছে নিন', imagePreview: 'প্রিভিউ',
    badge: 'ব্যাজ', active: 'সক্রিয়',
    saveProduct: 'পণ্য সংরক্ষণ', addStock: 'স্টক যোগ করুন', stockKeys: 'স্টক কী',
    keysPlaceholder: 'এক লাইনে একটি কী', bulkAdd: 'কী যোগ করুন', approve: 'অনুমোদন ও ডেলিভারি',
    reject: 'বাতিল', noOrdersAdmin: 'দেখানোর মতো অর্ডার নেই।',
    couponCode: 'কোড', discountPct: 'ছাড় %', expires: 'মেয়াদ', addCoupon: 'কুপন যোগ করুন',
    paymentSettings: 'পেমেন্ট বিশদ', saved: 'সংরক্ষিত হয়েছে',
    wallet: 'ওয়ালেট', balance: 'ব্যালেন্স', topup: 'টাকা যোগ করুন', transactions: 'লেনদেন',
    amount: 'অর্থের পরিমাণ', approveTopup: 'অনুমোদন', rejectTopup: 'বাতিল',
    adjustBalance: 'ব্যালেন্স সমন্বয়', insufficientBalance: 'ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই',
    payWithWallet: 'ওয়ালেট দিয়ে পেমেন্ট', walletBalance: 'ওয়ালেট ব্যালেন্স',
    topupNote: 'আপনার পেমেন্টের TXID জমা দিন। যাচাইয়ের পর অ্যাডমিন ওয়ালেটে টাকা যোগ করবেন।',
    noTransactions: 'এখনো কোনো লেনদেন নেই।', user: 'ইউজার', reason: 'নোট', type: 'ধরন',
    reviews: 'রিভিউ', rating: 'রেটিং', yourRating: 'আপনার রেটিং',
    writeReview: 'রিভিউ লিখুন', submitReview: 'রিভিউ জমা দিন',
    verifiedBuyer: 'যাচাইকৃত ক্রেতা', noReviews: 'এখনো কোনো রিভিউ নেই।',
    pendingReview: 'অনুমোদনের অপেক্ষায়', approved: 'অনুমোদিত',
    banners: 'হোম ব্যানার', addBanner: 'ব্যানার যোগ করুন', editBanner: 'ব্যানার সম্পাদনা',
    titleBn: 'শিরোনাম (বাংলা)', titleEn: 'শিরোনাম (ইংরেজি)',
    subtitleBn: 'উপশিরোনাম (বাংলা)', subtitleEn: 'উপশিরোনাম (ইংরেজি)',
    ctaText: 'বাটনের লেখা', ctaLink: 'বাটনের লিংক', bannerImage: 'ব্যানার ছবি',
    showBanner: 'দেখান', hideBanner: 'লুকান', closeBanner: 'বন্ধ', offer: 'অফার',
    needAdmin: 'অ্যাডমিন এক্সেস প্রয়োজন।', accessDenied: 'আপনার অ্যাডমিন এক্সেস নেই।',
    stockCount: 'স্টকে আছে', delivered: 'ডেলিভারি হয়েছে', notDelivered: 'এখনো ডেলিভারি হয়নি',
    orderItems: 'পণ্য', markPaid: 'অনুমোদন', copyTxid: 'TXID',
    aboutText: 'Vortexia Store হলো Nitro, অ্যাকাউন্ট, গিফট কার্ড ও সফটওয়্যারের একটি ডিজিটাল মার্কেটপ্লেস — দ্রুত ও যাচাইকৃত ডেলিভারিসহ।',
    quickLinks: 'দ্রুত লিংক', support: 'সাপোর্ট', contact: 'যোগাযোগ',
    copyright: 'সমস্ত অধিকার সংরক্ষিত।', disclaimer: 'শুধু ডিজিটাল পণ্য। অর্ডারের আগে পণ্যের বিবরণ পড়ুন।',
  },
};

let currentLang = localStorage.getItem('vortexia_lang') || 'bn';

export function getLang() { return currentLang; }

export function setLang(lang) {
  currentLang = lang === 'en' ? 'en' : 'bn';
  localStorage.setItem('vortexia_lang', currentLang);
  document.documentElement.lang = currentLang === 'bn' ? 'bn' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = DICT[currentLang][el.dataset.i18n];
    if (value !== undefined) {
      if (el.dataset.i18nHtml === 'true') el.innerHTML = value;
      else el.textContent = value;
    }
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const value = DICT[currentLang][el.dataset.i18nPlaceholder];
    if (value !== undefined) el.placeholder = value;
  });
  document.dispatchEvent(new CustomEvent('languagechange', { detail: { lang: currentLang } }));
}

export function t(key, vars = {}) {
  let str = DICT[currentLang]?.[key] ?? DICT.en[key] ?? key;
  Object.entries(vars).forEach(([k, v]) => { str = str.replace(`{${k}}`, String(v)); });
  return str;
}

export function localized(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[currentLang] || obj.en || obj.bn || '';
}

export function initI18n() { setLang(currentLang); }
