import type { ShopFigmaTaskDef, ShopProductView, ShopQuestDef, ShopSettingsData } from '@vigas/db';

export type Lang = 'fa' | 'en';
export type Cat = 'all' | 'ai' | 'sub' | 'gift' | 'api';
export type T = { en: string; fa: string };

export type Plan = { id: string; label: T; note: T; usd: number; was?: number };

export type Product = {
  id: string;
  cat: Exclude<Cat, 'all'>;
  name: T;
  tagline: T;
  art: { bg: string; fg: string; mark: string; sub: string; dot?: string; dark?: boolean };
  imageUrl?: string;
  supplierType?: 'manual' | 'prodseller' | 'stock_pool' | 'vigas_api';
  requiresInput?: boolean;
  inputLabel?: T;
  inputPlaceholder?: string;
  deliverableTitle?: T;
  deliverableFormatSample?: string;
  postPurchaseNote?: T;
  plans: Plan[];
  stock: number;
  rating: number;
  sold: number;
  badge?: 'hot' | 'new' | 'best' | 'zero';
  features: { en: string[]; fa: string[] };
  warranty: T;
};

export const TOMAN_PER_USD = 96_500;

export const toToman = (usd: number, rate = TOMAN_PER_USD) => Math.round((usd * rate) / 1000) * 1000;

export function money(usd: number, lang: Lang, opts: { short?: boolean; rate?: number } = {}) {
  if (lang === 'fa') {
    const t = toToman(usd, opts.rate ?? TOMAN_PER_USD);
    return `${t.toLocaleString('fa-IR')}${opts.short ? '' : ' تومان'}`;
  }
  return `$${usd % 1 === 0 ? usd.toLocaleString('en-US') : usd.toFixed(2)}`;
}

export const num = (n: number, lang: Lang) => n.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US');

export const tr = (t: T, lang: Lang) => t[lang];

export const CATS: { id: Cat; label: T }[] = [
  { id: 'all', label: { en: 'All', fa: 'همه' } },
  { id: 'ai', label: { en: 'AI tools', fa: 'هوش مصنوعی' } },
  { id: 'api', label: { en: 'API keys', fa: 'کلید API' } },
  { id: 'sub', label: { en: 'Subscriptions', fa: 'اشتراک‌ها' } },
  { id: 'gift', label: { en: 'VPN & Keys', fa: 'VPN و اکانت‌ها' } },
];

const m = (en: string, fa: string): T => ({ en, fa });
const mo = (n: number) => m(`${n} month${n > 1 ? 's' : ''}`, `${n.toLocaleString('fa-IR')} ماهه`);

export const PRODUCTS: Product[] = [
  {
    id: 'chatgpt',
    cat: 'ai',
    name: m('ChatGPT Plus', 'ChatGPT Plus'),
    tagline: m('GPT-6 · Sora · Advanced voice', 'GPT-6 · Sora · ویس پیشرفته'),
    art: { bg: '#ffffff', fg: '#0d0d0d', mark: 'ChatGPT', sub: 'PLUS · OFFICIAL', dot: '#10a37f' },
    plans: [
      { id: 'chatgpt-1', label: mo(1), note: m('On your account', 'روی اکانت خودتان'), usd: 9, was: 20 },
      { id: 'chatgpt-3', label: mo(3), note: m('Best for most', 'محبوب‌ترین'), usd: 25, was: 60 },
      { id: 'chatgpt-12', label: mo(12), note: m('Save 22%', '۲۲٪ تخفیف'), usd: 84, was: 240 },
    ],
    stock: 42,
    rating: 4.9,
    sold: 12840,
    badge: 'hot',
    features: {
      en: ['Activated on your own account', 'Full warranty for the whole period', 'Delivered in under 5 minutes', 'Works with Sora and Codex'],
      fa: ['فعال‌سازی روی اکانت شخصی شما', 'گارانتی کامل در تمام مدت', 'تحویل کمتر از ۵ دقیقه', 'دسترسی به Sora و Codex'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'claude',
    cat: 'ai',
    name: m('Claude Pro', 'Claude Pro'),
    tagline: m('Claude Fable 5.2 · Projects · Code', 'Claude Fable 5.2 · پروژه‌ها · کد'),
    art: { bg: '#f0e9df', fg: '#1f1e1d', mark: 'Claude', sub: 'PRO · MAX', dot: '#d97757' },
    plans: [
      { id: 'claude-pro', label: m('Pro', 'Pro'), note: mo(1), usd: 12, was: 20 },
      { id: 'claude-max5', label: m('Max 5×', 'Max 5×'), note: mo(1), usd: 58, was: 100 },
      { id: 'claude-max20', label: m('Max 20×', 'Max 20×'), note: mo(1), usd: 118, was: 200 },
    ],
    stock: 18,
    rating: 4.9,
    sold: 6210,
    badge: 'best',
    features: {
      en: ['Personal account upgrade', 'Claude Code included', 'Instant delivery', '30-day replacement warranty'],
      fa: ['ارتقای اکانت شخصی', 'شامل Claude Code', 'تحویل آنی', 'گارانتی تعویض ۳۰ روزه'],
    },
    warranty: m('30-day warranty', 'گارانتی ۳۰ روزه'),
  },
  {
    id: 'gemini',
    cat: 'ai',
    name: m('Google AI Pro', 'Google AI Pro'),
    tagline: m('Gemini 4 · Veo · 2TB storage', 'Gemini 4 · Veo · ۲ ترابایت فضا'),
    art: { bg: 'linear-gradient(135deg,#1b2a6b,#4c6ef5 55%,#a78bfa)', fg: '#ffffff', mark: 'Gemini', sub: 'AI PRO · 2TB', dark: true },
    plans: [
      { id: 'gemini-1', label: mo(1), note: m('Monthly', 'ماهانه'), usd: 8 },
      { id: 'gemini-12', label: mo(12), note: m('Save 27%', '۲۷٪ تخفیف'), usd: 70, was: 96 },
    ],
    stock: 64,
    rating: 4.7,
    sold: 3980,
    features: {
      en: ['Family-shareable plan', '2 TB Google One storage', 'Invite link to your Gmail', 'Full warranty'],
      fa: ['قابل اشتراک با خانواده', '۲ ترابایت فضای Google One', 'لینک دعوت به جیمیل شما', 'گارانتی کامل'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'midjourney',
    cat: 'ai',
    name: m('Midjourney', 'Midjourney'),
    tagline: m('V8 · Fast hours · Stealth', 'V8 · ساعت سریع · حالت مخفی'),
    art: { bg: '#0b0b0c', fg: '#f5f5f5', mark: 'Midjourney', sub: 'STANDARD · V8', dark: true },
    plans: [
      { id: 'mj-basic', label: m('Basic', 'Basic'), note: mo(1), usd: 7 },
      { id: 'mj-std', label: m('Standard', 'Standard'), note: mo(1), usd: 22 },
      { id: 'mj-pro', label: m('Pro', 'Pro'), note: mo(1), usd: 44 },
    ],
    stock: 9,
    rating: 4.8,
    sold: 2140,
    features: {
      en: ['On your Discord account', 'Fast GPU hours included', 'Delivered within 15 min', 'No warranty after activation'],
      fa: ['روی اکانت دیسکورد شما', 'شامل ساعت‌های GPU سریع', 'تحویل تا ۱۵ دقیقه', 'بدون گارانتی پس از فعال‌سازی'],
    },
    warranty: m('Activation only', 'فقط فعال‌سازی'),
  },
  {
    id: 'cursor',
    cat: 'ai',
    name: m('Cursor Pro', 'Cursor Pro'),
    tagline: m('Unlimited tab · Agent · Bugbot', 'تب نامحدود · ایجنت · Bugbot'),
    art: { bg: '#141414', fg: '#ffffff', mark: 'Cursor', sub: 'PRO · 1 MONTH', dot: '#ffffff', dark: true },
    plans: [
      { id: 'cursor-1', label: mo(1), note: m('Pro', 'Pro'), usd: 14, was: 20 },
      { id: 'cursor-ultra', label: m('Ultra', 'Ultra'), note: mo(1), usd: 140, was: 200 },
    ],
    stock: 27,
    rating: 4.8,
    sold: 4410,
    badge: 'new',
    features: {
      en: ['Upgrade on your account', 'Frontier models included', 'Instant delivery', 'Full warranty'],
      fa: ['ارتقا روی اکانت شما', 'دسترسی به مدل‌های پیشرو', 'تحویل آنی', 'گارانتی کامل'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'perplexity',
    cat: 'ai',
    name: m('Perplexity Pro', 'Perplexity Pro'),
    tagline: m('Pro search · Comet · Labs', 'جستجوی پرو · Comet · Labs'),
    art: { bg: '#0f2a2b', fg: '#e6f4f1', mark: 'perplexity', sub: 'PRO · 12 MONTHS', dot: '#20b8cd', dark: true },
    plans: [{ id: 'perplexity-12', label: mo(12), note: m('Promo code', 'کد پرومو'), usd: 6, was: 200 }],
    stock: 210,
    rating: 4.5,
    sold: 9020,
    features: {
      en: ['Promo code for a new account', '12 months of Pro', 'Instant delivery', 'New users only'],
      fa: ['کد پرومو برای اکانت جدید', '۱۲ ماه نسخه پرو', 'تحویل آنی', 'فقط کاربران جدید'],
    },
    warranty: m('Code guarantee', 'تضمین کد'),
  },
  {
    id: 'elevenlabs',
    cat: 'ai',
    name: m('ElevenLabs Creator', 'ElevenLabs Creator'),
    tagline: m('Voice cloning · 100k credits', 'کلون صدا · ۱۰۰ هزار کردیت'),
    art: { bg: '#ffffff', fg: '#000000', mark: 'IIElevenLabs', sub: 'CREATOR · 3 MONTHS' },
    plans: [{ id: 'elevenlabs-3', label: mo(3), note: m('Creator', 'Creator'), usd: 7, was: 66 }],
    stock: 23,
    rating: 4.5,
    sold: 1320,
    features: {
      en: ['Professional voice cloning', '100k credits / month', 'Commercial license', 'Instant delivery'],
      fa: ['کلون حرفه‌ای صدا', '۱۰۰ هزار کردیت ماهانه', 'لایسنس تجاری', 'تحویل آنی'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'vigas-api',
    cat: 'api',
    name: m('Vigas API Credit', 'اعتبار API ویگاس'),
    tagline: m('75 models · one OpenAI-compatible key', '۷۵ مدل · یک کلید سازگار با OpenAI'),
    art: { bg: 'radial-gradient(120% 120% at 50% 110%,#ff5b1f 0%,#3a1306 45%,#0b0908 75%)', fg: '#ffffff', mark: 'Vigas', sub: 'SK-VG · /V1', dark: true },
    plans: [
      { id: 'vigas-api-5', label: m('$5', '۵ دلار'), note: m('Starter', 'شروع'), usd: 5 },
      { id: 'vigas-api-25', label: m('$25', '۲۵ دلار'), note: m('Builder', 'سازنده'), usd: 25 },
      { id: 'vigas-api-100', label: m('$100', '۱۰۰ دلار'), note: m('+5% bonus', '+۵٪ هدیه'), usd: 100 },
    ],
    stock: 9999,
    rating: 5,
    sold: 38200,
    badge: 'zero',
    features: {
      en: ['Claude, GPT, Gemini, DeepSeek, Grok…', 'Lab price — $0 markup', 'p50 latency 112ms with auto-failover', 'Key issued instantly'],
      fa: ['Claude، GPT، Gemini، DeepSeek، Grok و…', 'قیمت خود لابراتوار — بدون کارمزد', 'تأخیر ۱۱۲ میلی‌ثانیه با فِیل‌اوور خودکار', 'صدور فوری کلید'],
    },
    warranty: m('Never expires', 'بدون انقضا'),
  },
  {
    id: 'openai-api',
    cat: 'api',
    name: m('OpenAI API Key', 'کلید API اوپن‌ای‌آی'),
    tagline: m('Tier-3 org · prepaid credit', 'سازمان Tier-3 · اعتبار پیش‌پرداخت'),
    art: { bg: '#f4f4f2', fg: '#0d0d0d', mark: 'OpenAI', sub: 'API · TIER 3', dot: '#0d0d0d' },
    plans: [
      { id: 'openai-api-10', label: m('$10', '۱۰ دلار'), note: m('credit', 'اعتبار'), usd: 12 },
      { id: 'openai-api-50', label: m('$50', '۵۰ دلار'), note: m('credit', 'اعتبار'), usd: 56 },
      { id: 'openai-api-200', label: m('$200', '۲۰۰ دلار'), note: m('credit', 'اعتبار'), usd: 218 },
    ],
    stock: 31,
    rating: 4.7,
    sold: 2870,
    features: {
      en: ['Dedicated project key', 'Higher rate limits (Tier 3)', 'Usage dashboard access', 'Replacement if revoked'],
      fa: ['کلید اختصاصی پروژه', 'محدودیت نرخ بالاتر (Tier 3)', 'دسترسی به داشبورد مصرف', 'تعویض در صورت مسدودی'],
    },
    warranty: m('Replacement', 'تعویض'),
  },
  {
    id: 'anthropic-api',
    cat: 'api',
    name: m('Anthropic API Key', 'کلید API آنتروپیک'),
    tagline: m('Console org · prepaid credit', 'سازمان Console · اعتبار پیش‌پرداخت'),
    art: { bg: '#191714', fg: '#f0e9df', mark: 'ANTHROP\\C', sub: 'API · CONSOLE', dark: true },
    plans: [
      { id: 'anthropic-api-10', label: m('$10', '۱۰ دلار'), note: m('credit', 'اعتبار'), usd: 12 },
      { id: 'anthropic-api-50', label: m('$50', '۵۰ دلار'), note: m('credit', 'اعتبار'), usd: 56 },
    ],
    stock: 14,
    rating: 4.8,
    sold: 1460,
    features: {
      en: ['Dedicated workspace key', 'All Claude models', 'Prompt caching enabled', 'Replacement if revoked'],
      fa: ['کلید اختصاصی ورک‌اسپیس', 'همه مدل‌های Claude', 'کش پرامپت فعال', 'تعویض در صورت مسدودی'],
    },
    warranty: m('Replacement', 'تعویض'),
  },
  {
    id: 'apple',
    cat: 'gift',
    name: m('Apple Gift Card', 'گیفت کارت اپل'),
    tagline: m('US region · App Store & iCloud', 'ریجن آمریکا · اپ‌استور و iCloud'),
    art: { bg: 'linear-gradient(135deg,#fdfbfb,#ebedee)', fg: '#111111', mark: 'Apple', sub: 'GIFT CARD · US', dot: '#ff375f' },
    plans: [
      { id: 'apple-10', label: m('$10', '۱۰ دلار'), note: m('US', 'آمریکا'), usd: 10.8 },
      { id: 'apple-25', label: m('$25', '۲۵ دلار'), note: m('US', 'آمریکا'), usd: 26.5 },
      { id: 'apple-50', label: m('$50', '۵۰ دلار'), note: m('US', 'آمریکا'), usd: 52.5 },
      { id: 'apple-100', label: m('$100', '۱۰۰ دلار'), note: m('US', 'آمریکا'), usd: 104 },
    ],
    stock: 120,
    rating: 4.9,
    sold: 15400,
    badge: 'hot',
    features: {
      en: ['Digital code, redeem anywhere', 'US region Apple ID', 'Delivered instantly', 'Valid for 3 years'],
      fa: ['کد دیجیتال، قابل ریدیم', 'برای اپل آیدی ریجن آمریکا', 'تحویل آنی', 'اعتبار ۳ ساله'],
    },
    warranty: m('Code guarantee', 'تضمین کد'),
  },
  {
    id: 'googleplay',
    cat: 'gift',
    name: m('Google Play', 'گوگل پلی'),
    tagline: m('US region · apps & games', 'ریجن آمریکا · اپ و بازی'),
    art: { bg: '#ffffff', fg: '#3c4043', mark: 'Google Play', sub: 'GIFT CARD · US', dot: '#34a853' },
    plans: [
      { id: 'gp-10', label: m('$10', '۱۰ دلار'), note: m('US', 'آمریکا'), usd: 11 },
      { id: 'gp-25', label: m('$25', '۲۵ دلار'), note: m('US', 'آمریکا'), usd: 27 },
      { id: 'gp-50', label: m('$50', '۵۰ دلار'), note: m('US', 'آمریکا'), usd: 53 },
    ],
    stock: 88,
    rating: 4.8,
    sold: 7300,
    features: {
      en: ['Digital redeem code', 'US region account', 'Delivered instantly', 'No expiry'],
      fa: ['کد ریدیم دیجیتال', 'برای اکانت ریجن آمریکا', 'تحویل آنی', 'بدون انقضا'],
    },
    warranty: m('Code guarantee', 'تضمین کد'),
  },
  {
    id: 'steam',
    cat: 'gift',
    name: m('Steam Wallet', 'استیم والت'),
    tagline: m('Global · games & DLC', 'گلوبال · بازی و DLC'),
    art: { bg: 'linear-gradient(135deg,#0e1b2b,#1b4a73)', fg: '#ffffff', mark: 'STEAM', sub: 'WALLET · GLOBAL', dark: true },
    plans: [
      { id: 'steam-5', label: m('$5', '۵ دلار'), note: m('Global', 'گلوبال'), usd: 5.6 },
      { id: 'steam-20', label: m('$20', '۲۰ دلار'), note: m('Global', 'گلوبال'), usd: 21.5 },
      { id: 'steam-50', label: m('$50', '۵۰ دلار'), note: m('Global', 'گلوبال'), usd: 53 },
    ],
    stock: 64,
    rating: 4.8,
    sold: 5600,
    features: {
      en: ['Redeem on any region', 'Instant digital code', 'Delivered in seconds', 'No expiry'],
      fa: ['قابل استفاده در همه ریجن‌ها', 'کد دیجیتال آنی', 'تحویل در چند ثانیه', 'بدون انقضا'],
    },
    warranty: m('Code guarantee', 'تضمین کد'),
  },
  {
    id: 'psn',
    cat: 'gift',
    name: m('PlayStation Store', 'پلی‌استیشن استور'),
    tagline: m('US region · PS5 & PS Plus', 'ریجن آمریکا · PS5 و PS Plus'),
    art: { bg: 'linear-gradient(135deg,#00439c,#0070d1)', fg: '#ffffff', mark: 'PlayStation', sub: 'STORE · US', dark: true },
    plans: [
      { id: 'psn-10', label: m('$10', '۱۰ دلار'), note: m('US', 'آمریکا'), usd: 11 },
      { id: 'psn-25', label: m('$25', '۲۵ دلار'), note: m('US', 'آمریکا'), usd: 27 },
      { id: 'psn-50', label: m('$50', '۵۰ دلار'), note: m('US', 'آمریکا'), usd: 53 },
    ],
    stock: 40,
    rating: 4.7,
    sold: 4100,
    features: {
      en: ['Digital code', 'US PSN account', 'Delivered instantly', 'No expiry'],
      fa: ['کد دیجیتال', 'برای اکانت PSN آمریکا', 'تحویل آنی', 'بدون انقضا'],
    },
    warranty: m('Code guarantee', 'تضمین کد'),
  },
  {
    id: 'spotify',
    cat: 'sub',
    name: m('Spotify Premium', 'اسپاتیفای پریمیوم'),
    tagline: m('Individual · ad-free · offline', 'تکی · بدون تبلیغ · آفلاین'),
    art: { bg: '#121212', fg: '#1ed760', mark: 'Spotify', sub: 'PREMIUM · INDIVIDUAL', dark: true },
    plans: [
      { id: 'spotify-1', label: mo(1), note: m('Individual', 'تکی'), usd: 3 },
      { id: 'spotify-6', label: mo(6), note: m('Save 17%', '۱۷٪ تخفیف'), usd: 15 },
      { id: 'spotify-12', label: mo(12), note: m('Save 25%', '۲۵٪ تخفیف'), usd: 27 },
    ],
    stock: 300,
    rating: 4.8,
    sold: 21400,
    badge: 'hot',
    features: {
      en: ['On your own account', 'Keep your playlists', 'Delivered in 10 min', 'Full warranty'],
      fa: ['روی اکانت خودتان', 'پلی‌لیست‌ها حفظ می‌شوند', 'تحویل ۱۰ دقیقه‌ای', 'گارانتی کامل'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'youtube',
    cat: 'sub',
    name: m('YouTube Premium', 'یوتیوب پریمیوم'),
    tagline: m('No ads · background play · Music', 'بدون تبلیغ · پخش در پس‌زمینه · موزیک'),
    art: { bg: '#ffffff', fg: '#0f0f0f', mark: 'YouTube', sub: 'PREMIUM · FAMILY', dot: '#ff0033' },
    plans: [
      { id: 'yt-1', label: mo(1), note: m('Individual', 'تکی'), usd: 3.5 },
      { id: 'yt-12', label: mo(12), note: m('Save 20%', '۲۰٪ تخفیف'), usd: 34 },
    ],
    stock: 150,
    rating: 4.7,
    sold: 11200,
    features: {
      en: ['Invite to your Google account', 'YouTube Music included', 'Delivered in 10 min', 'Full warranty'],
      fa: ['دعوت به اکانت گوگل شما', 'شامل یوتیوب موزیک', 'تحویل ۱۰ دقیقه‌ای', 'گارانتی کامل'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'netflix',
    cat: 'sub',
    name: m('Netflix Premium', 'نتفلیکس پریمیوم'),
    tagline: m('4K UHD · private profile', 'کیفیت 4K · پروفایل اختصاصی'),
    art: { bg: '#0a0a0a', fg: '#e50914', mark: 'NETFLIX', sub: 'PREMIUM · 4K', dark: true },
    plans: [
      { id: 'netflix-1', label: mo(1), note: m('Private profile', 'پروفایل اختصاصی'), usd: 5 },
      { id: 'netflix-3', label: mo(3), note: m('Save 13%', '۱۳٪ تخفیف'), usd: 13 },
    ],
    stock: 75,
    rating: 4.6,
    sold: 8800,
    features: {
      en: ['Private PIN-locked profile', 'Ultra HD 4K + HDR', 'Delivered instantly', 'Full warranty'],
      fa: ['پروفایل اختصاصی با پین', 'کیفیت 4K و HDR', 'تحویل آنی', 'گارانتی کامل'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'telegram-premium',
    cat: 'sub',
    name: m('Telegram Premium', 'تلگرام پریمیوم'),
    tagline: m('Direct gift · no login required', 'گیفت مستقیم · بدون نیاز به ورود'),
    art: { bg: 'linear-gradient(135deg,#1d1438,#6a4cff 55%,#2aabee)', fg: '#ffffff', mark: 'Telegram', sub: 'PREMIUM · GIFT', dot: '#38bdf8', dark: true },
    plans: [
      { id: 'tg-prem-3', label: mo(3), note: m('Direct gift', 'گیفت مستقیم'), usd: 13 },
      { id: 'tg-prem-6', label: mo(6), note: m('Most popular', 'محبوب‌ترین'), usd: 18 },
      { id: 'tg-prem-12', label: mo(12), note: m('Best value', 'به‌صرفه‌ترین'), usd: 32 },
    ],
    stock: 90,
    rating: 4.9,
    sold: 9400,
    badge: 'best',
    features: {
      en: ['Gifted directly to your @username', 'No login required', 'Delivered under 5 min', 'Full period warranty'],
      fa: ['ارسال مستقیم روی آیدی تلگرام', 'بدون نیاز به رمز یا ورود', 'تحویل زیر ۵ دقیقه', 'گارانتی کامل دوره'],
    },
    warranty: m('Full warranty', 'گارانتی کامل'),
  },
  {
    id: 'telegram-stars',
    cat: 'sub',
    name: m('Telegram Stars', 'تلگرام استارز'),
    tagline: m('Instant XTR · direct to @username', 'واریز آنی XTR · مستقیم روی آیدی'),
    art: { bg: 'linear-gradient(135deg,#2a1f08,#f59e0b 65%,#fde047)', fg: '#ffffff', mark: 'TG Stars', sub: 'INSTANT · XTR', dot: '#fef08a', dark: true },
    plans: [
      { id: 'tg-stars-250', label: m('250 Stars', '۲۵۰ استارز'), note: m('Instant', 'آنی'), usd: 5 },
      { id: 'tg-stars-1000', label: m('1,000 Stars', '۱,۰۰۰ استارز'), note: m('Popular', 'محبوب'), usd: 18 },
    ],
    stock: 200,
    rating: 4.9,
    sold: 6850,
    features: {
      en: ['Direct to your @username', 'Transparent pricing', 'Delivered under 5 min', 'Guaranteed delivery'],
      fa: ['واریز مستقیم روی آیدی شما', 'کارمزد شفاف و منصفانه', 'تحویل زیر ۵ دقیقه', 'تضمین کامل واریز'],
    },
    warranty: m('Delivery guarantee', 'تضمین واریز'),
  },
];

function badgeFromServer(sp: ShopProductView): Product['badge'] | undefined {
  const b = `${sp.badgeEn} ${sp.badgeFa}`.toLowerCase();
  if (sp.slug === 'vigas-api' || b.includes('0') || b.includes('zero')) return 'zero';
  if (b.includes('hot') || b.includes('پرفروش') || b.includes('داغ')) return 'hot';
  if (b.includes('new') || b.includes('جدید')) return 'new';
  if (b.includes('top') || b.includes('best') || b.includes('برگزیده')) return 'best';
  return undefined;
}

export function mergeCatalogProducts(serverProducts?: ShopProductView[]): Product[] {
  if (!serverProducts || serverProducts.length === 0) return PRODUCTS;
  const bySlug = new Map(PRODUCTS.map((p) => [p.id, p]));
  const merged: Product[] = [];
  for (const sp of serverProducts) {
    const base = bySlug.get(sp.slug);
    const cat: Exclude<Cat, 'all'> =
      sp.categorySlug === 'api' || sp.categorySlug === 'vigas-api'
        ? 'api'
        : sp.categorySlug === 'gift' || sp.categorySlug === 'giftcards'
          ? 'gift'
          : sp.categorySlug === 'sub' || sp.categorySlug === 'media'
            ? 'sub'
            : 'ai';

    const plans: Plan[] =
      sp.variants.length > 0
        ? sp.variants.map((v, idx) => {
            const basePlan = base?.plans[idx];
            const usdVal = Number((v.priceUsdMicros / 1_000_000).toFixed(2));
            return {
              id: v.id,
              label: { en: v.titleEn || basePlan?.label.en || 'Plan', fa: v.titleFa || basePlan?.label.fa || 'پلن' },
              note: { en: v.subtitleEn || basePlan?.note.en || '', fa: v.subtitleFa || basePlan?.note.fa || '' },
              usd: usdVal,
              was: basePlan?.was && basePlan.was > usdVal ? basePlan.was : undefined,
            };
          })
        : base?.plans ?? [];

    if (plans.length === 0) continue;

    merged.push({
      id: sp.slug,
      cat: base?.cat ?? cat,
      name: { en: sp.titleEn || base?.name.en || sp.slug, fa: sp.titleFa || base?.name.fa || sp.slug },
      tagline: { en: sp.subtitleEn || base?.tagline.en || '', fa: sp.subtitleFa || base?.tagline.fa || '' },
      art: base?.art ?? {
        bg: sp.coverTheme === 'light' ? '#ffffff' : '#141414',
        fg: sp.coverTheme === 'light' ? '#0d0d0d' : '#ffffff',
        mark: sp.brand || sp.titleEn,
        sub: (sp.categorySlug || 'STORE').toUpperCase(),
        dot: sp.brandColor || undefined,
        dark: sp.coverTheme !== 'light',
      },
      ...(sp.imageUrl?.trim() ? { imageUrl: sp.imageUrl.trim() } : {}),
      supplierType: sp.supplierType,
      requiresInput: sp.requiresInput,
      ...(sp.inputLabelFa || sp.inputLabelEn
        ? { inputLabel: { fa: sp.inputLabelFa || sp.inputLabelEn, en: sp.inputLabelEn || sp.inputLabelFa } }
        : {}),
      ...(sp.inputPlaceholder ? { inputPlaceholder: sp.inputPlaceholder } : {}),
      ...(sp.deliverableTitleFa || sp.deliverableTitleEn
        ? {
            deliverableTitle: {
              fa: sp.deliverableTitleFa || sp.deliverableTitleEn,
              en: sp.deliverableTitleEn || sp.deliverableTitleFa,
            },
          }
        : {}),
      ...(sp.deliverableFormatSample ? { deliverableFormatSample: sp.deliverableFormatSample } : {}),
      ...(sp.postPurchaseNoteFa || sp.postPurchaseNoteEn
        ? {
            postPurchaseNote: {
              fa: sp.postPurchaseNoteFa || sp.postPurchaseNoteEn,
              en: sp.postPurchaseNoteEn || sp.postPurchaseNoteFa,
            },
          }
        : {}),
      plans,
      stock: Math.max(0, sp.totalStock),
      rating: Number(sp.rating || base?.rating || 4.9),
      sold: Number(sp.soldCount ?? base?.sold ?? 100),
      badge: badgeFromServer(sp) ?? base?.badge,
      features: {
        en: sp.featuresEn.length > 0 ? sp.featuresEn : base?.features.en ?? ['Instant automated delivery', 'Full support via Telegram'],
        fa: sp.featuresFa.length > 0 ? sp.featuresFa : base?.features.fa ?? ['تحویل آنی خودکار پس از پرداخت', 'پشتیبانی کامل در تلگرام'],
      },
      warranty: {
        en: sp.warrantyEn || base?.warranty.en || 'Full warranty',
        fa: sp.warrantyFa || base?.warranty.fa || 'گارانتی کامل',
      },
    });
  }
  return merged.length > 0 ? merged : PRODUCTS;
}

export type PayMethod = 'wallet' | 'gateway' | 'card' | 'oxapay' | 'crypto' | 'stars' | 'gift';
export type OrderStatus = 'delivered' | 'processing' | 'review';
export type Order = {
  id: string;
  productId: string;
  planId: string;
  title?: T;
  qty: number;
  usd: number;
  method: PayMethod;
  status: OrderStatus;
  date: string;
  code: string;
  activationInstructions?: string;
  postPurchaseNote?: string;
  supplierStatus?: string;
  supplierOrderId?: string;
  gift?: T;
};

export type Txn = {
  id: string;
  kind: 'topup' | 'purchase' | 'refund' | 'referral' | 'task';
  usd: number;
  method?: PayMethod | 'ref';
  title: T;
  date: string;
};

export const genCode = (prefix = 'VG') => {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => c[Math.floor(Math.random() * c.length)]).join('');
  return `${prefix}-${part()}-${part()}-${part()}`;
};

export const CRYPTO = [
  { id: 'usdt-trc', coin: 'USDT', net: 'TRC20', color: '#26a17b', addr: 'TQ7mVxg3Hn9wUe2kZsYB4pRf8cLd1aKjEo', rate: 1 },
  { id: 'usdt-bep', coin: 'USDT', net: 'BEP20', color: '#f3ba2f', addr: '0x8f3C9a12bE07d4c55A1f9E3b6D2a7C90e4B1f3aD', rate: 1 },
  { id: 'ton', coin: 'TON', net: 'TON', color: '#0098ea', addr: 'UQBv3kF9s2Lw8XcPq1nZr7HtYd4MeA6JgW0oKu5iVbTyN', rate: 0.19 },
  { id: 'trx', coin: 'TRX', net: 'TRC20', color: '#ef0027', addr: 'TQ7mVxg3Hn9wUe2kZsYB4pRf8cLd1aKjEo', rate: 3.6 },
] as const;

export const DEST_CARD = { number: '6037 9975 4821 3306', bank: m('Bank Melli', 'بانک ملی'), holder: m('Vigas Co.', 'شرکت ویگاس') };

export const DEFAULT_SHOP_SETTINGS: ShopSettingsData = {
  shopNameFa: 'ویگاس استور',
  shopNameEn: 'Vigas Store',
  botUsername: 'vigasai',
  channelUsername: 'VigasChannel',
  channelUrl: 'https://t.me/VigasChannel',
  groupUsername: 'VigasGroup',
  groupUrl: 'https://t.me/VigasGroup',
  supportUsername: 'vigas_support',
  requireJoinTg: true,
  requireJoinWeb: false,
  usdToIrtRate: TOMAN_PER_USD,
  starsPerUsd: 55,
  maxBonusPct: 30,
  referralPct: 5,
  dailyBonusCapIrt: 250_000,
  dailyBonusCapUsdMicros: 3_000_000,
  cardNumber: DEST_CARD.number,
  cardHolder: DEST_CARD.holder.fa,
  bankName: DEST_CARD.bank.fa,
  usdtTrc20Address: CRYPTO[0].addr,
  tonAddress: CRYPTO[2].addr,
  hasOxapayKey: false,
  hasProdSellerKey: false,
  defaultProfitMarginPct: 30,
  lowBalanceAlertUsd: 10,
  promoBannerFa: '',
  promoBannerEn: '',
  promoCode: 'WELCOME10',
};

/* ───────────── Tasks (earn) ───────────── */

export type Prize =
  | { type: 'cash' }
  | { type: 'product'; productId: string; label: T }
  | { type: 'discount'; percent: number; scope: T; cat?: Exclude<Cat, 'all'> }
  | { type: 'none' };

export type TaskKind = 'channel' | 'group' | 'app' | 'follow' | 'invite';
export type TaskStatus = 'todo' | 'started' | 'checking' | 'done' | 'review' | 'failed';
export type Task = {
  id: string;
  kind: TaskKind;
  title: T;
  desc: T;
  handle: string;
  reward: number;
  prize?: Prize;
  color: string;
  imageUrl?: string;
  targetUrl?: string;
  needsEmail?: boolean;
  instant?: boolean;
  progress?: [number, number];
  tag?: 'hot' | 'new';
};

export const TASKS: Task[] = [
  {
    id: 'ch-vigas',
    kind: 'channel',
    title: m('Join the Vigas channel', 'عضویت در کانال ویگاس'),
    desc: m('Drops, deals and price alerts first.', 'تخفیف‌ها و محصولات جدید را زودتر از همه ببینید.'),
    handle: '@vigas_ai',
    reward: 0.3,
    color: '#2aabee',
  },
  {
    id: 'gr-vigas',
    kind: 'group',
    title: m('Join the Vigas community', 'عضویت در گروه گفتگوی ویگاس'),
    desc: m('Ask questions and help other builders.', 'سؤال بپرسید و با بقیه کاربران گفتگو کنید.'),
    handle: '@vigas_chat',
    reward: 0.3,
    color: '#2aabee',
  },
  {
    id: 'app-kipo',
    kind: 'app',
    title: m('Install Kipo Wallet & sign up', 'نصب اپ کیپو والت و ثبت‌نام'),
    desc: m('Download the app, create an account and submit the email you used.', 'اپ را دانلود کنید، ثبت‌نام کنید و ایمیلی که با آن ثبت‌نام کردید را وارد کنید.'),
    handle: 'Kipo Wallet',
    reward: 3,
    prize: { type: 'product', productId: 'spotify', label: m('Spotify Premium · 1 month', 'اسپاتیفای پریمیوم ۱ ماهه') },
    color: '#7c5cff',
    needsEmail: true,
    tag: 'hot',
  },
  {
    id: 'app-vigas',
    kind: 'app',
    title: m('Create a Vigas API account', 'ساخت حساب در Vigas API'),
    desc: m('Sign up at vigas.app and get $5 of free credit on top.', 'در vigas.app ثبت‌نام کنید و ۵ دلار اعتبار رایگان هم بگیرید.'),
    handle: 'vigas.app',
    reward: 1,
    color: '#ff5b1f',
    needsEmail: true,
    tag: 'new',
  },
  {
    id: 'ch-ainews',
    kind: 'channel',
    title: m('Join AI News FA', 'عضویت در کانال اخبار هوش مصنوعی'),
    desc: m('Daily digest of model launches.', 'خلاصه روزانه خبرهای مدل‌های جدید.'),
    handle: '@ai_news_fa',
    reward: 2,
    prize: { type: 'discount', percent: 20, scope: m('Gift cards', 'گیفت کارت‌ها'), cat: 'gift' },
    color: '#2aabee',
  },
  {
    id: 'x-vigas',
    kind: 'follow',
    title: m('Follow Vigas on X', 'فالو کردن ویگاس در X'),
    desc: m('Benchmarks and router stats every week.', 'بنچمارک‌ها و آمار هفتگی مدل‌ها.'),
    handle: '@vigas_ai',
    reward: 0.2,
    color: '#111111',
  },
  {
    id: 'invite-3',
    kind: 'invite',
    title: m('Invite 3 friends', 'دعوت از ۳ دوست'),
    desc: m('They join through your link and make a first purchase.', 'با لینک شما وارد شوند و اولین خریدشان را انجام دهند.'),
    handle: 't.me/vigasai?start=vigas',
    reward: 9,
    prize: { type: 'product', productId: 'chatgpt', label: m('ChatGPT Plus · 1 month', 'ChatGPT Plus یک ماهه') },
    color: '#dcae5c',
    progress: [1, 3],
  },
];

/* ───────────── Reward boxes (multi-task quests) ───────────── */

export type Quest = {
  id: string;
  title: T;
  desc: T;
  prize: Prize;
  value: number;
  tasks: Task[];
  theme: string;
  imageUrl?: string;
  lockedBy?: string;
  ends: T;
  tag?: T;
};

const none: Prize = { type: 'none' };
const sub = (id: string, kind: TaskKind, title: T, handle: string, color: string, extra: Partial<Task> = {}): Task => ({
  id,
  kind,
  title,
  desc: m('', ''),
  handle,
  reward: 0,
  prize: none,
  color,
  ...extra,
});

export const QUESTS: Quest[] = [
  {
    id: 'box-gemini',
    title: m('Gemini box', 'باکس Gemini'),
    desc: m('Finish 4 quick tasks and get Google AI Pro for 6 months — on us.', '۴ تسک ساده را انجام بده و اشتراک ۶ ماهه Google AI Pro را هدیه بگیر.'),
    prize: { type: 'product', productId: 'gemini', label: m('Google AI Pro · 6 months', 'اشتراک Gemini ۶ ماهه') },
    value: 48,
    theme: 'linear-gradient(140deg,#1b2a6b 0%,#4c6ef5 55%,#a78bfa 100%)',
    ends: m('2 days left', '۲ روز باقی‌مانده'),
    tag: m('Most popular', 'محبوب‌ترین'),
    tasks: [
      sub('qg-ch', 'channel', m('Join @vigas_ai', 'عضویت در کانال @vigas_ai'), '@vigas_ai', '#2aabee'),
      sub('qg-gr', 'group', m('Join @vigas_chat', 'عضویت در گروه @vigas_chat'), '@vigas_chat', '#2aabee'),
      sub('qg-x', 'follow', m('Follow @vigas_ai on X', 'فالو @vigas_ai در X'), '@vigas_ai', '#111111'),
      sub('qg-app', 'app', m('Sign up on Kipo Wallet', 'ثبت‌نام در کیپو والت'), 'Kipo Wallet', '#7c5cff', {
        needsEmail: true,
        instant: true,
        desc: m('Install, sign up and submit your email.', 'اپ را نصب و ثبت‌نام کنید و ایمیل را وارد کنید.'),
      }),
    ],
  },
  {
    id: 'box-50',
    title: m('50% off box', 'باکس تخفیف ۵۰٪'),
    desc: m('Unlock a one-time 50% discount code on any AI tool.', 'یک کد تخفیف ۵۰ درصدی یک‌بارمصرف برای همه ابزارهای هوش مصنوعی.'),
    prize: { type: 'discount', percent: 50, scope: m('AI tools', 'ابزارهای هوش مصنوعی'), cat: 'ai' },
    value: 30,
    theme: 'linear-gradient(140deg,#3a1608 0%,#ff5b1f 60%,#ffb27a 100%)',
    ends: m('5 days left', '۵ روز باقی‌مانده'),
    tasks: [
      sub('q5-ch', 'channel', m('Join @ai_tools_fa', 'عضویت در کانال @ai_tools_fa'), '@ai_tools_fa', '#2aabee'),
      sub('q5-gr', 'group', m('Join @prompt_lab', 'عضویت در گروه @prompt_lab'), '@prompt_lab', '#2aabee'),
      sub('q5-ig', 'follow', m('Follow @vigas.store on Instagram', 'فالو @vigas.store در اینستاگرام'), '@vigas.store', '#d62976'),
      sub('q5-app', 'app', m('Create a Vigas API account', 'ساخت حساب Vigas API'), 'vigas.app', '#ff5b1f', {
        needsEmail: true,
        instant: true,
        desc: m('Sign up at vigas.app and submit your email.', 'در vigas.app ثبت‌نام کنید و ایمیل را وارد کنید.'),
      }),
    ],
  },
  {
    id: 'box-claude',
    title: m('Claude box', 'باکس Claude'),
    desc: m('Unlocks after the Gemini box. Claude Pro for a month.', 'بعد از باکس Gemini باز می‌شود. اشتراک یک‌ماهه Claude Pro.'),
    prize: { type: 'product', productId: 'claude', label: m('Claude Pro · 1 month', 'Claude Pro یک ماهه') },
    value: 20,
    theme: 'linear-gradient(140deg,#2a1d14 0%,#d97757 70%,#f0e9df 120%)',
    lockedBy: 'box-gemini',
    ends: m('New this week', 'جدید این هفته'),
    tasks: [
      sub('qc-ch', 'channel', m('Join @claude_fa', 'عضویت در کانال @claude_fa'), '@claude_fa', '#2aabee'),
      sub('qc-gr', 'group', m('Join @vibe_coders', 'عضویت در گروه @vibe_coders'), '@vibe_coders', '#2aabee'),
      sub('qc-x', 'follow', m('Follow @vigas_ai on X', 'فالو @vigas_ai در X'), '@vigas_ai', '#111111'),
      sub('qc-app', 'app', m('Sign up on Kipo Wallet', 'ثبت‌نام در کیپو والت'), 'Kipo Wallet', '#7c5cff', { needsEmail: true, instant: true }),
    ],
  },
];

export const ALL_TASKS: Task[] = [...TASKS, ...QUESTS.flatMap((q) => q.tasks)];

export type Coupon = { code: string; percent: number; scope: T; cat?: Exclude<Cat, 'all'>; used: boolean; from: T };

function mapServerTask(def: ShopFigmaTaskDef): Task {
  return {
    id: def.id,
    kind: def.kind,
    title: { en: def.title.en || def.title.fa, fa: def.title.fa || def.title.en },
    desc: { en: def.desc.en || def.desc.fa || '', fa: def.desc.fa || def.desc.en || '' },
    handle: def.handle || '',
    reward: Number(def.rewardUsd || 0),
    prize: def.prize as Prize | undefined,
    color: def.color || '#2aabee',
    ...(def.imageUrl ? { imageUrl: def.imageUrl } : {}),
    ...(def.targetUrl ? { targetUrl: def.targetUrl } : {}),
    ...(def.needsEmail ? { needsEmail: true } : {}),
    ...(def.instant ? { instant: true } : {}),
    ...(def.progressTarget ? { progress: [0, def.progressTarget] as [number, number] } : {}),
    ...(def.tag ? { tag: def.tag } : {}),
  };
}

export function mapEngagementTasks(defs?: ShopFigmaTaskDef[]): Task[] {
  if (!defs || defs.length === 0) return TASKS;
  return defs.map(mapServerTask);
}

export function mapEngagementQuests(defs?: ShopQuestDef[]): Quest[] {
  if (!defs || defs.length === 0) return QUESTS;
  const active = defs.filter((q) => q.enabled !== false);
  if (active.length === 0) return [];
  return active.map((q) => ({
    id: q.id,
    title: { en: q.title.en || q.title.fa, fa: q.title.fa || q.title.en },
    desc: { en: q.desc.en || q.desc.fa || '', fa: q.desc.fa || q.desc.en || '' },
    prize: q.prize as Prize,
    value: Number(q.valueUsd || 0),
    theme: q.theme || 'linear-gradient(140deg,#1b2a6b 0%,#4c6ef5 55%,#a78bfa 100%)',
    ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
    ...(q.lockedBy ? { lockedBy: q.lockedBy } : {}),
    ends: { en: q.ends.en || q.ends.fa || '', fa: q.ends.fa || q.ends.en || '' },
    ...(q.tag ? { tag: { en: q.tag.en || q.tag.fa, fa: q.tag.fa || q.tag.en } } : {}),
    tasks: (q.tasks ?? []).map(mapServerTask),
  }));
}
