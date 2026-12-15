import { z } from 'zod';

export type ServiceType = 'PRABAYAR' | 'PASCABAYAR';
export type RecordStatus = 'ACTIVE' | 'INACTIVE';
export type ProductStatus = 'ACTIVE' | 'DISRUPTED' | 'INACTIVE';
export type MarginType = 'NOMINAL' | 'PERCENT';

export type OrderStatus =
  | 'MENUNGGU_KONFIRMASI'
  | 'DIBAYAR'
  | 'DIPROSES'
  | 'SUKSES'
  | 'GAGAL'
  | 'PERLU_REFUND'
  | 'REFUND_SELESAI'
  | 'EXPIRED'
  | 'DIBATALKAN';

export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CustomerStatus = 'ACTIVE' | 'BLOCKED';
export type CustomerVerificationStatus = 'UNVERIFIED' | 'VERIFIED';

export type FieldType =
  | 'text'
  | 'number'
  | 'phone'
  | 'email'
  | 'select'
  | 'radio'
  | 'textarea'
  | 'checkbox';

export interface FieldOption {
  label: string;
  value: string;
}

export interface ServiceFieldConfig {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  regex?: string;
  minLength?: number;
  maxLength?: number;
  options?: FieldOption[];
  sortOrder: number;
  showInWa: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  iconKey: string;
  iconColor: string;
  showInMenu: boolean;
  sortOrder: number;
  status: RecordStatus;
}

export interface ServiceItem {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  type: ServiceType;
  isPulsaOperator?: boolean;
  supportsCheckId?: boolean;
  iconKey: string;
  imageUrl?: string;
  headerBannerUrl?: string;
  accentColor: string;
  featuredOrder: number | null;
  popularPanelGroup?: string | null;
  description: string;
  howToFindId?: string;
  faq?: { q: string; a: string }[];
  fieldConfig: ServiceFieldConfig[];
  numberPrefixes: string[];
  status: RecordStatus;
  soldCount?: number;
  startingPrice?: number;
}

export interface ProductPublic {
  id: string;
  serviceId: string;
  name: string;
  group: string;
  description: string;
  validity?: string;
  sellingPrice: number;
  adminFee: number;
  status: ProductStatus;
  sortOrder: number;
  extraFieldConfig?: ServiceFieldConfig[];
}

export interface ProductAdmin extends ProductPublic {
  supplierSku: string;
  costPrice: number;
  marginType: MarginType;
  marginValue: number;
}

export interface PaymentAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  qrisImageUrl?: string;
  sortOrder: number;
  status: RecordStatus;
}

export interface Customer {
  id: string;
  name: string;
  whatsapp: string;
  email?: string;
  notes?: string;
  status: CustomerStatus;
  verificationStatus: CustomerVerificationStatus;
  verifiedByAdminId?: string;
  verifiedAt?: string;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  orderCount?: number;
  totalSpend?: number;
}

export interface OrderLogEntry {
  id: string;
  orderId: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  orderCode: string;
  orderToken: string;
  customerId: string;
  customerName: string;
  customerWhatsapp: string;
  customerEmail?: string;
  serviceId: string;
  serviceName: string;
  serviceSlug: string;
  productId: string;
  productName: string;
  targetData: Record<string, string | boolean>;
  targetSummary: string;
  waMessage: string;
  sellingPrice: number;
  adminFee: number;
  costPrice: number;
  totalAmount: number;
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  status: OrderStatus;
  serialNumber?: string;
  supplierRef?: string;
  expiresAt: string;
  paidAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentVerification {
  id: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  customerWhatsapp: string;
  totalAmount: number;
  status: VerificationStatus;
  proofUrl?: string;
  proofNote?: string;
  amountReceived?: number;
  paymentMethod?: string;
  rejectReason?: string;
  verifiedByAdminEmail?: string;
  verifiedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'SUPERADMIN' | 'ADMIN';
  active: boolean;
  lastLoginAt?: string | null;
}

export interface AdminActivityLog {
  id: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
  createdAt: string;
}

export interface BannerItem {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  linkSlug: string;
  sortOrder: number;
  status: RecordStatus;
}

export interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverUrl?: string;
  status: RecordStatus;
  createdAt: string;
}

export interface AppSettingsPublic {
  brandName: string;
  adminWhatsapp: string;
  topbarNote: string;
  footerCopyright: string;
  socialLinks: { label: string; url: string }[];
  orderExpireMinutes: number;
}

export interface AppSettingsAdmin extends AppSettingsPublic {
  waOrderTemplate: string;
  waPaymentInstructionTemplate: string;
  waReceiptTemplate: string;
  defaultMarginType: MarginType;
  defaultMarginValue: number;
  minSupplierBalanceAlert: number;
  supplierBalance: number;
  supplierSandboxMode: boolean;
  autoProcessAfterApprove: boolean;
  digiflazzUsernameMasked: string;
  digiflazzKeyConfigured: boolean;
}

export interface SearchLogItem {
  term: string;
  count: number;
  lastAt: string;
}

export function normalizeWhatsappId(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function formatWhatsappDisplay(input: string): string {
  const norm = normalizeWhatsappId(input);
  if (!norm) return '';
  const local = norm.startsWith('62') ? `0${norm.slice(2)}` : norm;
  if (local.length >= 11) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  return local;
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function buildDynamicTargetSchema(fields: ServiceFieldConfig[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    if (field.type === 'checkbox') {
      let schema: z.ZodTypeAny = z.boolean();
      if (field.required) {
        schema = z.boolean().refine((v) => v === true, {
          message: `${field.label} wajib dicentang`,
        });
      }
      shape[field.key] = schema;
      continue;
    }

    let strSchema = z.string().trim();
    if (field.required) {
      strSchema = strSchema.min(1, `${field.label} wajib diisi`);
    }
    if (field.minLength && field.minLength > 0) {
      if (field.required) {
        strSchema = strSchema.min(
          field.minLength,
          `${field.label} minimal ${field.minLength} karakter`
        );
      }
    }
    if (field.maxLength && field.maxLength > 0) {
      strSchema = strSchema.max(
        field.maxLength,
        `${field.label} maksimal ${field.maxLength} karakter`
      );
    }
    if (field.type === 'email') {
      strSchema = field.required
        ? strSchema.email(`${field.label} tidak valid`)
        : strSchema.refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
            message: `${field.label} tidak valid`,
          });
    }
    if (field.type === 'number') {
      strSchema = strSchema.refine((v) => (!v && !field.required) || /^\d+$/.test(v), {
        message: `${field.label} hanya boleh berisi angka`,
      });
    }
    if (field.type === 'phone') {
      strSchema = strSchema.refine(
        (v) => {
          if (!v && !field.required) return true;
          const norm = normalizeWhatsappId(v);
          return /^628\d{7,12}$/.test(norm);
        },
        { message: `${field.label} harus nomor HP Indonesia yang valid (08xx / 628xx)` }
      );
    }
    if (field.regex) {
      try {
        const re = new RegExp(field.regex);
        strSchema = strSchema.refine((v) => (!v && !field.required) || re.test(v), {
          message: `Format ${field.label} tidak sesuai`,
        });
      } catch {
        // Ignore invalid custom regex pattern
      }
    }
    shape[field.key] = field.required ? strSchema : strSchema.optional().default('');
  }
  return z.object(shape);
}
