import { getLang, esc } from './core.js';

/* ---------- dialogs (replace browser confirm/prompt) ---------- */
function overlay(inner) {
  const o = document.createElement('div');
  o.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);display:grid;place-items:center;z-index:9999;padding:16px';
  o.innerHTML = `<div class="card" style="max-width:440px;width:100%;padding:22px">${inner}</div>`;
  document.body.appendChild(o);
  return o;
}
export function confirmDialog(message, okLabel = 'Confirm') {
  return new Promise((resolve) => {
    const o = overlay(`<p style="margin-top:0">${esc(message)}</p><div class="row" style="justify-content:flex-end"><button class="btn btn-outline" data-c>Cancel</button><button class="btn" data-o>${esc(okLabel)}</button></div>`);
    translateDom(o);
    o.querySelector('[data-c]').onclick = () => { o.remove(); resolve(false); };
    o.querySelector('[data-o]').onclick = () => { o.remove(); resolve(true); };
  });
}
export function promptDialog(message, { placeholder = '', value = '', okLabel = 'Submit', multiline = false } = {}) {
  return new Promise((resolve) => {
    const field = multiline
      ? `<textarea class="input" id="pd-in" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input class="input" id="pd-in" placeholder="${esc(placeholder)}" value="${esc(value)}">`;
    const o = overlay(`<p style="margin-top:0">${esc(message)}</p>${field}<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" data-c>Cancel</button><button class="btn" data-o>${esc(okLabel)}</button></div>`);
    translateDom(o);
    const input = o.querySelector('#pd-in');
    input.focus();
    o.querySelector('[data-c]').onclick = () => { o.remove(); resolve(null); };
    o.querySelector('[data-o]').onclick = () => { const v = input.value.trim(); o.remove(); resolve(v); };
  });
}
export function infoDialog(html) {
  return new Promise((resolve) => {
    const o = overlay(`${html}<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-o>Close</button></div>`);
    translateDom(o);
    o.querySelector('[data-o]').onclick = () => { o.remove(); resolve(); };
  });
}

/* ---------- CSV ---------- */
export function downloadCsv(filename, rows) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- tiny SVG bar chart ---------- */
export function groupDaily(rows, dateField, valueFn, days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    out.push({ key: d.toDateString(), label: `${d.getDate()}/${d.getMonth() + 1}`, value: 0 });
  }
  rows.forEach((r) => {
    const k = new Date(r[dateField]); k.setHours(0, 0, 0, 0);
    const slot = out.find((x) => x.key === k.toDateString());
    if (slot) slot.value += Number(valueFn(r) || 0);
  });
  return out;
}
export function barChart(data) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 600, h = 170, pad = 22, bw = (w - pad * 2) / data.length;
  const bars = data.map((d, i) => {
    const bh = Math.round((d.value / max) * (h - 50));
    const x = pad + i * bw + 4, y = h - 24 - bh;
    return `<rect x="${x}" y="${y}" width="${bw - 8}" height="${bh}" rx="4" fill="var(--brand)" opacity="${d.value ? 1 : .18}"><title>${esc(d.label)}: ${d.value}</title></rect>
      <text x="${x + (bw - 8) / 2}" y="${h - 8}" font-size="9" text-anchor="middle" fill="var(--muted)">${esc(d.label)}</text>
      ${d.value ? `<text x="${x + (bw - 8) / 2}" y="${y - 4}" font-size="9" text-anchor="middle" fill="var(--ink)">${Math.round(d.value)}</text>` : ''}`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto" role="img">${bars}</svg>`;
}

/* ---------- Bangla for the partner pages (matches whole text pieces; unknown text stays as is) ---------- */
const BN = {
  'Overview': 'ওভারভিউ', 'Products': 'প্রোডাক্ট', 'Stock keys': 'স্টক কী', 'Orders': 'অর্ডার', 'Earnings': 'আয়',
  'Withdrawals': 'উইথড্রয়াল', 'Total sales': 'মোট বিক্রি', 'Commission paid': 'কমিশন', 'Net earnings': 'নিট আয়',
  'Available balance': 'উপলব্ধ ব্যালেন্স', 'Withdrawn': 'উত্তোলিত', 'Awaiting approval': 'অনুমোদনের অপেক্ষায়',
  'Recent sales': 'সাম্প্রতিক বিক্রি', 'Date': 'তারিখ', 'Gross': 'মোট', 'Commission': 'কমিশন', 'Net': 'নিট',
  'My products': 'আমার প্রোডাক্ট', '+ Add product': '+ প্রোডাক্ট যোগ করুন', 'Add product': 'প্রোডাক্ট যোগ করুন',
  'Edit product': 'প্রোডাক্ট এডিট', 'Name': 'নাম', 'Price': 'দাম', 'Stock': 'স্টক', 'Review': 'রিভিউ', 'Shown': 'দৃশ্যমান',
  'Edit': 'এডিট', 'Keys': 'কী', 'Hide': 'লুকান', 'Show': 'দেখান', 'Delete': 'মুছুন', 'Cancel': 'বাতিল', 'Confirm': 'নিশ্চিত করুন',
  'Close': 'বন্ধ করুন', 'Submit': 'জমা দিন', 'Save': 'সেভ', 'Save & submit for approval': 'সেভ করে অনুমোদনের জন্য পাঠান',
  'Add to stock': 'স্টকে যোগ করুন', 'Remove': 'সরান', 'Product': 'প্রোডাক্ট', 'Qty': 'পরিমাণ', 'Amount': 'টাকা',
  'Customer': 'কাস্টমার', 'Status': 'স্ট্যাটাস', 'Request withdrawal': 'উইথড্রয়ালের অনুরোধ', 'Method': 'মাধ্যম',
  'Account': 'অ্যাকাউন্ট', 'Account number': 'অ্যাকাউন্ট নাম্বার', 'Note': 'নোট', 'History': 'ইতিহাস', 'Submit application': 'আবেদন জমা দিন',
  'Become a seller': 'সেলার হোন', 'Become a reseller': 'রিসেলার হোন', 'Shop name': 'দোকানের নাম', 'Business name': 'ব্যবসার নাম',
  'Phone': 'ফোন', 'Payout method': 'পেআউট মাধ্যম', 'Payout number': 'পেআউট নাম্বার', 'Approve': 'অনুমোদন', 'Reject': 'বাতিল',
  'Applications': 'আবেদন', 'Sellers': 'সেলার', 'Resellers': 'রিসেলার', 'Wallet': 'ওয়ালেট', 'Deposit': 'ডিপোজিট',
  'Deposits': 'ডিপোজিট', 'Catalog': 'ক্যাটালগ', 'Notifications': 'নোটিফিকেশন', 'Support': 'সাপোর্ট', 'Loading…': 'লোড হচ্ছে…',
  'Seller dashboard': 'সেলার ড্যাশবোর্ড', 'Reseller dashboard': 'রিসেলার ড্যাশবোর্ড', 'Marketplace admin': 'মার্কেটপ্লেস অ্যাডমিন',
  'No orders yet.': 'এখনো কোনো অর্ডার নেই।', 'No products yet.': 'এখনো কোনো প্রোডাক্ট নেই।', 'Application under review': 'আবেদন যাচাই হচ্ছে',
  'Contact (email / Discord)': 'যোগাযোগ (ইমেইল / Discord)', 'About your shop / what you sell': 'আপনার দোকান / কী বিক্রি করেন',
  'Category': 'ক্যাটাগরি', 'Name (English) *': 'নাম (ইংরেজি) *', 'Name (Bangla)': 'নাম (বাংলা)', 'Price (৳) *': 'দাম (৳) *',
  'Description (English)': 'বর্ণনা (ইংরেজি)', 'Description (Bangla)': 'বর্ণনা (বাংলা)', 'Image URL': 'ছবির লিংক',
  'Amount (৳)': 'টাকা (৳)', 'Sender number': 'প্রেরকের নাম্বার', 'Transaction ID': 'ট্রানজেকশন আইডি', 'Wallet balance': 'ওয়ালেট ব্যালেন্স',
  'Add funds': 'টাকা যোগ করুন', 'Transactions': 'লেনদেন', 'Buy': 'কিনুন', 'Buy for myself': 'নিজের জন্য কিনুন',
  'Buy for a customer': 'কাস্টমারের জন্য কিনুন', 'Wholesale price': 'হোলসেল দাম', 'Your selling price': 'আপনার বিক্রয়মূল্য',
  'Estimated profit': 'আনুমানিক লাভ', 'Customer email': 'কাস্টমারের ইমেইল', 'Delivery details': 'ডেলিভারির তথ্য',
  'Total spent': 'মোট খরচ', 'Profit analytics': 'লাভের হিসাব', 'My orders': 'আমার অর্ডার', 'Mark delivered': 'ডেলিভারি সম্পন্ন',
  'Deliver': 'ডেলিভারি', 'Delivered': 'ডেলিভার্ড', 'Processing': 'প্রসেসিং', 'Cancelled': 'বাতিল', 'Refund': 'রিফান্ড',
  'Pending': 'পেন্ডিং', 'Mark all as read': 'সব পড়া হয়েছে', 'New ticket': 'নতুন টিকিট', 'Subject': 'বিষয়', 'Message': 'বার্তা',
  'Send ticket': 'টিকিট পাঠান', 'My tickets': 'আমার টিকিট', 'Reply': 'উত্তর', 'Reports': 'রিপোর্ট', 'Export CSV': 'CSV ডাউনলোড',
  'Categories': 'ক্যাটাগরি', 'Tickets': 'টিকিট', 'Activity log': 'অ্যাক্টিভিটি লগ', 'Wallets': 'ওয়ালেট', 'Freeze': 'ফ্রিজ',
  'Unfreeze': 'আনফ্রিজ', 'Adjust': 'অ্যাডজাস্ট', 'Ledger': 'লেজার', 'Suspend': 'সাসপেন্ড', 'Reactivate': 'আবার চালু',
  'Commission': 'কমিশন', 'Save commission': 'কমিশন সেভ', 'Default commission %': 'ডিফল্ট কমিশন %',
};
export function translateDom(root) {
  if (!root || getLang() !== 'bn') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const tr = (s) => {
    const m = s.trim().match(/^([^\p{L}\p{N}(+]*)(.*?)\s*(\(\d+\))?$/u);
    if (!m) return null;
    const key = m[2];
    const hit = BN[s.trim()] || BN[key];
    if (!hit) return null;
    return BN[s.trim()] ? hit : `${m[1]}${hit}${m[3] ? ' ' + m[3] : ''}`;
  };
  nodes.forEach((n) => {
    const t = n.nodeValue.trim();
    if (!t) return;
    const out = tr(n.nodeValue);
    if (out) n.nodeValue = n.nodeValue.replace(t, out);
  });
  root.querySelectorAll('[placeholder]').forEach((el) => { const v = BN[el.getAttribute('placeholder')]; if (v) el.setAttribute('placeholder', v); });
}
