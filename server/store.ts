import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatRupiah,
  normalizeWhatsappId,
  type MarginType,
  type OrderItem,
  type ProductAdmin,
  type ServiceItem,
} from '../src/types/ppob.ts';
import { createSeedData, type DatabaseState } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'paygo-db.json');

let stateCache: DatabaseState | null = null;

function ensureDbDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

const PAYGO_INSTAGRAM_URL = 'https://www.instagram.com/paygo_digital?hvrq=MW4yMGdxcTY2ejZseA==';
const DEFAULT_WA_ORDER_TEMPLATE =
  'Halo Admin {brand}! 👋\n\nSaya ingin melakukan pemesanan layanan digital dengan detail sebagai berikut:\n\n🛍️ *Detail Pesanan*\n- Layanan: {layanan}\n- Produk: {produk}\n{data_pesanan}\n- Total Pembayaran: *{total}*\n\n📝 *Data Pemesan*\n- Nama: {nama}\n- No. WhatsApp: {whatsapp}\n- Kode Order: {kode_order}\n\nMohon informasi mengenai metode pembayaran yang tersedia beserta nomor rekening atau QRIS untuk menyelesaikan transaksi.\n\nSaya menunggu konfirmasi dari Admin {brand}.\n\nTerima kasih atas bantuannya! 🙏\n\n*{brand} — Your Digital Needs, Made Easy!* 🚀';

const PAYGO_PLN_BANNER_IMAGE = '/assets/aistudio/image_7f307b04.png';
const PAYGO_EWALLET_BANNER_IMAGE = '/assets/aistudio/image_a15a3241.png';
const PAYGO_MLBB_BANNER_IMAGE = '/assets/aistudio/image_17db5fda.png';
const PAYGO_FF_BANNER_IMAGE = '/assets/aistudio/image_c74b55d0.png';

export function getDb(): DatabaseState {
  if (stateCache) return stateCache;
  ensureDbDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      let changed = false;
      const links = parsed.settings?.socialLinks;
      if (Array.isArray(links)) {
        const nextLinks = links.map((item) => {
          if (
            item.label.toLowerCase().includes('instagram') &&
            (item.url === 'https://instagram.com' || item.url === 'https://www.instagram.com')
          ) {
            changed = true;
            return { ...item, url: PAYGO_INSTAGRAM_URL };
          }
          return item;
        });
        if (!nextLinks.some((item) => item.label.toLowerCase().includes('instagram'))) {
          nextLinks.unshift({ label: 'Instagram', url: PAYGO_INSTAGRAM_URL });
          changed = true;
        }
        if (changed) {
          parsed.settings.socialLinks = nextLinks;
        }
      }
      if (
        parsed.settings &&
        (!parsed.settings.waOrderTemplate ||
          parsed.settings.waOrderTemplate.startsWith('Halo Admin {brand}, saya ingin order:'))
      ) {
        parsed.settings.waOrderTemplate = DEFAULT_WA_ORDER_TEMPLATE;
        changed = true;
      }
      if (Array.isArray(parsed.banners)) {
        for (const banner of parsed.banners) {
          if (
            banner.id === 'ban-3' &&
            banner.imageUrl === '/src/assets/images/hero_utility_bills_1797237138821.jpg'
          ) {
            banner.imageUrl = PAYGO_PLN_BANNER_IMAGE;
            changed = true;
          }
          if (
            banner.id === 'ban-1' &&
            banner.imageUrl === '/src/assets/images/hero_ppob_digital_hub_1797237139267.jpg'
          ) {
            banner.imageUrl = PAYGO_EWALLET_BANNER_IMAGE;
            changed = true;
          }
          if (
            banner.id === 'ban-mlbb' &&
            banner.imageUrl === '/src/assets/images/mobile_legends_crest_1797238372928.jpg'
          ) {
            banner.imageUrl = PAYGO_MLBB_BANNER_IMAGE;
            changed = true;
          }
          if (
            banner.id === 'ban-hok' &&
            banner.imageUrl === '/src/assets/images/honor_of_kings_hero_1797238371888.jpg'
          ) {
            banner.id = 'ban-ff';
            banner.imageUrl = PAYGO_FF_BANNER_IMAGE;
            banner.title = 'Top Up Diamond Free Fire & Membership Resmi';
            banner.subtitle =
              'Isi Diamond dan Membership Free Fire tanpa login, diproses cepat setelah konfirmasi WhatsApp.';
            banner.linkSlug = '/order/free-fire';
            changed = true;
          }
        }
      }
      if (changed) {
        stateCache = parsed;
        saveDb(parsed);
        return stateCache;
      }
      stateCache = parsed;
      return stateCache;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  stateCache = createSeedData();
  saveDb(stateCache);
  return stateCache;
}

export function saveDb(next: DatabaseState): void {
  stateCache = next;
  ensureDbDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function computeSellingPrice(
  costPrice: number,
  marginType: MarginType,
  marginValue: number
): number {
  if (marginType === 'PERCENT') {
    return Math.ceil(costPrice + (costPrice * marginValue) / 100);
  }
  return Math.ceil(costPrice + marginValue);
}

export function sanitizePlainText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isLikelySpamInput(val: string): boolean {
  const s = val.trim();
  if (!s) return false;
  if (/https?:\/\/|www\./i.test(s)) return true;
  if (/(.)\1{7,}/.test(s)) return true;
  if (/script|javascript:|onerror=|onload=/i.test(s)) return true;
  return false;
}

export function generateOrderCode(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TRX-${yy}${mm}${dd}-${rand}`;
}

export function generateOrderToken(): string {
  return `tk_${crypto.randomBytes(24).toString('hex')}`;
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const db = getDb();
  const now = Date.now();
  db.rateLimits = db.rateLimits.filter((r) => now - r.windowStart < windowMs);
  const existing = db.rateLimits.find((r) => r.key === key);
  if (!existing) {
    db.rateLimits.push({ key, count: 1, windowStart: now });
    saveDb(db);
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  saveDb(db);
  return true;
}

export function renderWaTemplate(
  template: string,
  vars: Record<string, string>
): string {
  let result = template;
  for (const [k, v] of Object.entries(vars)) {
    result = result.replaceAll(`{${k}}`, v);
  }
  return result;
}

export function formatTargetLines(
  service: ServiceItem,
  product: ProductAdmin,
  targetData: Record<string, string | boolean>
): { lines: string; summary: string } {
  const allFields = [...service.fieldConfig, ...(product.extraFieldConfig ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const waLines: string[] = [];
  const summaryParts: string[] = [];

  for (const field of allFields) {
    const rawVal = targetData[field.key];
    if (rawVal === undefined || rawVal === '' || rawVal === false) continue;
    const strVal =
      field.type === 'phone' && typeof rawVal === 'string'
        ? normalizeWhatsappId(rawVal)
        : String(rawVal);
    summaryParts.push(strVal);
    if (field.showInWa) {
      waLines.push(`- ${field.label}: ${strVal}`);
    }
  }

  return {
    lines: waLines.length > 0 ? waLines.join('\n') : `- Tujuan: ${summaryParts.join(' / ')}`,
    summary: summaryParts.join(' · ') || '-',
  };
}

export function getServiceSoldMap(db: DatabaseState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const ord of db.orders) {
    if (!ord.deletedAt && ord.status === 'SUKSES') {
      map[ord.serviceId] = (map[ord.serviceId] || 0) + 1;
    }
  }
  return map;
}

export function getServiceMinPriceMap(db: DatabaseState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const prod of db.products) {
    if (prod.status === 'INACTIVE') continue;
    if (prod.sellingPrice <= 0) continue;
    const prev = map[prod.serviceId];
    if (prev === undefined || prod.sellingPrice < prev) {
      map[prod.serviceId] = prod.sellingPrice;
    }
  }
  return map;
}

// ProviderService Adapter (Digiflazz Sandbox / Live Ready)
export const ProviderService = {
  async checkAccountId(serviceSlug: string, targetData: Record<string, string | boolean>) {
    const seedVal = Object.values(targetData).join('');
    const hash = crypto.createHash('md5').update(`${serviceSlug}:${seedVal}`).digest('hex');
    const suffix = hash.slice(0, 4).toUpperCase();

    if (serviceSlug === 'token-listrik-pln') {
      const meter = String(targetData.meter_no ?? '');
      if (meter.length < 11) {
        return { valid: false, message: 'Nomor meter PLN harus 11–12 digit' };
      }
      return {
        valid: true,
        accountName: `BPL-${suffix} / R1M / 1300VA`,
        message: 'ID Pelanggan PLN ditemukan',
      };
    }

    const sampleNames = [
      'AetherKnight',
      'NusaProPlayer',
      'CyberGaruda',
      'ValkyrieID',
      'PayGoWarrior',
      'RajaMabar',
    ];
    const idx = parseInt(hash.slice(0, 2), 16) % sampleNames.length;
    return {
      valid: true,
      accountName: `${sampleNames[idx]}_${suffix}`,
      message: 'Akun ditemukan dan aktif',
    };
  },

  async inquirePostpaid(serviceSlug: string, customerNo: string, extraLabel?: string) {
    const hash = crypto.createHash('md5').update(`${serviceSlug}:${customerNo}`).digest('hex');
    const baseNum = (parseInt(hash.slice(0, 4), 16) % 24) + 5;
    const billAmount = baseNum * 15000;
    const adminFee = 2500;
    const totalAmount = billAmount + adminFee;
    const names = ['Budi Santoso', 'Siti Aminah', 'Hendro Wibowo', 'Dewi Lestari', 'Agus Salim'];
    const customerName = names[parseInt(hash.slice(4, 6), 16) % names.length];

    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const period = `${months[now.getMonth()]} ${now.getFullYear()}`;

    return {
      id: `inq_${crypto.randomBytes(10).toString('hex')}`,
      serviceSlug,
      customerNo,
      customerName: extraLabel ? `${customerName} (${extraLabel})` : customerName,
      period,
      billAmount,
      adminFee,
      totalAmount,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
  },

  async executeTopup(order: OrderItem, db: DatabaseState) {
    // Idempotency guard: if already sent to supplier with terminal/processing ref, do not resend
    if (order.supplierRef && ['DIPROSES', 'SUKSES'].includes(order.status)) {
      return {
        ok: true,
        status: order.status,
        serialNumber: order.serialNumber,
        supplierRef: order.supplierRef,
      };
    }

    const supplierRef = order.supplierRef || `DGF-${order.orderCode}`;
    const randSn = crypto.randomBytes(5).toString('hex').toUpperCase();
    const isToken = order.serviceSlug === 'token-listrik-pln';
    const sn = isToken
      ? `${randSn.slice(0, 4)}-${randSn.slice(4, 8)}-${Math.floor(1000 + Math.random() * 8999)}-${Math.floor(1000 + Math.random() * 8999)}-9201`
      : `SN-${order.serviceSlug.toUpperCase().slice(0, 4)}-${randSn}`;

    // Deduct supplier balance in sandbox
    if (db.settings.supplierBalance >= order.costPrice) {
      db.settings.supplierBalance -= order.costPrice;
    }

    return {
      ok: true,
      status: 'SUKSES' as const,
      serialNumber: sn,
      supplierRef,
    };
  },

  async syncProductsFromSupplier(db: DatabaseState) {
    let updatedCount = 0;
    for (const prod of db.products) {
      if (prod.costPrice > 0) {
        prod.sellingPrice = computeSellingPrice(
          prod.costPrice,
          prod.marginType,
          prod.marginValue
        );
        updatedCount += 1;
      }
    }
    return {
      synced: updatedCount,
      supplierBalance: db.settings.supplierBalance,
      mode: db.settings.supplierSandboxMode ? 'SANDBOX' : 'LIVE',
    };
  },
};

export function buildReceiptVars(order: OrderItem, db: DatabaseState): Record<string, string> {
  const accountsText = db.paymentAccounts
    .filter((a) => a.status === 'ACTIVE')
    .map((a) => `• ${a.bankName}: ${a.accountNumber} a.n ${a.accountHolder}`)
    .join('\n');

  return {
    brand: db.settings.brandName,
    layanan: order.serviceName,
    produk: order.productName,
    data_pesanan: order.targetSummary,
    total: formatRupiah(order.totalAmount),
    kode_order: order.orderCode,
    nama: order.customerName,
    whatsapp: order.customerWhatsapp,
    sn: order.serialNumber || '-',
    rekening: accountsText || 'Hubungi admin untuk nomor rekening',
  };
}
