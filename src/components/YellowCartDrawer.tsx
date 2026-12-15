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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCodes, setSuccessCodes] = useState<string[] | null>(null);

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
    if (selectedItems.length === 0) return;
    setError(null);
    setSuccessCodes(null);
    setLoading(true);
    try {
      const codes = await submitCartOrdersToSupabase(selectedItems, customerName, customerPhone);
      const waTarget = normalizeWhatsappId(adminWhatsapp || '6281225203731');
      const lines = selectedItems
        .map(
          (item, i) =>
            `${i + 1}. ${item.productName} x${item.quantity || 1} (Tujuan: ${item.targetNumber}) - ${formatRupiah(item.amount * (item.quantity || 1))}`
        )
        .join('\n');
      const waText = encodeURIComponent(
        `Halo Admin PAYGO, saya mau konfirmasi pesanan:\nKode: ${codes.join(', ')}\nNama: ${customerName}\nNo. WA: ${customerPhone}\n\nDaftar Pesanan:\n${lines}\n\nTotal: ${formatRupiah(totalAmount)}`
      );
      window.open(`https://wa.me/${waTarget}?text=${waText}`, '_blank', 'noopener,noreferrer');
      setSuccessCodes(codes);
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
              {successCodes && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
                  <div className="flex items-center gap-2 font-semibold text-emerald-400 mb-1">
                    <CheckCircle2 className="h-4 w-4" />
                    Pesanan berhasil dikirim ke Admin!
                  </div>
                  <p>Kode pesanan: {successCodes.join(', ')}</p>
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
                  placeholder="Nama Anda"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <input
                  type="tel"
                  required
                  placeholder="No. WhatsApp (08xxx)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={loading || selectedItems.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Checkout ({selectedItems.length})</span>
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
