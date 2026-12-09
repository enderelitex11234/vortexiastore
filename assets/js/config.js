// ============================================================
// Vortexia Store — Configuration
// ------------------------------------------------------------
// 1. Create a FREE project at https://supabase.com
// 2. Run supabase/schema.sql in the SQL Editor
// 3. Paste your Project URL and publishable/anon public key below
//    (Dashboard → Connect → API keys; older projects call it "anon key")
// ============================================================

export const SUPABASE_URL = 'https://xuzcctzextxwddbogkiu.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_CxyfrmriTU3yE2oFAUzwag_NJZ4WF8U';

// Site identity
export const SITE_NAME = 'Vortexia Store';
export const SITE_TAGLINE = {
  en: 'Trusted digital goods marketplace',
  bn: 'বিশ্বস্ত ডিজিটাল পণ্যের মার্কেটপ্লেস',
};

// Payment methods shown at checkout
export const PAYMENT_METHODS = [
  { id: 'bkash', label: { en: 'bKash', bn: 'বিকাশ' }, badge: '#e2136e' },
  { id: 'nagad', label: { en: 'Nagad', bn: 'নগদ' }, badge: '#f7941d' },
  { id: 'rocket', label: { en: 'Rocket', bn: 'রকেট' }, badge: '#d2232a' },
  { id: 'ltc', label: { en: 'Litecoin (LTC)', bn: 'লাইটকয়েন (LTC)' }, badge: '#345d9d' },
  { id: 'usdt', label: { en: 'USDT', bn: 'ইউএসডিটি' }, badge: '#26a17b' },
  { id: 'wallet', label: { en: 'Wallet balance', bn: 'ওয়ালেট ব্যালেন্স' }, badge: '#4f46e5' },
];

// Product categories
export const CATEGORIES = [
  { id: 'nitro', en: 'Discord Nitro', bn: 'ডিসকর্ড নাইট্রো', icon: '✨' },
  { id: 'accounts', en: 'Accounts', bn: 'অ্যাকাউন্ট', icon: '🎮' },
  { id: 'gift-cards', en: 'Gift Cards', bn: 'গিফট কার্ড', icon: '🎁' },
  { id: 'software', en: 'Software', bn: 'সফটওয়্যার', icon: '💿' },
  { id: 'other', en: 'Other', bn: 'অন্যান্য', icon: '📦' },
];

export const isConfigured = () =>
  Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR'));
