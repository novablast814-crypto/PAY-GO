import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  supabase,
  type AdminProfile,
  type CategoryRow,
  type CustomerRow,
  type OrderRow,
  type OrderStatus,
  type ProductRow,
} from '../lib/supabase.ts';

type Tab = 'overview' | 'orders' | 'products' | 'categories' | 'customers';

const ORDER_STATUSES: OrderStatus[] = [
  'MENUNGGU_KONFIRMASI',
  'DIBAYAR',
  'DIPROSES',
  'SUKSES',
  'GAGAL',
  'PERLU_REFUND',
  'REFUND_SELESAI',
  'EXPIRED',
  'DIBATALKAN',
];

export function DashboardApp({ profile }: { profile: AdminProfile }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Form states
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    const [ordRes, prodRes, catRes, custRes] = await Promise.all([
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('products').select('*').order('sort_order', { ascending: true }),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }).limit(100),
    ]);

    if (ordRes.data) setOrders(ordRes.data as OrderRow[]);
    if (prodRes.data) setProducts(prodRes.data as ProductRow[]);
    if (catRes.data) setCategories(catRes.data as CategoryRow[]);
    if (custRes.data) setCustomers(custRes.data as CustomerRow[]);
    setLoading(false);
  };

  useEffect(() => {
    void fetchAll();
  }, []);

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    const { error } = await supabase
      .from('orders')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', orderId);
    if (!error) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const slug = newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const { data, error } = await supabase
      .from('categories')
      .insert({ name: newCatName.trim(), slug })
      .select()
      .single();
    if (!error && data) {
      setCategories((prev) => [...prev, data as CategoryRow]);
      setNewCatName('');
    }
  };

  const handleUpdateCategory = async (id: string) => {
    if (!editingCatName.trim()) return;
    const slug = editingCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const { error } = await supabase
      .from('categories')
      .update({ name: editingCatName.trim(), slug })
      .eq('id', id);
    if (!error) {
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name: editingCatName.trim(), slug } : c))
      );
      setEditingCatId(null);
      setEditingCatName('');
    }
  };

  const handleToggleCategoryStatus = async (cat: CategoryRow) => {
    const nextStatus = cat.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const { error } = await supabase
      .from('categories')
      .update({ status: nextStatus })
      .eq('id', cat.id);
    if (!error) {
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, status: nextStatus } : c))
      );
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (!error) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim() || !newProdSku.trim()) return;
    const price = Number(newProdPrice) || 0;
    const { data, error } = await supabase
      .from('products')
      .insert({
        name: newProdName.trim(),
        sku_code: newProdSku.trim().toUpperCase(),
        selling_price: price,
        base_price: price,
      })
      .select()
      .single();
    if (!error && data) {
      setProducts((prev) => [...prev, data as ProductRow]);
      setNewProdName('');
      setNewProdSku('');
      setNewProdPrice('');
    }
  };

  const handleToggleProductStatus = async (prod: ProductRow) => {
    const next = prod.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const { error } = await supabase.from('products').update({ status: next }).eq('id', prod.id);
    if (!error) {
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? { ...p, status: next } : p)));
    }
  };

  const handleToggleCustomerStatus = async (cust: CustomerRow) => {
    const next = cust.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const { error } = await supabase.from('customers').update({ status: next }).eq('id', cust.id);
    if (!error) {
      setCustomers((prev) => prev.map((c) => (c.id === cust.id ? { ...c, status: next } : c)));
    }
  };

  const successRevenue = orders
    .filter((o) => o.status === 'SUKSES')
    .reduce((sum, o) => sum + o.amount, 0);

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (startDate) {
      const orderDate = new Date(o.created_at).toISOString().slice(0, 10);
      if (orderDate < startDate) return false;
    }
    if (endDate) {
      const orderDate = new Date(o.created_at).toISOString().slice(0, 10);
      if (orderDate > endDate) return false;
    }
    return true;
  });

  const handleExportExcel = () => {
    const headers = ['Kode Order', 'Tanggal & Waktu', 'Pelanggan', 'No. WhatsApp', 'Produk', 'Tujuan', 'Nominal', 'Status'];
    const rows = filteredOrders.map((o) => [
      o.order_code,
      new Date(o.created_at).toLocaleString('id-ID'),
      o.customer_name || 'Guest',
      o.customer_phone || '-',
      o.product_name,
      o.target_number || '-',
      String(o.amount),
      o.status,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-pesanan-paygo-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
    { id: 'products', label: 'Produk', icon: Package },
    { id: 'categories', label: 'Kategori', icon: FolderTree },
    { id: 'customers', label: 'Pelanggan', icon: Users },
  ];

  return (
    <div className="min-h-screen flex bg-[#161A1C] text-white">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-[#38434A] bg-[#1E2427] flex flex-col">
        <div className="p-5 border-b border-[#38434A]">
          <h1 className="text-lg font-bold text-white tracking-tight">PAYGO Admin</h1>
          <p className="text-xs text-[#9AA7AD] truncate mt-0.5">{profile.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#00B2FF]/15 text-[#00B2FF] border border-[#00B2FF]/25'
                    : 'text-[#9AA7AD] hover:bg-[#232A2D] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#38434A]">
          <button
            onClick={() => void supabase.auth.signOut()}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold capitalize text-white">{tab}</h2>
          <button
            onClick={() => void fetchAll()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-[#38434A] bg-[#232A2D] px-3 py-2 text-xs font-medium text-[#9AA7AD] hover:text-white hover:border-[#00B2FF] transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-5">
                <p className="text-xs text-[#9AA7AD]">Total Pesanan</p>
                <p className="mt-2 text-2xl font-bold text-white">{orders.length}</p>
              </div>
              <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-5">
                <p className="text-xs text-[#9AA7AD]">Omzet Sukses</p>
                <p className="mt-2 text-2xl font-bold text-emerald-400">
                  {formatRupiah(successRevenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-5">
                <p className="text-xs text-[#9AA7AD]">Produk Aktif</p>
                <p className="mt-2 text-2xl font-bold text-[#00B2FF]">
                  {products.filter((p) => p.status === 'ACTIVE').length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-5">
                <p className="text-xs text-[#9AA7AD]">Total Pelanggan</p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {Math.max(
                    customers.length,
                    new Set(
                      orders
                        .map((o) => o.customer_phone || o.target_number || o.customer_name)
                        .filter((v) => v && v !== '-')
                    ).size
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-5">
              <h3 className="mb-4 text-sm font-semibold text-white">Pesanan Terbaru</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#38434A] text-[#9AA7AD]">
                    <tr>
                      <th className="pb-2">Kode</th>
                      <th className="pb-2">Produk</th>
                      <th className="pb-2">Tujuan</th>
                      <th className="pb-2">Nominal</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {orders.slice(0, 8).map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 font-mono text-sky-400">{o.order_code}</td>
                        <td className="py-2.5">{o.product_name}</td>
                        <td className="py-2.5">{o.target_number}</td>
                        <td className="py-2.5">{formatRupiah(o.amount)}</td>
                        <td className="py-2.5">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px]">
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada pesanan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-4">
            {/* Date Range Filter & Export Excel */}
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#38434A] bg-[#232A2D] p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#9AA7AD] mb-1">
                    Dari Tanggal
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-lg border border-[#38434A] bg-[#161A1C] px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#9AA7AD] mb-1">
                    Sampai Tanggal
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-lg border border-[#38434A] bg-[#161A1C] px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date().toISOString().slice(0, 10);
                      setStartDate(today);
                      setEndDate(today);
                    }}
                    className="rounded-lg border border-[#38434A] bg-[#161A1C] px-2.5 py-1.5 text-xs text-[#9AA7AD] hover:text-white hover:border-[#00B2FF] cursor-pointer"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const first = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
                      const today = now.toISOString().slice(0, 10);
                      setStartDate(first);
                      setEndDate(today);
                    }}
                    className="rounded-lg border border-[#38434A] bg-[#161A1C] px-2.5 py-1.5 text-xs text-[#9AA7AD] hover:text-white hover:border-[#00B2FF] cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setStartDate(`${now.getFullYear()}-01-01`);
                      setEndDate(now.toISOString().slice(0, 10));
                    }}
                    className="rounded-lg border border-[#38434A] bg-[#161A1C] px-2.5 py-1.5 text-xs text-[#9AA7AD] hover:text-white hover:border-[#00B2FF] cursor-pointer"
                  >
                    Tahun Ini
                  </button>
                  {(startDate || endDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartDate('');
                        setEndDate('');
                      }}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={filteredOrders.length === 0}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 px-4 py-2 text-xs font-bold text-slate-950 transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export Excel ({filteredOrders.length})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {['ALL', ...ORDER_STATUSES].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#00B2FF] text-[#161A1C] font-bold'
                      : 'bg-[#232A2D] text-[#9AA7AD] border border-[#38434A] hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#38434A] text-[#9AA7AD]">
                  <tr>
                    <th className="pb-2">Kode</th>
                    <th className="pb-2">Waktu</th>
                    <th className="pb-2">Pelanggan</th>
                    <th className="pb-2">Produk</th>
                    <th className="pb-2">Tujuan</th>
                    <th className="pb-2">Nominal</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#38434A]/60">
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 font-mono text-[#00B2FF]">{o.order_code}</td>
                      <td className="py-2.5 text-[#9AA7AD] whitespace-nowrap">
                        {new Date(o.created_at).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5">{o.customer_name}</td>
                      <td className="py-2.5">{o.product_name}</td>
                      <td className="py-2.5">{o.target_number}</td>
                      <td className="py-2.5">{formatRupiah(o.amount)}</td>
                      <td className="py-2.5">
                        <select
                          value={o.status}
                          onChange={(e) =>
                            void handleOrderStatusChange(o.id, e.target.value as OrderStatus)
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Sidebar Kategori Produk */}
            <aside className="lg:col-span-3 rounded-2xl border border-[#38434A] bg-[#232A2D] p-3 h-fit space-y-1">
              <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9AA7AD]">
                Kategori Katalog
              </p>
              {[
                { id: 'ALL', label: 'Semua Produk' },
                { id: 'top-up-game', label: 'TOP-UP GAME POPULER' },
                { id: 'e-wallet', label: 'E-WALLET POPULER' },
                { id: 'aplikasi-streaming', label: 'APLIKASI & STREAMING POPULER' },
                { id: 'pulsa', label: 'PULSA & PAKET DATA SELURUH OPERATOR' },
              ].map((cat) => {
                const active = productCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setProductCategoryFilter(cat.id)}
                    className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#00B2FF]/15 text-[#00B2FF] border border-[#00B2FF]/25'
                        : 'text-[#9AA7AD] hover:bg-[#1E2427] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </aside>

            {/* Konten Produk */}
            <div className="lg:col-span-9 space-y-4">
              <form
                onSubmit={handleAddProduct}
                className="flex flex-wrap gap-3 rounded-2xl border border-[#38434A] bg-[#232A2D] p-4"
              >
                <input
                  type="text"
                  placeholder="SKU (mis. ML86)"
                  value={newProdSku}
                  onChange={(e) => setNewProdSku(e.target.value)}
                  className="rounded-xl border border-[#38434A] bg-[#161A1C] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Nama Produk"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="flex-1 min-w-48 rounded-xl border border-[#38434A] bg-[#161A1C] px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  placeholder="Harga Jual"
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  className="w-36 rounded-xl border border-[#38434A] bg-[#161A1C] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-[#00B2FF] px-4 py-2 text-xs font-bold text-[#161A1C] hover:bg-[#26C0FF] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Produk
                </button>
              </form>

              <div className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#38434A] text-[#9AA7AD]">
                    <tr>
                      <th className="pb-2">SKU</th>
                      <th className="pb-2">Nama</th>
                      <th className="pb-2">Harga Jual</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#38434A]/60">
                    {products
                      .filter((p) => {
                        if (productCategoryFilter === 'ALL') return true;
                        const name = p.name.toLowerCase();
                        const sku = p.sku_code.toLowerCase();
                        if (productCategoryFilter === 'top-up-game')
                          return /ml|ff|pubg|genshin|valorant|hok|game|diamond|uc/.test(name + ' ' + sku);
                        if (productCategoryFilter === 'e-wallet')
                          return /dana|ovo|gopay|shopeepay|linkaja|ewallet/.test(name + ' ' + sku);
                        if (productCategoryFilter === 'aplikasi-streaming')
                          return /spotify|netflix|youtube|canva|chatgpt|viu|vidio|wetv|disney/.test(name + ' ' + sku);
                        if (productCategoryFilter === 'pulsa')
                          return /pulsa|telkomsel|xl|indosat|tri|axis|smartfren|by\.u|data|kuota/.test(name + ' ' + sku);
                        return true;
                      })
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 font-mono text-[#00B2FF]">{p.sku_code}</td>
                          <td className="py-2.5">{p.name}</td>
                          <td className="py-2.5">{formatRupiah(p.selling_price)}</td>
                          <td className="py-2.5">
                            <button
                              onClick={() => void handleToggleProductStatus(p)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                p.status === 'ACTIVE'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-[#161A1C] text-[#9AA7AD]'
                              }`}
                            >
                              {p.status}
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddCategory}
              className="flex gap-3 rounded-2xl border border-[#38434A] bg-[#232A2D] p-4"
            >
              <input
                type="text"
                placeholder="Nama Kategori Baru"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 rounded-xl border border-[#38434A] bg-[#161A1C] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-[#00B2FF] px-4 py-2 text-xs font-bold text-[#161A1C] hover:bg-[#26C0FF] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Kategori
              </button>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[#38434A] bg-[#232A2D] p-4 flex items-center justify-between gap-3"
                >
                  {editingCatId === c.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        className="flex-1 rounded-lg border border-[#38434A] bg-[#161A1C] px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUpdateCategory(c.id)}
                        className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-400 hover:bg-emerald-500/30 cursor-pointer"
                        title="Simpan"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="rounded-lg bg-[#161A1C] p-1.5 text-[#9AA7AD] hover:text-white cursor-pointer"
                        title="Batal"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-white truncate">{c.name}</p>
                        <p className="text-xs text-[#9AA7AD] truncate">/{c.slug}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleCategoryStatus(c)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-[#161A1C] text-[#9AA7AD]'
                          }`}
                        >
                          {c.status}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(c.id);
                            setEditingCatName(c.name);
                          }}
                          className="rounded-lg p-1.5 text-[#9AA7AD] hover:bg-[#161A1C] hover:text-[#00B2FF] cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(c.id)}
                          className="rounded-lg p-1.5 text-[#9AA7AD] hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'customers' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="pb-2">Nama</th>
                  <th className="pb-2">No. HP</th>
                  <th className="pb-2">Total Order</th>
                  <th className="pb-2">Total Belanja</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5">{c.name}</td>
                    <td className="py-2.5">{c.phone}</td>
                    <td className="py-2.5">{c.total_orders}</td>
                    <td className="py-2.5">{formatRupiah(c.total_spent)}</td>
                    <td className="py-2.5">
                      <button
                        onClick={() => void handleToggleCustomerStatus(c)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {c.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
