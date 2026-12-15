import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  type AdminActivityLog,
  type AdminUser,
  type AppSettingsAdmin,
  type ArticleItem,
  type BannerItem,
  type CategoryItem,
  type Customer,
  type MarginType,
  type OrderItem,
  type OrderLogEntry,
  type OrderStatus,
  type PaymentAccount,
  type PaymentVerification,
  type ProductAdmin,
  type ServiceItem,
} from '../../types/ppob.ts';
import { ServiceFormBuilder } from './ServiceFormBuilder.tsx';
import { PayGoLogo } from '../../components/BrandIcons.tsx';

type AdminMenu =
  | 'overview'
  | 'categories'
  | 'services'
  | 'products'
  | 'payment_accounts'
  | 'orders'
  | 'verifications'
  | 'customers'
  | 'banners'
  | 'articles'
  | 'reports'
  | 'settings';

interface DashboardSnapshot {
  categories: CategoryItem[];
  services: ServiceItem[];
  products: ProductAdmin[];
  paymentAccounts: PaymentAccount[];
  customers: Customer[];
  orders: OrderItem[];
  orderLogs: OrderLogEntry[];
  verifications: PaymentVerification[];
  banners: BannerItem[];
  articles: ArticleItem[];
  settings: AppSettingsAdmin;
  admins: AdminUser[];
  adminActivityLogs: AdminActivityLog[];
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminPanel({ secretPath }: { secretPath: string }) {
  const apiBase = `/api${secretPath}`;

  // Session token kept strictly in React state memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [adminSession, setAdminSession] = useState<{
    email: string;
    name: string;
    role: 'SUPERADMIN' | 'ADMIN';
  } | null>(null);

  const [authStatus, setAuthStatus] = useState<{
    needsSetup: boolean;
    firebaseConfigured: boolean;
  } | null>(null);
  const [loginEmail, setLoginEmail] = useState('admin@pay-go.id');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeMenu, setActiveMenu] = useState<AdminMenu>('overview');
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [toast, setToast] = useState('');

  // Sub-state filters & modals
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);

  const [verTab, setVerTab] = useState<'payments' | 'customers'>('payments');
  const [verFilter, setVerFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [approveTarget, setApproveTarget] = useState<PaymentVerification | null>(null);
  const [approveAmount, setApproveAmount] = useState('');
  const [approveMethod, setApproveMethod] = useState('Bank BCA');
  const [approveNote, setApproveNote] = useState('');
  const [rejectTarget, setRejectTarget] = useState<PaymentVerification | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [custSearch, setCustSearch] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<Partial<Customer> | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

  const [editingCategory, setEditingCategory] = useState<Partial<CategoryItem> | null>(null);
  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(null);
  const [prefixInput, setPrefixInput] = useState('');

  const [productServiceFilter, setProductServiceFilter] = useState<string>('ALL');
  const [editingProduct, setEditingProduct] = useState<Partial<ProductAdmin> | null>(null);
  const [bulkMarginModal, setBulkMarginModal] = useState(false);
  const [bulkMarginServiceId, setBulkMarginServiceId] = useState('');
  const [bulkMarginType, setBulkMarginType] = useState<MarginType>('NOMINAL');
  const [bulkMarginValue, setBulkMarginValue] = useState(2000);

  const [editingAccount, setEditingAccount] = useState<Partial<PaymentAccount> | null>(null);
  const [editingBanner, setEditingBanner] = useState<Partial<BannerItem> | null>(null);
  const [editingArticle, setEditingArticle] = useState<Partial<ArticleItem> | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<AppSettingsAdmin | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    fetch(`${apiBase}/auth-status`)
      .then((r) => r.json())
      .then(setAuthStatus)
      .catch(() => {});
  }, [apiBase]);

  const adminFetch = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${apiBase}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
    });
    if (res.status === 404 && !path.includes('/orders/')) {
      throw new Error('Sesi berakhir atau tidak valid');
    }
    return res;
  };

  const loadDashboard = async (overrideToken?: string) => {
    const tok = overrideToken || token;
    if (!tok) return;
    setLoadingDash(true);
    try {
      const res = await fetch(`${apiBase}/dashboard`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!res.ok) throw new Error('Gagal memuat data dashboard');
      const json = (await res.json()) as DashboardSnapshot;
      setData(json);
      setSettingsDraft(json.settings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat dashboard');
    } finally {
      setLoadingDash(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch(`${apiBase}/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          passcode: loginPasscode,
          isInitialClaim: Boolean(authStatus?.needsSetup),
        }),
      });
      if (!res.ok) {
        setLoginError('Akses ditolak: email tidak terdaftar atau kredensial salah.');
        return;
      }
      const json = await res.json();
      setToken(json.token);
      setAdminSession(json.admin);
      setLoginPasscode('');
      await loadDashboard(json.token);
    } catch {
      setLoginError('Gagal terhubung ke server autentikasi.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await adminFetch('/logout', { method: 'POST' }).catch(() => {});
    setToken('');
    setAdminSession(null);
    setData(null);
  };

  // KPIs
  const metrics = useMemo(() => {
    if (!data) return null;
    const successOrders = data.orders.filter((o) => o.status === 'SUKSES');
    const totalRevenue = successOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalProfit = successOrders.reduce(
      (s, o) => s + Math.max(0, o.totalAmount - o.costPrice),
      0
    );
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayCount = data.orders.filter((o) => o.createdAt.slice(0, 10) === todayStr).length;
    const pendingConfirm = data.orders.filter((o) => o.status === 'MENUNGGU_KONFIRMASI').length;
    const pendingVer = data.verifications.filter((v) => v.status === 'PENDING').length;
    const needRefund = data.orders.filter((o) => o.status === 'PERLU_REFUND').length;
    return {
      totalRevenue,
      totalProfit,
      todayCount,
      pendingConfirm,
      pendingVer,
      needRefund,
    };
  }, [data]);

  // ── Login Screen ──
  if (!token || !adminSession) {
    return (
      <div className="min-h-screen bg-[#161A1C] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 md:p-8 shadow-2xl">
          <div className="flex items-center gap-2.5 mb-6">
            <span className="w-9 h-9 rounded-xl bg-[#00B2FF]/15 text-[#00B2FF] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-display font-extrabold text-lg text-white">
                Panel Administrasi Tertutup
              </h1>
              <p className="text-xs text-[#9AA7AD]">
                Khusus pengelola resmi terdaftar di allowlist server
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#9AA7AD] mb-1.5">
                Email Admin (Google Allowlist)
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#9AA7AD] mb-1.5">
                {authStatus?.needsSetup
                  ? 'Buat Passcode Admin Pertama (Min. 6 Karakter)'
                  : 'Passcode / Verifikasi Sesi Admin'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={loginPasscode}
                onChange={(e) => setLoginPasscode(e.target.value)}
                placeholder={
                  authStatus?.needsSetup ? 'Tentukan passcode pertama' : 'Masukkan passcode admin'
                }
                className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none"
              />
            </div>

            {authStatus?.needsSetup && (
              <div className="p-3 rounded-xl bg-[#00B2FF]/10 border border-[#00B2FF]/30 text-xs text-[#CBD5DC]">
                Setup pertama kali aktif untuk email <strong className="text-white">admin@pay-go.id</strong>. Di produksi, gunakan Firebase Google Sign-In + variabel <code className="font-mono">ADMIN_EMAILS</code>.
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full h-11 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-extrabold text-sm uppercase tracking-wide cursor-pointer"
            >
              {loggingIn
                ? 'Memverifikasi...'
                : authStatus?.needsSetup
                ? 'Klaim Akses & Masuk Panel'
                : 'Masuk Dashboard Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── Helper CRUD handlers ──
  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const isEdit = Boolean(editingCategory.id);
    const res = await adminFetch(
      isEdit ? `/categories/${editingCategory.id}` : '/categories',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(editingCategory),
      }
    );
    if (res.ok) {
      setEditingCategory(null);
      notify('Kategori tersimpan');
      await loadDashboard();
    }
  };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    const isEdit = Boolean(editingService.id);
    const res = await adminFetch(isEdit ? `/services/${editingService.id}` : '/services', {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(editingService),
    });
    if (res.ok) {
      setEditingService(null);
      notify('Layanan & syarat order tersimpan');
      await loadDashboard();
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const isEdit = Boolean(editingProduct.id);
    const res = await adminFetch(isEdit ? `/products/${editingProduct.id}` : '/products', {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(editingProduct),
    });
    if (res.ok) {
      setEditingProduct(null);
      notify('Produk tersimpan');
      await loadDashboard();
    }
  };

  const runOrderAction = async (orderId: string, action: string) => {
    const res = await adminFetch(`/orders/${orderId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Aksi gagal');
      return;
    }
    if (json.waLink) {
      const a = document.createElement('a');
      a.href = json.waLink;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
    if (json.order) setSelectedOrder(json.order);
    notify(`Status order diperbarui (${json.order?.status || action})`);
    await loadDashboard();
  };

  const menuItems: { id: AdminMenu; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'orders', label: 'Order / Transaksi', icon: ShoppingBag },
    { id: 'verifications', label: 'Verifikasi', icon: CheckCircle2 },
    { id: 'customers', label: 'Pelanggan', icon: Users },
    { id: 'categories', label: 'Kategori', icon: FolderTree },
    { id: 'services', label: 'Layanan & Syarat', icon: Layers },
    { id: 'products', label: 'Produk / SKU', icon: Package },
    { id: 'payment_accounts', label: 'Rekening Bayar', icon: CreditCard },
    { id: 'banners', label: 'Banner Beranda', icon: ImageIcon },
    { id: 'articles', label: 'Artikel Panduan', icon: FileText },
    { id: 'reports', label: 'Laporan', icon: BarChart3 },
    { id: 'settings', label: 'Pengaturan', icon: Settings },
  ];

  const filteredOrders = (data?.orders || []).filter((o) => {
    const matchStatus = orderStatusFilter === 'ALL' || o.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      o.orderCode.toLowerCase().includes(q) ||
      o.customerWhatsapp.includes(q) ||
      o.targetSummary.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const filteredVerifications = (data?.verifications || []).filter(
    (v) => verFilter === 'ALL' || v.status === verFilter
  );

  const filteredCustomers = (data?.customers || []).filter((c) => {
    const q = custSearch.trim().toLowerCase();
    return (
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.whatsapp.includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const filteredProducts = (data?.products || []).filter(
    (p) => productServiceFilter === 'ALL' || p.serviceId === productServiceFilter
  );

  return (
    <div className="min-h-screen bg-[#161A1C] text-white flex flex-col lg:flex-row">
      {/* Dark Left Sidebar */}
      <aside className="lg:w-64 bg-[#22282B] border-b lg:border-b-0 lg:border-r border-[#38434A] flex flex-col shrink-0">
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#38434A]">
          <div className="flex items-center gap-2 bg-transparent">
            <PayGoLogo size="sm" />
            <span className="font-display font-bold text-[11px] uppercase tracking-wider text-[#00B2FF]">
              Admin
            </span>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-y-auto flex-1">
          {menuItems.map((m) => {
            const Icon = m.icon;
            const active = activeMenu === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveMenu(m.id)}
                className={`px-3 py-2.5 rounded-xl text-xs md:text-sm font-semibold flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00B2FF]/15 text-[#00B2FF]'
                    : 'text-[#CBD5DC] hover:bg-[#1E2427] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 px-4 md:px-6 bg-[#22282B] border-b border-[#38434A] flex items-center justify-between gap-4">
          <div className="font-display font-bold text-sm md:text-base text-white truncate">
            {menuItems.find((m) => m.id === activeMenu)?.label}
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-white">{adminSession.name}</div>
              <div className="text-[11px] text-[#9AA7AD]">
                {adminSession.email} · {adminSession.role}
              </div>
            </div>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="p-2 rounded-lg border border-[#38434A] hover:border-[#00B2FF] text-[#9AA7AD] hover:text-white cursor-pointer"
              title="Muat ulang data"
            >
              <RefreshCw className={`w-4 h-4 ${loadingDash ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-lg border border-[#38434A] hover:border-rose-400 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs shadow-xl">
            {toast}
          </div>
        )}

        <div className="p-4 md:p-6 space-y-6 flex-1 overflow-x-hidden">
          {!data ? (
            <div className="h-64 rounded-2xl bg-[#232A2D] animate-pulse" />
          ) : (
            <>
              {/* 1. RINGKASAN */}
              {activeMenu === 'overview' && metrics && (
                <div className="space-y-6">
                  {data.settings.supplierBalance < data.settings.minSupplierBalanceAlert && (
                    <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center gap-3 text-sm text-amber-200">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>
                        Saldo supplier ({formatRupiah(data.settings.supplierBalance)}) berada di bawah batas minimum ({formatRupiah(data.settings.minSupplierBalanceAlert)}).
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                    {[
                      { label: 'Omzet Sukses', val: formatRupiah(metrics.totalRevenue), accent: 'text-[#00B2FF]' },
                      { label: 'Keuntungan Margin', val: formatRupiah(metrics.totalProfit), accent: 'text-emerald-400' },
                      { label: 'Transaksi Hari Ini', val: String(metrics.todayCount), accent: 'text-white' },
                      { label: 'Menunggu Bayar', val: String(metrics.pendingConfirm), accent: 'text-amber-400' },
                      { label: 'Verifikasi Antre', val: String(metrics.pendingVer), accent: 'text-amber-400' },
                      { label: 'Perlu Refund', val: String(metrics.needRefund), accent: metrics.needRefund > 0 ? 'text-rose-400' : 'text-white' },
                      { label: 'Saldo Supplier', val: formatRupiah(data.settings.supplierBalance), accent: 'text-[#00B2FF]' },
                    ].map((k) => (
                      <div
                        key={k.label}
                        className="bg-[#232A2D] border border-[#38434A] rounded-xl p-4"
                      >
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9AA7AD]">
                          {k.label}
                        </div>
                        <div className={`font-display font-extrabold text-lg mt-1.5 tabular-nums ${k.accent}`}>
                          {k.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Transaksi Terbaru */}
                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display font-bold text-base text-white">
                        Transaksi Terbaru
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveMenu('orders')}
                        className="text-xs font-semibold text-[#00B2FF] hover:underline cursor-pointer"
                      >
                        Lihat Semua Order →
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-[#9AA7AD] border-b border-[#38434A]">
                          <tr>
                            <th className="pb-2.5 pr-4">Kode Order</th>
                            <th className="pb-2.5 pr-4">Layanan &amp; Produk</th>
                            <th className="pb-2.5 pr-4">Pelanggan</th>
                            <th className="pb-2.5 pr-4 text-right">Total</th>
                            <th className="pb-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#38434A]/60">
                          {data.orders.slice(0, 8).map((o) => (
                            <tr
                              key={o.id}
                              onClick={() => {
                                setSelectedOrder(o);
                                setActiveMenu('orders');
                              }}
                              className="hover:bg-[#1E2427] cursor-pointer"
                            >
                              <td className="py-3 pr-4 font-mono text-[#00B2FF]">{o.orderCode}</td>
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-white">{o.serviceName}</div>
                                <div className="text-[#9AA7AD]">{o.productName}</div>
                              </td>
                              <td className="py-3 pr-4">
                                <div>{o.customerName}</div>
                                <div className="text-[#9AA7AD] font-mono">{o.customerWhatsapp}</div>
                              </td>
                              <td className="py-3 pr-4 text-right font-semibold tabular-nums">
                                {formatRupiah(o.totalAmount)}
                              </td>
                              <td className="py-3 font-semibold">{o.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. ORDER / TRANSAKSI */}
              {activeMenu === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Cari kode order, WA, atau ID tujuan..."
                        className="h-10 w-64 px-3 rounded-xl bg-[#22282B] border border-[#38434A] text-xs text-white"
                      />
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-[#22282B] border border-[#38434A] text-xs text-white"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="MENUNGGU_KONFIRMASI">MENUNGGU_KONFIRMASI</option>
                        <option value="DIBAYAR">DIBAYAR</option>
                        <option value="DIPROSES">DIPROSES</option>
                        <option value="SUKSES">SUKSES</option>
                        <option value="PERLU_REFUND">PERLU_REFUND</option>
                        <option value="REFUND_SELESAI">REFUND_SELESAI</option>
                        <option value="EXPIRED">EXPIRED</option>
                        <option value="DIBATALKAN">DIBATALKAN</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          'orders-pay-go.csv',
                          ['Kode', 'Tanggal', 'Layanan', 'Produk', 'Tujuan', 'Pelanggan', 'WA', 'Total', 'Status', 'SN'],
                          filteredOrders.map((o) => [
                            o.orderCode,
                            o.createdAt,
                            o.serviceName,
                            o.productName,
                            o.targetSummary,
                            o.customerName,
                            o.customerWhatsapp,
                            o.totalAmount,
                            o.status,
                            o.serialNumber || '',
                          ])
                        )
                      }
                      className="h-10 px-3.5 rounded-xl border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="p-3.5">Kode</th>
                          <th className="p-3.5">Layanan / Produk</th>
                          <th className="p-3.5">Tujuan</th>
                          <th className="p-3.5">Pelanggan</th>
                          <th className="p-3.5 text-right">Total</th>
                          <th className="p-3.5">Bayar</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5">SN</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {filteredOrders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrder(o)}
                            className="hover:bg-[#1E2427] cursor-pointer"
                          >
                            <td className="p-3.5 font-mono text-[#00B2FF]">{o.orderCode}</td>
                            <td className="p-3.5">
                              <div className="font-semibold text-white">{o.serviceName}</div>
                              <div className="text-[#9AA7AD]">{o.productName}</div>
                            </td>
                            <td className="p-3.5 font-mono text-[#CBD5DC]">{o.targetSummary}</td>
                            <td className="p-3.5">
                              <div>{o.customerName}</div>
                              <div className="text-[#9AA7AD] font-mono">{o.customerWhatsapp}</div>
                            </td>
                            <td className="p-3.5 text-right font-semibold tabular-nums">
                              {formatRupiah(o.totalAmount)}
                            </td>
                            <td className="p-3.5">{o.paymentStatus}</td>
                            <td className="p-3.5 font-semibold">{o.status}</td>
                            <td className="p-3.5 font-mono text-[#9AA7AD] max-w-[140px] truncate">
                              {o.serialNumber || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 3. VERIFIKASI (PEMBAYARAN & PELANGGAN) */}
              {activeMenu === 'verifications' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#22282B] border border-[#38434A]">
                      <button
                        type="button"
                        onClick={() => setVerTab('payments')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          verTab === 'payments'
                            ? 'bg-[#00B2FF] text-[#161A1C]'
                            : 'text-[#9AA7AD] hover:text-white'
                        }`}
                      >
                        Verifikasi Pembayaran
                      </button>
                      <button
                        type="button"
                        onClick={() => setVerTab('customers')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          verTab === 'customers'
                            ? 'bg-[#00B2FF] text-[#161A1C]'
                            : 'text-[#9AA7AD] hover:text-white'
                        }`}
                      >
                        Verifikasi Pelanggan
                      </button>
                    </div>

                    {verTab === 'payments' && (
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#22282B] border border-[#38434A]">
                        {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setVerFilter(st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                              verFilter === st ? 'bg-[#38434A] text-white' : 'text-[#9AA7AD]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {verTab === 'payments' ? (
                    <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                          <tr>
                            <th className="p-3.5">Kode Order</th>
                            <th className="p-3.5">Pelanggan</th>
                            <th className="p-3.5 text-right">Total</th>
                            <th className="p-3.5">Status</th>
                            <th className="p-3.5">Catatan / Metode</th>
                            <th className="p-3.5">Diverifikasi</th>
                            <th className="p-3.5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#38434A]/60">
                          {filteredVerifications.map((v) => (
                            <tr key={v.id} className="hover:bg-[#1E2427]">
                              <td className="p-3.5 font-mono text-[#00B2FF]">{v.orderCode}</td>
                              <td className="p-3.5">
                                <div className="font-semibold text-white">{v.customerName}</div>
                                <div className="text-[#9AA7AD] font-mono">{v.customerWhatsapp}</div>
                              </td>
                              <td className="p-3.5 text-right font-semibold tabular-nums">
                                {formatRupiah(v.totalAmount)}
                              </td>
                              <td className="p-3.5 font-semibold">{v.status}</td>
                              <td className="p-3.5 text-[#CBD5DC]">
                                {v.paymentMethod || '-'} {v.proofNote ? `· ${v.proofNote}` : ''}
                                {v.rejectReason ? ` (Ditolak: ${v.rejectReason})` : ''}
                              </td>
                              <td className="p-3.5 text-[#9AA7AD]">
                                {v.verifiedByAdminEmail || '-'}
                              </td>
                              <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                                {v.status === 'PENDING' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setApproveTarget(v);
                                        setApproveAmount(String(v.totalAmount));
                                        setApproveNote('');
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold cursor-pointer"
                                    >
                                      Setujui
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectTarget(v);
                                        setRejectReason('');
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 font-semibold cursor-pointer"
                                    >
                                      Tolak
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminFetch(`/verifications/${v.id}`, { method: 'DELETE' });
                                    notify('Antrean verifikasi dihapus (soft delete)');
                                    await loadDashboard();
                                  }}
                                  className="px-2 py-1.5 rounded-lg border border-[#38434A] text-[#9AA7AD] hover:text-rose-400 cursor-pointer"
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                          <tr>
                            <th className="p-3.5">Nama</th>
                            <th className="p-3.5">No. WhatsApp</th>
                            <th className="p-3.5">Verifikasi</th>
                            <th className="p-3.5">Status Akun</th>
                            <th className="p-3.5 text-right">Aksi Cepat</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#38434A]/60">
                          {data.customers.map((c) => (
                            <tr key={c.id} className="hover:bg-[#1E2427]">
                              <td className="p-3.5 font-semibold text-white">{c.name}</td>
                              <td className="p-3.5 font-mono">{c.whatsapp}</td>
                              <td className="p-3.5">{c.verificationStatus}</td>
                              <td className="p-3.5">{c.status}</td>
                              <td className="p-3.5 text-right space-x-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminFetch(`/customers/${c.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({
                                        verificationStatus:
                                          c.verificationStatus === 'VERIFIED'
                                            ? 'UNVERIFIED'
                                            : 'VERIFIED',
                                      }),
                                    });
                                    notify('Status verifikasi pelanggan diperbarui');
                                    await loadDashboard();
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#00B2FF]/50 text-[#00B2FF] cursor-pointer"
                                >
                                  {c.verificationStatus === 'VERIFIED'
                                    ? 'Batalkan Verifikasi'
                                    : 'Tandai Terverifikasi'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminFetch(`/customers/${c.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({
                                        status: c.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED',
                                      }),
                                    });
                                    notify('Status blokir pelanggan diperbarui');
                                    await loadDashboard();
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 cursor-pointer"
                                >
                                  {c.status === 'BLOCKED' ? 'Buka Blokir' : 'Blokir'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* 4. PELANGGAN CRUD */}
              {activeMenu === 'customers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      type="text"
                      value={custSearch}
                      onChange={(e) => setCustSearch(e.target.value)}
                      placeholder="Cari nama, WA, atau email pelanggan..."
                      className="h-10 w-64 px-3 rounded-xl bg-[#22282B] border border-[#38434A] text-xs text-white"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            'pelanggan-pay-go.csv',
                            ['Nama', 'WhatsApp', 'Email', 'Order', 'Total Belanja', 'Status', 'Verifikasi'],
                            filteredCustomers.map((c) => [
                              c.name,
                              c.whatsapp,
                              c.email || '',
                              c.orderCount || 0,
                              c.totalSpend || 0,
                              c.status,
                              c.verificationStatus,
                            ])
                          )
                        }
                        className="h-10 px-3.5 rounded-xl border border-[#38434A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Export CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCustomer({
                            name: '',
                            whatsapp: '',
                            email: '',
                            notes: '',
                            status: 'ACTIVE',
                            verificationStatus: 'UNVERIFIED',
                          })
                        }
                        className="h-10 px-3.5 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Pelanggan</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="p-3.5">Nama</th>
                          <th className="p-3.5">WhatsApp</th>
                          <th className="p-3.5">Order</th>
                          <th className="p-3.5 text-right">Total Belanja</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5">Verifikasi</th>
                          <th className="p-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {filteredCustomers.map((c) => (
                          <tr key={c.id} className="hover:bg-[#1E2427]">
                            <td className="p-3.5 font-semibold text-white">{c.name}</td>
                            <td className="p-3.5 font-mono">{c.whatsapp}</td>
                            <td className="p-3.5 tabular-nums">{c.orderCount || 0}</td>
                            <td className="p-3.5 text-right font-semibold tabular-nums">
                              {formatRupiah(c.totalSpend || 0)}
                            </td>
                            <td className="p-3.5">
                              <span
                                className={
                                  c.status === 'BLOCKED' ? 'text-rose-400 font-bold' : 'text-emerald-400'
                                }
                              >
                                {c.status}
                              </span>
                            </td>
                            <td className="p-3.5">{c.verificationStatus}</td>
                            <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setViewingCustomer(c)}
                                className="text-[#00B2FF] hover:underline cursor-pointer"
                              >
                                Riwayat
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCustomer(c)}
                                className="text-white hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminFetch(`/customers/${c.id}`, { method: 'DELETE' });
                                  notify('Pelanggan dihapus (soft delete)');
                                  await loadDashboard();
                                }}
                                className="text-rose-400 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. KATEGORI CRUD */}
              {activeMenu === 'categories' && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCategory({
                          name: '',
                          slug: '',
                          parentId: null,
                          iconKey: 'gamepad',
                          iconColor: '#00B2FF',
                          showInMenu: true,
                          sortOrder: data.categories.length + 1,
                          status: 'ACTIVE',
                        })
                      }
                      className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Kategori</span>
                    </button>
                  </div>

                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="p-3.5">Nama</th>
                          <th className="p-3.5">Slug</th>
                          <th className="p-3.5">Mega Menu</th>
                          <th className="p-3.5">Urutan</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {data.categories.map((cat) => (
                          <tr key={cat.id} className="hover:bg-[#1E2427]">
                            <td className="p-3.5 font-semibold text-white">
                              {cat.parentId ? `↳ ${cat.name}` : cat.name}
                            </td>
                            <td className="p-3.5 font-mono text-[#9AA7AD]">{cat.slug}</td>
                            <td className="p-3.5">{cat.showInMenu ? 'Ya' : 'Tidak'}</td>
                            <td className="p-3.5 tabular-nums">{cat.sortOrder}</td>
                            <td className="p-3.5">{cat.status}</td>
                            <td className="p-3.5 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => setEditingCategory(cat)}
                                className="text-[#00B2FF] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminFetch(`/categories/${cat.id}`, { method: 'DELETE' });
                                  notify('Kategori dihapus');
                                  await loadDashboard();
                                }}
                                className="text-rose-400 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. LAYANAN + FORM BUILDER SYARAT */}
              {activeMenu === 'services' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-[#9AA7AD]">
                      Atur layanan, tipe prabayar/pascabayar, prefiks operator pulsa, dan field syarat checkout dinamis.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingService({
                          name: '',
                          slug: '',
                          categoryId: data.categories[0]?.id || '',
                          type: 'PRABAYAR',
                          isPulsaOperator: false,
                          supportsCheckId: false,
                          iconKey: 'gamepad',
                          accentColor: '#00B2FF',
                          featuredOrder: null,
                          description: '',
                          fieldConfig: [],
                          numberPrefixes: [],
                          status: 'ACTIVE',
                        })
                      }
                      className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Layanan</span>
                    </button>
                  </div>

                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="p-3.5">Nama Layanan</th>
                          <th className="p-3.5">Tipe</th>
                          <th className="p-3.5">Field Syarat</th>
                          <th className="p-3.5">Terjual</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {data.services.map((srv) => (
                          <tr key={srv.id} className="hover:bg-[#1E2427]">
                            <td className="p-3.5 font-semibold text-white">
                              <div>{srv.name}</div>
                              <div className="text-[11px] font-mono text-[#9AA7AD]">{srv.slug}</div>
                            </td>
                            <td className="p-3.5">{srv.type}</td>
                            <td className="p-3.5 tabular-nums">
                              {srv.fieldConfig.length} field
                              {srv.isPulsaOperator && srv.numberPrefixes.length > 0
                                ? ` · ${srv.numberPrefixes.length} prefiks`
                                : ''}
                            </td>
                            <td className="p-3.5 tabular-nums">{srv.soldCount || 0}</td>
                            <td className="p-3.5">{srv.status}</td>
                            <td className="p-3.5 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingService(srv);
                                  setPrefixInput('');
                                }}
                                className="text-[#00B2FF] hover:underline cursor-pointer"
                              >
                                Edit &amp; Syarat
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminFetch(`/services/${srv.id}`, { method: 'DELETE' });
                                  notify('Layanan dihapus');
                                  await loadDashboard();
                                }}
                                className="text-rose-400 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 7. PRODUK / SKU */}
              {activeMenu === 'products' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <select
                      value={productServiceFilter}
                      onChange={(e) => setProductServiceFilter(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-[#22282B] border border-[#38434A] text-xs text-white"
                    >
                      <option value="ALL">Semua Layanan</option>
                      {data.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminFetch('/products/sync-supplier', { method: 'POST' });
                          const json = await res.json();
                          notify(`Sinkron supplier (${json.mode}) selesai: ${json.synced} SKU diperbarui`);
                          await loadDashboard();
                        }}
                        className="h-10 px-3.5 rounded-xl border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Sinkron Supplier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkMarginModal(true)}
                        className="h-10 px-3.5 rounded-xl border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold cursor-pointer"
                      >
                        Edit Massal Margin
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            serviceId: data.services[0]?.id || '',
                            name: '',
                            group: 'Umum',
                            description: '',
                            validity: 'Instan',
                            supplierSku: '',
                            costPrice: 10000,
                            marginType: data.settings.defaultMarginType,
                            marginValue: data.settings.defaultMarginValue,
                            adminFee: 0,
                            status: 'ACTIVE',
                            sortOrder: 1,
                          })
                        }
                        className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Produk</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1E2427] text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="p-3.5">SKU</th>
                          <th className="p-3.5">Produk &amp; Group</th>
                          <th className="p-3.5 text-right">Harga Modal</th>
                          <th className="p-3.5 text-right">Margin</th>
                          <th className="p-3.5 text-right">Harga Jual</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {filteredProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-[#1E2427]">
                            <td className="p-3.5 font-mono text-[#9AA7AD]">{p.supplierSku}</td>
                            <td className="p-3.5">
                              <div className="font-semibold text-white">{p.name}</div>
                              <div className="text-[#9AA7AD]">{p.group}</div>
                            </td>
                            <td className="p-3.5 text-right tabular-nums">{formatRupiah(p.costPrice)}</td>
                            <td className="p-3.5 text-right tabular-nums text-emerald-400">
                              {p.marginType === 'PERCENT'
                                ? `${p.marginValue}%`
                                : formatRupiah(p.marginValue)}
                            </td>
                            <td className="p-3.5 text-right font-bold text-[#00B2FF] tabular-nums">
                              {formatRupiah(p.sellingPrice)}
                            </td>
                            <td className="p-3.5">{p.status}</td>
                            <td className="p-3.5 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(p)}
                                className="text-[#00B2FF] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminFetch(`/products/${p.id}`, { method: 'DELETE' });
                                  notify('Produk dihapus');
                                  await loadDashboard();
                                }}
                                className="text-rose-400 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 8. REKENING PEMBAYARAN */}
              {activeMenu === 'payment_accounts' && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingAccount({
                          bankName: '',
                          accountNumber: '',
                          accountHolder: '',
                          sortOrder: data.paymentAccounts.length + 1,
                          status: 'ACTIVE',
                        })
                      }
                      className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Rekening</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {data.paymentAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-5 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-base text-white">
                            {acc.bankName}
                          </span>
                          <span className="text-xs text-[#9AA7AD]">{acc.status}</span>
                        </div>
                        <div className="font-mono text-lg font-bold text-[#00B2FF]">
                          {acc.accountNumber}
                        </div>
                        <div className="text-xs text-[#CBD5DC]">a.n {acc.accountHolder}</div>
                        <div className="pt-3 flex items-center gap-2 border-t border-[#38434A]/60 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(acc.accountNumber);
                              notify('Nomor rekening disalin');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1E2427] text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Salin
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingAccount(acc)}
                            className="px-2.5 py-1.5 rounded-lg text-[#00B2FF] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/payment-accounts/${acc.id}`, { method: 'DELETE' });
                              notify('Rekening dihapus');
                              await loadDashboard();
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-rose-400 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 9. BANNER BERANDA */}
              {activeMenu === 'banners' && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingBanner({
                          title: '',
                          subtitle: '',
                          imageUrl: '/src/assets/images/hero_ppob_digital_hub_1797237139267.jpg',
                          linkSlug: '/order/xl-indonesia',
                          sortOrder: data.banners.length + 1,
                          status: 'ACTIVE',
                        })
                      }
                      className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Banner</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {data.banners.map((b) => (
                      <div
                        key={b.id}
                        className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-hidden flex flex-col"
                      >
                        <img
                          src={b.imageUrl}
                          alt={b.title}
                          referrerPolicy="no-referrer"
                          className="h-36 w-full object-cover"
                        />
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="font-display font-bold text-sm text-white">{b.title}</div>
                            <div className="text-xs text-[#9AA7AD] mt-1">{b.linkSlug}</div>
                          </div>
                          <div className="mt-3 flex gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setEditingBanner(b)}
                              className="text-[#00B2FF] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminFetch(`/banners/${b.id}`, { method: 'DELETE' });
                                notify('Banner dihapus');
                                await loadDashboard();
                              }}
                              className="text-rose-400 cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 10. ARTIKEL */}
              {activeMenu === 'articles' && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingArticle({
                          title: '',
                          slug: '',
                          excerpt: '',
                          body: '',
                          status: 'ACTIVE',
                        })
                      }
                      className="h-10 px-4 rounded-xl bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Artikel</span>
                    </button>
                  </div>
                  <div className="space-y-3">
                    {data.articles.map((art) => (
                      <div
                        key={art.id}
                        className="bg-[#232A2D] border border-[#38434A] rounded-xl p-4 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="font-display font-bold text-sm text-white">{art.title}</div>
                          <div className="text-xs text-[#9AA7AD] mt-0.5">{art.excerpt}</div>
                        </div>
                        <div className="flex gap-3 text-xs shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingArticle(art)}
                            className="text-[#00B2FF] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/articles/${art.id}`, { method: 'DELETE' });
                              notify('Artikel dihapus');
                              await loadDashboard();
                            }}
                            className="text-rose-400 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 11. LAPORAN */}
              {activeMenu === 'reports' && (
                <div className="space-y-4">
                  <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display font-bold text-base text-white">
                        Rekap Omzet &amp; Keuntungan per Layanan (Order Sukses)
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          const byService: Record<string, { name: string; count: number; rev: number; profit: number }> = {};
                          for (const o of data.orders.filter((x) => x.status === 'SUKSES')) {
                            if (!byService[o.serviceId]) {
                              byService[o.serviceId] = { name: o.serviceName, count: 0, rev: 0, profit: 0 };
                            }
                            byService[o.serviceId].count += 1;
                            byService[o.serviceId].rev += o.totalAmount;
                            byService[o.serviceId].profit += Math.max(0, o.totalAmount - o.costPrice);
                          }
                          downloadCsv(
                            'laporan-pay-go.csv',
                            ['Layanan', 'Jumlah Sukses', 'Omzet', 'Keuntungan'],
                            Object.values(byService).map((r) => [r.name, r.count, r.rev, r.profit])
                          );
                        }}
                        className="h-9 px-3 rounded-lg border border-[#38434A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    </div>
                    <table className="w-full text-left text-xs">
                      <thead className="text-[#9AA7AD] border-b border-[#38434A]">
                        <tr>
                          <th className="pb-2.5">Layanan</th>
                          <th className="pb-2.5 text-right">Order Sukses</th>
                          <th className="pb-2.5 text-right">Omzet</th>
                          <th className="pb-2.5 text-right">Keuntungan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#38434A]/60">
                        {data.services.map((srv) => {
                          const list = data.orders.filter(
                            (o) => o.serviceId === srv.id && o.status === 'SUKSES'
                          );
                          if (list.length === 0) return null;
                          const rev = list.reduce((a, b) => a + b.totalAmount, 0);
                          const prof = list.reduce(
                            (a, b) => a + Math.max(0, b.totalAmount - b.costPrice),
                            0
                          );
                          return (
                            <tr key={srv.id}>
                              <td className="py-3 font-semibold text-white">{srv.name}</td>
                              <td className="py-3 text-right tabular-nums">{list.length}</td>
                              <td className="py-3 text-right tabular-nums">{formatRupiah(rev)}</td>
                              <td className="py-3 text-right text-emerald-400 font-semibold tabular-nums">
                                {formatRupiah(prof)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 12. PENGATURAN & KELOLA ADMIN */}
              {activeMenu === 'settings' && settingsDraft && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await adminFetch('/settings', {
                        method: 'PUT',
                        body: JSON.stringify(settingsDraft),
                      });
                      if (res.ok) {
                        notify('Pengaturan berhasil disimpan');
                        await loadDashboard();
                      }
                    }}
                    className="xl:col-span-8 bg-[#232A2D] border border-[#38434A] rounded-2xl p-6 space-y-4"
                  >
                    <h2 className="font-display font-bold text-base text-white">
                      Pengaturan Umum &amp; Template WhatsApp
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#9AA7AD] mb-1">Nama Brand</label>
                        <input
                          type="text"
                          value={settingsDraft.brandName}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, brandName: e.target.value })
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9AA7AD] mb-1">
                          Nomor WhatsApp Admin (628xxx)
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.adminWhatsapp}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, adminWhatsapp: e.target.value })
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm font-mono text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9AA7AD] mb-1">
                          Batas Expired Order (menit)
                        </label>
                        <input
                          type="number"
                          value={settingsDraft.orderExpireMinutes}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              orderExpireMinutes: Number(e.target.value),
                            })
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9AA7AD] mb-1">
                          Margin Default Global (Rp)
                        </label>
                        <input
                          type="number"
                          value={settingsDraft.defaultMarginValue}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              defaultMarginValue: Number(e.target.value),
                            })
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[#9AA7AD] mb-1">
                        Template Pesan Pembeli → WhatsApp Admin
                      </label>
                      <textarea
                        rows={12}
                        value={settingsDraft.waOrderTemplate}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, waOrderTemplate: e.target.value })
                        }
                        className="w-full p-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white"
                      />
                    </div>

                    <div className="flex flex-wrap gap-6 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.supplierSandboxMode}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              supplierSandboxMode: e.target.checked,
                            })
                          }
                          className="accent-[#00B2FF]"
                        />
                        <span>Mode Simulasi/Sandbox Supplier Digiflazz</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.autoProcessAfterApprove}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              autoProcessAfterApprove: e.target.checked,
                            })
                          }
                          className="accent-[#00B2FF]"
                        />
                        <span>Proses Otomatis ke Supplier Setelah Verifikasi Disetujui</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="h-10 px-5 rounded-xl bg-[#00B2FF] text-[#161A1C] font-display font-bold text-xs uppercase cursor-pointer"
                    >
                      Simpan Pengaturan
                    </button>
                  </form>

                  {/* Kelola Admin Allowlist */}
                  <div className="xl:col-span-4 bg-[#232A2D] border border-[#38434A] rounded-2xl p-6 space-y-4 h-fit">
                    <h2 className="font-display font-bold text-base text-white">
                      Kelola Admin (Allowlist)
                    </h2>
                    <div className="space-y-2">
                      {data.admins.map((adm) => (
                        <div
                          key={adm.id}
                          className="p-3 rounded-xl bg-[#1E2427] border border-[#38434A] flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">{adm.email}</div>
                            <div className="text-[#9AA7AD]">{adm.role}</div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/admins/${adm.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ active: !adm.active }),
                              });
                              await loadDashboard();
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              adm.active
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {adm.active ? 'Aktif' : 'Nonaktif'}
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newAdminEmail.trim()) return;
                        const res = await adminFetch('/admins', {
                          method: 'POST',
                          body: JSON.stringify({ email: newAdminEmail.trim() }),
                        });
                        if (res.ok) {
                          setNewAdminEmail('');
                          notify('Email admin ditambahkan');
                          await loadDashboard();
                        }
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="email"
                        placeholder="email-admin@gmail.com"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        className="flex-1 h-9 px-3 rounded-lg bg-[#1E2427] border border-[#38434A] text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="h-9 px-3 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
                      >
                        Tambah
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── MODALS ── */}
      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[#22282B] border border-[#38434A] rounded-2xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-sm text-[#00B2FF]">{selectedOrder.orderCode}</div>
                <h3 className="font-display font-bold text-lg text-white">
                  {selectedOrder.serviceName} — {selectedOrder.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-[#9AA7AD] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#1E2427] p-4 rounded-xl border border-[#38434A] text-xs">
              <div>
                <span className="text-[#9AA7AD]">Pelanggan:</span>{' '}
                <strong className="text-white">{selectedOrder.customerName}</strong> (
                {selectedOrder.customerWhatsapp})
              </div>
              <div>
                <span className="text-[#9AA7AD]">Total:</span>{' '}
                <strong className="text-[#00B2FF] tabular-nums">
                  {formatRupiah(selectedOrder.totalAmount)}
                </strong>
              </div>
              <div>
                <span className="text-[#9AA7AD]">Status Order:</span>{' '}
                <strong className="text-white">{selectedOrder.status}</strong>
              </div>
              <div>
                <span className="text-[#9AA7AD]">SN / Token:</span>{' '}
                <strong className="font-mono text-emerald-400">
                  {selectedOrder.serialNumber || '-'}
                </strong>
              </div>
              <div className="col-span-2 pt-2 border-t border-[#38434A]/60">
                <span className="text-[#9AA7AD]">Data Syarat Pembeli:</span>
                <pre className="mt-1 font-mono text-[11px] text-white whitespace-pre-wrap">
                  {JSON.stringify(selectedOrder.targetData, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'mark_paid')}
                className="px-3 py-2 rounded-lg bg-[#00B2FF]/20 border border-[#00B2FF]/50 text-[#00B2FF] font-semibold cursor-pointer"
              >
                Tandai Lunas
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'process_supplier')}
                className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-semibold cursor-pointer"
              >
                Proses ke Supplier
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'send_payment_instruction')}
                className="px-3 py-2 rounded-lg bg-[#1E2427] border border-[#38434A] text-white flex items-center gap-1 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#00B2FF]" /> Kirim Instruksi Bayar WA
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'send_receipt')}
                className="px-3 py-2 rounded-lg bg-[#1E2427] border border-[#38434A] text-white flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Kirim Struk WA
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'mark_failed_refund')}
                className="px-3 py-2 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer"
              >
                Tandai Perlu Refund
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'mark_refunded')}
                className="px-3 py-2 rounded-lg bg-emerald-500/15 text-emerald-300 cursor-pointer"
              >
                Refund Selesai
              </button>
              <button
                type="button"
                onClick={() => runOrderAction(selectedOrder.id, 'cancel')}
                className="px-3 py-2 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
              >
                Batalkan
              </button>
            </div>

            <div className="bg-[#1E2427] border border-[#38434A] rounded-xl p-3.5">
              <div className="text-xs font-bold text-white mb-1">Pesan WhatsApp Asli Pembeli</div>
              <pre className="text-[11px] text-[#9AA7AD] whitespace-pre-wrap font-mono">
                {selectedOrder.waMessage}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Approve Verification Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch(`/verifications/${approveTarget.id}/approve`, {
                method: 'POST',
                body: JSON.stringify({
                  amountReceived: Number(approveAmount),
                  paymentMethod: approveMethod,
                  proofNote: approveNote,
                }),
              });
              setApproveTarget(null);
              notify('Pembayaran disetujui');
              await loadDashboard();
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-white">
              Setujui Pembayaran {approveTarget.orderCode}
            </h3>
            <div>
              <label className="block text-xs text-[#9AA7AD] mb-1">Nominal Diterima (Rp)</label>
              <input
                type="number"
                required
                value={approveAmount}
                onChange={(e) => setApproveAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9AA7AD] mb-1">Metode / Rekening</label>
              <input
                type="text"
                required
                value={approveMethod}
                onChange={(e) => setApproveMethod(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9AA7AD] mb-1">Catatan Verifikasi</label>
              <input
                type="text"
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Mutasi masuk valid"
                className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Setujui Sekarang
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Verification Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch(`/verifications/${rejectTarget.id}/reject`, {
                method: 'POST',
                body: JSON.stringify({ rejectReason }),
              });
              setRejectTarget(null);
              notify('Verifikasi ditolak');
              await loadDashboard();
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-white">
              Tolak Verifikasi {rejectTarget.orderCode}
            </h3>
            <div>
              <label className="block text-xs text-[#9AA7AD] mb-1">Alasan Penolakan *</label>
              <input
                type="text"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nominal transfer tidak sesuai / bukti tidak valid"
                className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-rose-500 text-white font-bold text-xs cursor-pointer"
              >
                Tolak Verifikasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Service + Form Builder Modal */}
      {editingService && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={saveService}
            className="w-full max-w-5xl bg-[#22282B] border border-[#38434A] rounded-2xl p-6 max-h-[92vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-white">
                {editingService.id ? `Edit Layanan: ${editingService.name}` : 'Tambah Layanan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="p-1.5 text-[#9AA7AD] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Nama Layanan</label>
                <input
                  type="text"
                  required
                  value={editingService.name || ''}
                  onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Slug URL</label>
                <input
                  type="text"
                  required
                  value={editingService.slug || ''}
                  onChange={(e) => setEditingService({ ...editingService, slug: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Kategori</label>
                <select
                  value={editingService.categoryId || ''}
                  onChange={(e) =>
                    setEditingService({ ...editingService, categoryId: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Tipe</label>
                <select
                  value={editingService.type || 'PRABAYAR'}
                  onChange={(e) =>
                    setEditingService({
                      ...editingService,
                      type: e.target.value as 'PRABAYAR' | 'PASCABAYAR',
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  <option value="PRABAYAR">PRABAYAR</option>
                  <option value="PASCABAYAR">PASCABAYAR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Warna Gradasi Kartu</label>
                <input
                  type="color"
                  value={editingService.accentColor || '#00B2FF'}
                  onChange={(e) =>
                    setEditingService({ ...editingService, accentColor: e.target.value })
                  }
                  className="w-full h-10 p-1 rounded-xl bg-[#1E2427] border border-[#38434A]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Status</label>
                <select
                  value={editingService.status || 'ACTIVE'}
                  onChange={(e) =>
                    setEditingService({
                      ...editingService,
                      status: e.target.value as 'ACTIVE' | 'INACTIVE',
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingService.supportsCheckId)}
                  onChange={(e) =>
                    setEditingService({ ...editingService, supportsCheckId: e.target.checked })
                  }
                  className="accent-[#00B2FF]"
                />
                <span>Aktifkan tombol Cek ID</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingService.isPulsaOperator)}
                  onChange={(e) =>
                    setEditingService({ ...editingService, isPulsaOperator: e.target.checked })
                  }
                  className="accent-[#00B2FF]"
                />
                <span>Operator Pulsa / Paket Data</span>
              </label>
            </div>

            {editingService.isPulsaOperator && (
              <div className="bg-[#1E2427] p-3.5 rounded-xl border border-[#38434A]">
                <label className="block text-xs font-semibold text-white mb-2">
                  Prefiks Nomor Otomatis (Tag)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(editingService.numberPrefixes || []).map((pref) => (
                    <span
                      key={pref}
                      className="px-2 py-1 rounded bg-[#2A3235] border border-[#38434A] text-xs font-mono flex items-center gap-1.5"
                    >
                      {pref}
                      <button
                        type="button"
                        onClick={() =>
                          setEditingService({
                            ...editingService,
                            numberPrefixes: (editingService.numberPrefixes || []).filter(
                              (p) => p !== pref
                            ),
                          })
                        }
                        className="text-rose-400 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 max-w-xs">
                  <input
                    type="text"
                    placeholder="Contoh: 0817"
                    value={prefixInput}
                    onChange={(e) => setPrefixInput(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!prefixInput) return;
                      const prev = editingService.numberPrefixes || [];
                      if (!prev.includes(prefixInput)) {
                        setEditingService({
                          ...editingService,
                          numberPrefixes: [...prev, prefixInput],
                        });
                      }
                      setPrefixInput('');
                    }}
                    className="h-9 px-3 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            )}

            <hr className="border-[#38434A]" />

            <ServiceFormBuilder
              fields={editingService.fieldConfig || []}
              onChange={(next) => setEditingService({ ...editingService, fieldConfig: next })}
              otherServices={data.services.filter((s) => s.id !== editingService.id)}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-[#38434A]">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan Layanan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={saveCategory}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-white">
              {editingCategory.id ? 'Edit Kategori' : 'Tambah Kategori'}
            </h3>
            <input
              type="text"
              required
              placeholder="Nama Kategori"
              value={editingCategory.name || ''}
              onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="Slug"
              value={editingCategory.slug || ''}
              onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm font-mono text-white"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={Boolean(editingCategory.showInMenu)}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, showInMenu: e.target.checked })
                }
                className="accent-[#00B2FF]"
              />
              <span>Tampilkan di Mega-Menu Navbar</span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product Modal */}
      {editingProduct && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={saveProduct}
            className="w-full max-w-lg bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-white">
              {editingProduct.id ? 'Edit Produk / SKU' : 'Tambah Produk Baru'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-[#9AA7AD] mb-1">Layanan Induk</label>
                <select
                  value={editingProduct.serviceId || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, serviceId: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  {data.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Nama Produk</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Group Tab</label>
                <input
                  type="text"
                  value={editingProduct.group || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, group: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Kode SKU Supplier</label>
                <input
                  type="text"
                  required
                  value={editingProduct.supplierSku || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, supplierSku: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Harga Modal (Rp)</label>
                <input
                  type="number"
                  required
                  value={editingProduct.costPrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, costPrice: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Tipe Margin</label>
                <select
                  value={editingProduct.marginType || 'NOMINAL'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      marginType: e.target.value as MarginType,
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  <option value="NOMINAL">Nominal (Rp)</option>
                  <option value="PERCENT">Persen (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Nilai Margin</label>
                <input
                  type="number"
                  required
                  value={editingProduct.marginValue ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, marginValue: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Status</label>
                <select
                  value={editingProduct.status || 'ACTIVE'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      status: e.target.value as 'ACTIVE' | 'DISRUPTED' | 'INACTIVE',
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DISRUPTED">GANGGUAN (DISRUPTED)</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9AA7AD] mb-1">Validitas / Masa Aktif</label>
                <input
                  type="text"
                  value={editingProduct.validity || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, validity: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan Produk
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Margin Modal */}
      {bulkMarginModal && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch('/products/bulk-margin', {
                method: 'POST',
                body: JSON.stringify({
                  serviceId: bulkMarginServiceId,
                  marginType: bulkMarginType,
                  marginValue: bulkMarginValue,
                }),
              });
              setBulkMarginModal(false);
              notify('Margin massal diperbarui');
              await loadDashboard();
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base text-white">Edit Massal Margin</h3>
            <select
              value={bulkMarginServiceId}
              onChange={(e) => setBulkMarginServiceId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            >
              <option value="">Semua Layanan</option>
              {data.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={bulkMarginType}
                onChange={(e) => setBulkMarginType(e.target.value as MarginType)}
                className="h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
              >
                <option value="NOMINAL">Nominal (Rp)</option>
                <option value="PERCENT">Persen (%)</option>
              </select>
              <input
                type="number"
                value={bulkMarginValue}
                onChange={(e) => setBulkMarginValue(Number(e.target.value))}
                className="h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkMarginModal(false)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Edit/Create Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const isEdit = Boolean(editingCustomer.id);
              const res = await adminFetch(
                isEdit ? `/customers/${editingCustomer.id}` : '/customers',
                {
                  method: isEdit ? 'PUT' : 'POST',
                  body: JSON.stringify(editingCustomer),
                }
              );
              if (res.ok) {
                setEditingCustomer(null);
                notify('Data pelanggan tersimpan');
                await loadDashboard();
              } else {
                const err = await res.json();
                notify(err.error || 'Gagal menyimpan');
              }
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-3"
          >
            <h3 className="font-display font-bold text-base text-white">
              {editingCustomer.id ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
            </h3>
            <input
              type="text"
              required
              placeholder="Nama Pelanggan"
              value={editingCustomer.name || ''}
              onChange={(e) => setEditingCustomer({ ...editingCustomer, name: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              required
              disabled={Boolean(editingCustomer.id)}
              placeholder="WhatsApp (08xx / 628xx)"
              value={editingCustomer.whatsapp || ''}
              onChange={(e) =>
                setEditingCustomer({ ...editingCustomer, whatsapp: e.target.value })
              }
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white disabled:opacity-60"
            />
            <input
              type="email"
              placeholder="Email (Opsional)"
              value={editingCustomer.email || ''}
              onChange={(e) => setEditingCustomer({ ...editingCustomer, email: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <textarea
              rows={2}
              placeholder="Catatan internal"
              value={editingCustomer.notes || ''}
              onChange={(e) => setEditingCustomer({ ...editingCustomer, notes: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingCustomer.status || 'ACTIVE'}
                onChange={(e) =>
                  setEditingCustomer({
                    ...editingCustomer,
                    status: e.target.value as 'ACTIVE' | 'BLOCKED',
                  })
                }
                className="h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="BLOCKED">BLOCKED</option>
              </select>
              <select
                value={editingCustomer.verificationStatus || 'UNVERIFIED'}
                onChange={(e) =>
                  setEditingCustomer({
                    ...editingCustomer,
                    verificationStatus: e.target.value as 'UNVERIFIED' | 'VERIFIED',
                  })
                }
                className="h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
              >
                <option value="UNVERIFIED">UNVERIFIED</option>
                <option value="VERIFIED">VERIFIED</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer History Modal */}
      {viewingCustomer && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-xl bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-display font-bold text-base text-white">
                  Riwayat Order: {viewingCustomer.name}
                </h3>
                <div className="text-xs font-mono text-[#9AA7AD]">{viewingCustomer.whatsapp}</div>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                className="p-1 text-[#9AA7AD] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {data.orders
                .filter((o) => o.customerId === viewingCustomer.id)
                .map((o) => (
                  <div
                    key={o.id}
                    className="p-3 rounded-xl bg-[#1E2427] border border-[#38434A] flex justify-between text-xs"
                  >
                    <div>
                      <div className="font-mono text-[#00B2FF]">{o.orderCode}</div>
                      <div className="text-white font-semibold">
                        {o.serviceName} - {o.productName}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums">{formatRupiah(o.totalAmount)}</div>
                      <div className="text-[#9AA7AD]">{o.status}</div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Payment Account Modal */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const isEdit = Boolean(editingAccount.id);
              await adminFetch(
                isEdit ? `/payment-accounts/${editingAccount.id}` : '/payment-accounts',
                {
                  method: isEdit ? 'PUT' : 'POST',
                  body: JSON.stringify(editingAccount),
                }
              );
              setEditingAccount(null);
              notify('Rekening tersimpan');
              await loadDashboard();
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-3"
          >
            <h3 className="font-display font-bold text-base text-white">Rekening Pembayaran</h3>
            <input
              type="text"
              required
              placeholder="Nama Bank / E-Wallet"
              value={editingAccount.bankName || ''}
              onChange={(e) => setEditingAccount({ ...editingAccount, bankName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Nomor Rekening"
              value={editingAccount.accountNumber || ''}
              onChange={(e) =>
                setEditingAccount({ ...editingAccount, accountNumber: e.target.value })
              }
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white"
            />
            <input
              type="text"
              required
              placeholder="Atas Nama"
              value={editingAccount.accountHolder || ''}
              onChange={(e) =>
                setEditingAccount({ ...editingAccount, accountHolder: e.target.value })
              }
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Banner Modal */}
      {editingBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const isEdit = Boolean(editingBanner.id);
              await adminFetch(isEdit ? `/banners/${editingBanner.id}` : '/banners', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(editingBanner),
              });
              setEditingBanner(null);
              notify('Banner tersimpan');
              await loadDashboard();
            }}
            className="w-full max-w-md bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-3"
          >
            <h3 className="font-display font-bold text-base text-white">Banner Beranda</h3>
            <input
              type="text"
              required
              placeholder="Judul Banner"
              value={editingBanner.title || ''}
              onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              placeholder="Subjudul"
              value={editingBanner.subtitle || ''}
              onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="URL Gambar"
              value={editingBanner.imageUrl || ''}
              onChange={(e) => setEditingBanner({ ...editingBanner, imageUrl: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              placeholder="Link Layanan (mis. /order/xl-indonesia)"
              value={editingBanner.linkSlug || ''}
              onChange={(e) => setEditingBanner({ ...editingBanner, linkSlug: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Article Modal */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const isEdit = Boolean(editingArticle.id);
              await adminFetch(isEdit ? `/articles/${editingArticle.id}` : '/articles', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(editingArticle),
              });
              setEditingArticle(null);
              notify('Artikel tersimpan');
              await loadDashboard();
            }}
            className="w-full max-w-lg bg-[#22282B] border border-[#38434A] rounded-2xl p-6 space-y-3"
          >
            <h3 className="font-display font-bold text-base text-white">Artikel / Panduan</h3>
            <input
              type="text"
              required
              placeholder="Judul Artikel"
              value={editingArticle.title || ''}
              onChange={(e) => setEditingArticle({ ...editingArticle, title: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Slug"
              value={editingArticle.slug || ''}
              onChange={(e) => setEditingArticle({ ...editingArticle, slug: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs font-mono text-white"
            />
            <input
              type="text"
              placeholder="Ringkasan"
              value={editingArticle.excerpt || ''}
              onChange={(e) => setEditingArticle({ ...editingArticle, excerpt: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <textarea
              rows={5}
              required
              placeholder="Isi artikel"
              value={editingArticle.body || ''}
              onChange={(e) => setEditingArticle({ ...editingArticle, body: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="px-4 py-2 rounded-lg border border-[#38434A] text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
