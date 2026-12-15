import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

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

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'superadmin';
  is_active: boolean;
}

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  icon_key: string;
  icon_color: string;
  sort_order: number;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface ProductRow {
  id: string;
  service_id: string | null;
  sku_code: string;
  name: string;
  group_name: string;
  base_price: number;
  selling_price: number;
  admin_fee: number;
  status: 'ACTIVE' | 'DISRUPTED' | 'INACTIVE';
  sort_order: number;
}

export interface OrderRow {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  product_name: string;
  target_number: string;
  amount: number;
  status: OrderStatus;
  notes: string | null;
  created_at: string;
}

export interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  total_orders: number;
  total_spent: number;
  status: 'ACTIVE' | 'BLOCKED';
  created_at: string;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}
