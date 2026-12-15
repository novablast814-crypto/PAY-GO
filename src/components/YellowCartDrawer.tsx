import React, { useState } from 'react';
import { ShoppingCart, Trash2, X, CheckCircle2, Loader2, Plus, Minus, ArrowRight } from 'lucide-react';
import { submitCartOrdersToSupabase, useCart } from '../lib/cart.tsx';
import { formatRupiah, normalizeWhatsappId } from '../types/ppob.ts';

export function YellowCartDrawer({ adminWhatsapp }: { adminWhatsapp?: string }) {
  const {
    items,
    isOpen,
    setIsOpen,
    addItem,
    updateQuantity,
    toggleSelect,
    toggleSelectAll,
    removeItem,
    removeSelected,
    selectedItems,
    totalAmount,
  } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    codes: string[];
    waUrl: string;
  } | null>(null);

  const isPhoneValid = /^(08|628|\+628)\d{7,12}$/.test(customerPhone.replace(/\s+/g, ''));
  const isFormValid =
    customerName.trim().length >= 2 && isPhoneValid && selectedItems.length > 0;

  // Quick add form if cart is empty or user wants to add manually
  const [quickProduct, setQuickProduct] = useState('');
  const [quickTarget, setQuickTarget] = useState('');
  const [quickAmount, setQuickAmount] = useState('');

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickProduct.trim() || !quickTarget.trim()) return;
    addItem({
      productName: quickProduct.trim(),
      targetNumber: quickTarget.trim(),
      amount: Number(quickAmount) || 0,
    });
    setQuickProduct('');
    setQuickTarget('');
    setQuickAmount('');
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setError(null);
    setCreatedOrder(null);
    setLoading(true);
    try {
      const itemsWithNotes = selectedItems.map((i) => ({
        ...i,
        notes: [customerEmail ? `Email: ${customerEmail}` : '', notes].filter(Boolean).join(' | '),
      }));
      const codes = await submitCartOrdersToSupabase(itemsWithNotes, customerName, customerPhone);
      const waTarget = normalizeWhatsappId(adminWhatsapp || '6281225203731');
      const detailLines = selectedItems
        .map(
          (item) =>
            `- Produk: ${item.productName}${
              (item.quantity || 1) > 1 ? ` (x${item.quantity})` : ''
            }\n- Tujuan / UID: ${item.targetNumber}`
        )
        .join('\n');
      const waText = encodeURIComponent(
        `Halo Admin PAY-GO! 👋\n\nSaya ingin melakukan pemesanan layanan digital dengan detail sebagai berikut:\n\n📋 *Detail Pesanan*\n${detailLines}\n- Total Pembayaran: *${formatRupiah(totalAmount)}*\n\n👤 *Data Pemesan*\n- Nama: ${customerName.trim()}\n- No. WhatsApp: ${customerPhone.trim()}\n- Kode Order: ${codes.join(', ')}${notes.trim() ? `\n- Catatan: ${notes.trim()}` : ''}\n\nMohon informasi mengenai metode pembayaran yang tersedia beserta nomor rekening atau QRIS untuk menyelesaikan transaksi.\n\nSaya menunggu konfirmasi dari Admin PAY-GO.\n\nTerima kasih atas bantuannya! 🙏\n\n*PAY-GO — Your Digital Needs, Made Easy!* ✨`
      );
      const waUrl = `https://wa.me/${waTarget}?text=${waText}`;
      setCreatedOrder({ codes, waUrl });
      removeSelected();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-slate-900 text-slate-100 shadow-2xl border-l border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    Keranjang Saya ({items.length})
                  </h2>
                  <p className="text-xs text-slate-400">Pilih item lalu Checkout ke Admin WA</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {createdOrder && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Pesanan berhasil disimpan!
                  </div>
                  <p>
                    Kode Order: <strong className="font-mono">{createdOrder.codes.join(', ')}</strong>
                  </p>
                  <a
                    href={createdOrder.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-emerald-400"
                  >
                    Hubungi Admin via WhatsApp
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {error}
                </div>
              )}

              {/* Quick Add Item */}
              <form
                onSubmit={handleQuickAdd}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5"
              >
                <p className="text-xs font-semibold text-amber-400">Tambah Pesanan ke Keranjang</p>
                <input
                  type="text"
                  required
                  placeholder="Nama Produk (mis. ML 86 Diamonds)"
                  value={quickProduct}
                  onChange={(e) => setQuickProduct(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="No. Tujuan / ID"
                    value={quickTarget}
                    onChange={(e) => setQuickTarget(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Harga (Rp)"
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400/15 border border-amber-400/30 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Masukkan Keranjang
                </button>
              </form>

              {/* Cart Items */}
              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Keranjang masih kosong.
                  </p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected !== false}
                            onChange={() => toggleSelect(item.id)}
                            className="mt-1 h-4 w-4 accent-amber-400 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Tujuan: {item.targetNumber}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            className="text-slate-400 hover:text-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-5 text-center text-xs font-semibold text-white">
                            {item.quantity || 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            className="text-slate-400 hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-xs font-bold text-amber-400">
                          {formatRupiah(item.amount * (item.quantity || 1))}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Checkout Footer */}
            {items.length > 0 && (
              <form
                onSubmit={handleCheckout}
                className="border-t border-slate-800 bg-slate-950/80 p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedItems.length === items.length}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="h-4 w-4 accent-amber-400 cursor-pointer"
                    />
                    <span>Semua</span>
                  </label>
                  <div className="text-right">
                    <span className="text-slate-400 mr-2">Total:</span>
                    <span className="text-sm font-bold text-amber-400">
                      {formatRupiah(totalAmount)}
                    </span>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <div>
                  <input
                    type="tel"
                    required
                    placeholder="Nomor WhatsApp (08xxx / 628xxx) *"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                  {customerPhone && !isPhoneValid && (
                    <p className="mt-1 text-[11px] text-rose-400">
                      Format nomor WhatsApp tidak valid (contoh: 081234567890)
                    </p>
                  )}
                </div>
                <input
                  type="email"
                  placeholder="Email (opsional)"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <input
                  type="text"
                  placeholder="Catatan tambahan (opsional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={loading || !isFormValid}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Buat Pesanan ({selectedItems.length})</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
