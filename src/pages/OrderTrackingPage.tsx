import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Printer,
  Search,
  XCircle,
} from 'lucide-react';
import {
  formatRupiah,
  formatWhatsappDisplay,
  type OrderStatus,
} from '../types/ppob.ts';
import { useRouter } from '../lib/router.tsx';

interface OrderReceiptData {
  orderCode: string;
  orderToken: string;
  serviceName: string;
  serviceSlug: string;
  productName: string;
  targetData: Record<string, string | boolean>;
  targetSummary: string;
  sellingPrice: number;
  adminFee: number;
  totalAmount: number;
  paymentStatus: string;
  status: OrderStatus;
  serialNumber?: string;
  expiresAt: string;
  paidAt?: string | null;
  createdAt: string;
  customerFirstName: string;
  waMessage?: string;
}

const STATUS_LABELS: Record<OrderStatus, { label: string; tone: string }> = {
  MENUNGGU_KONFIRMASI: { label: 'Menunggu Konfirmasi Pembayaran', tone: 'text-amber-400' },
  DIBAYAR: { label: 'Sudah Dibayar · Menunggu Proses', tone: 'text-[#00B2FF]' },
  DIPROSES: { label: 'Sedang Diproses ke Operator/Game', tone: 'text-[#00B2FF]' },
  SUKSES: { label: 'Transaksi Sukses', tone: 'text-emerald-400' },
  GAGAL: { label: 'Transaksi Gagal', tone: 'text-rose-400' },
  PERLU_REFUND: { label: 'Gagal · Dalam Proses Refund', tone: 'text-amber-400' },
  REFUND_SELESAI: { label: 'Refund Selesai', tone: 'text-emerald-400' },
  EXPIRED: { label: 'Kedaluwarsa', tone: 'text-[#9AA7AD]' },
  DIBATALKAN: { label: 'Dibatalkan', tone: 'text-rose-400' },
};

export function OrderTrackingPage({
  orderCodeParam,
  tokenParam,
  initialWaUrl,
  adminWhatsapp = '6282313126233',
}: {
  orderCodeParam?: string;
  tokenParam?: string;
  initialWaUrl?: string;
  adminWhatsapp?: string;
}) {
  const { navigate } = useRouter();
  const [codeInput, setCodeInput] = useState(orderCodeParam || '');
  const [waInput, setWaInput] = useState('');
  const [loading, setLoading] = useState(Boolean(orderCodeParam && tokenParam));
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderReceiptData | null>(null);
  const [waUrl, setWaUrl] = useState(initialWaUrl || '');
  const [resolvedAdminWa, setResolvedAdminWa] = useState(adminWhatsapp);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSn, setCopiedSn] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const fetchOrder = async (code: string, params: { token?: string; wa?: string }) => {
    setLoading(true);
    setError('');
    try {
      const qs = params.token
        ? `t=${encodeURIComponent(params.token)}`
        : `wa=${encodeURIComponent(params.wa || '')}`;
      const res = await fetch(`/api/public/orders/${encodeURIComponent(code)}?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pesanan tidak ditemukan');
      setOrder(data.order);
      if (!initialWaUrl && data.waUrl) setWaUrl(data.waUrl);
      if (data.adminWhatsapp) setResolvedAdminWa(data.adminWhatsapp);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderCodeParam && tokenParam) {
      fetchOrder(orderCodeParam, { token: tokenParam });
    }
  }, [orderCodeParam, tokenParam]);

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim() || !waInput.trim()) {
      setError('Masukkan Kode Order dan Nomor WhatsApp yang digunakan saat memesan.');
      return;
    }
    fetchOrder(codeInput.trim(), { wa: waInput.trim() });
  };

  const statusLink =
    order && typeof window !== 'undefined'
      ? `${window.location.origin}/pesanan/${order.orderCode}?t=${order.orderToken}`
      : '';

  const copyText = (txt: string, which: 'link' | 'sn' | 'msg') => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    if (which === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else if (which === 'sn') {
      setCopiedSn(true);
      setTimeout(() => setCopiedSn(false), 2000);
    } else {
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    }
  };

  const steps: { key: OrderStatus; label: string }[] = [
    { key: 'MENUNGGU_KONFIRMASI', label: 'Pesanan Dibuat' },
    { key: 'DIBAYAR', label: 'Pembayaran Terverifikasi' },
    { key: 'DIPROSES', label: 'Diproses Server' },
    { key: 'SUKSES', label: 'Selesai' },
  ];

  const getStepDone = (idx: number, st: OrderStatus) => {
    if (st === 'SUKSES') return true;
    if (st === 'DIPROSES') return idx <= 2;
    if (st === 'DIBAYAR') return idx <= 1;
    if (st === 'MENUNGGU_KONFIRMASI') return idx === 0;
    return false;
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 md:px-6 py-8 md:py-12">
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-2xl text-white">
          {order ? `Detail Pesanan ${order.orderCode}` : 'Cek Status Pesanan'}
        </h1>
        <p className="text-sm text-[#9AA7AD] mt-1">
          Lacak transaksi tanpa akun menggunakan Kode Order dan Nomor WhatsApp atau link status pribadi Anda.
        </p>
      </div>

      {/* Lookup Form (shown when not viewing via token or to search another order) */}
      {(!orderCodeParam || !tokenParam) && (
        <form
          onSubmit={handleManualLookup}
          className="bg-[#2A3235] border border-[#38434A] rounded-2xl p-5 md:p-6 mb-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end no-print"
        >
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#9AA7AD] mb-1.5">
              Kode Order
            </label>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Contoh: TRX-261214-A1B2"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm font-mono text-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#9AA7AD] mb-1.5">
              Nomor WhatsApp Pembeli
            </label>
            <input
              type="tel"
              value={waInput}
              onChange={(e) => setWaInput(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none tabular-nums"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Cek Pesanan</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-sm text-rose-200 flex items-center gap-2.5 mb-6">
          <XCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="h-64 rounded-2xl bg-[#232A2D] border border-[#38434A] animate-pulse" />
      )}

      {order && !loading && (
        <div className="bg-[#2A3235] border border-[#38434A] rounded-2xl p-6 space-y-6">
          {/* Status Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#38434A]">
            <div>
              <div className="text-xs text-[#9AA7AD] font-mono">{order.orderCode}</div>
              <div
                className={`font-display font-extrabold text-xl mt-1 ${
                  STATUS_LABELS[order.status]?.tone || 'text-white'
                }`}
              >
                {STATUS_LABELS[order.status]?.label || order.status}
              </div>
              <div className="text-xs text-[#9AA7AD] mt-1">
                Dibuat pada {new Date(order.createdAt).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-3.5 rounded-xl border border-[#38434A] hover:border-white text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk</span>
              </button>

              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-4 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-xs uppercase tracking-wide flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Buka WhatsApp Admin</span>
                </a>
              )}
            </div>
          </div>

          {/* Progress Steps */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {steps.map((st, idx) => {
              const done = getStepDone(idx, order.status);
              return (
                <div
                  key={st.key}
                  className={`px-3 py-2.5 rounded-lg text-xs flex items-center gap-2.5 ${
                    done
                      ? 'bg-[#00B2FF]/15 text-white'
                      : 'bg-[#1E2427] text-[#9AA7AD]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00B2FF] shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" />
                  )}
                  <span className="font-semibold">{st.label}</span>
                </div>
              );
            })}
          </div>

          {/* Direct WhatsApp Admin Connect Panel when waiting payment */}
          {order.status === 'MENUNGGU_KONFIRMASI' && waUrl && (
            <div className="bg-[#00B2FF]/10 border border-[#00B2FF]/45 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-white">
                  Kirim Pesanan ke WhatsApp Admin ({formatWhatsappDisplay(resolvedAdminWa)})
                </div>
                <p className="text-xs text-[#CBD5DC] mt-1 leading-relaxed">
                  Lanjutkan chat ke nomor resmi admin untuk mendapatkan instruksi transfer atau QRIS pembayaran.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-4 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat WhatsApp Admin</span>
                </a>
                {order.waMessage && (
                  <button
                    type="button"
                    onClick={() => copyText(order.waMessage || '', 'msg')}
                    className="h-10 px-3 rounded-xl border border-[#38434A] hover:border-white text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMsg ? <Check className="w-3.5 h-3.5 text-[#00B2FF]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMsg ? 'Tersalin' : 'Salin Format Order'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Serial Number / Token PLN Box if SUKSES */}
          {order.serialNumber && (
            <div className="bg-[#1E2427] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Serial Number / Kode Token
                </div>
                <div className="font-mono font-bold text-base md:text-lg text-white mt-1 break-all">
                  {order.serialNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(order.serialNumber || '', 'sn')}
                className="px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-center cursor-pointer no-print"
              >
                {copiedSn ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSn ? 'Tersalin' : 'Salin SN'}</span>
              </button>
            </div>
          )}

          {/* Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#1E2427] rounded-xl p-4 text-sm">
            <div>
              <div className="text-xs text-[#9AA7AD]">Layanan</div>
              <div className="font-semibold text-white mt-0.5">{order.serviceName}</div>
            </div>
            <div>
              <div className="text-xs text-[#9AA7AD]">Produk / Nominal</div>
              <div className="font-semibold text-white mt-0.5">{order.productName}</div>
            </div>
            <div>
              <div className="text-xs text-[#9AA7AD]">Data Tujuan</div>
              <div className="font-mono text-white mt-0.5 break-all">{order.targetSummary}</div>
            </div>
            <div>
              <div className="text-xs text-[#9AA7AD]">Total Bayar</div>
              <div className="font-display font-extrabold text-lg text-[#00B2FF] tabular-nums mt-0.5">
                {formatRupiah(order.totalAmount)}
              </div>
            </div>
          </div>

          {/* Shareable / Saveable Token Status Link */}
          {statusLink && (
            <div className="border-t border-[#38434A] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">Link Status Pesanan Anda</div>
                <div className="text-xs text-[#9AA7AD] font-mono truncate mt-0.5">
                  {statusLink}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(statusLink, 'link')}
                className="px-3.5 py-2 rounded-lg border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#00B2FF]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Tersalin' : 'Salin Link'}</span>
              </button>
            </div>
          )}

          <div className="pt-2 flex justify-between items-center text-xs text-[#9AA7AD] no-print">
            <button
              type="button"
              onClick={() => navigate(`/order/${order.serviceSlug}`)}
              className="text-[#00B2FF] hover:underline font-semibold cursor-pointer"
            >
              Order {order.serviceName} lagi
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-white cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
