import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Loader2,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import type {
  ProductPublic,
  ServiceFieldConfig,
  ServiceItem,
} from '../types/ppob.ts';
import {
  buildDynamicTargetSchema,
  formatRupiah,
  formatWhatsappDisplay,
  normalizeWhatsappId,
} from '../types/ppob.ts';
import { useRouter } from '../lib/router.tsx';
import { useCart } from '../lib/cart.tsx';
import { ServiceIconTile } from '../components/BrandIcons.tsx';

interface OrderPageProps {
  slug: string;
  brandName: string;
  adminWhatsapp?: string;
  onOrderCreated: (payload: {
    orderCode: string;
    orderToken: string;
    waUrl: string;
    order: Record<string, unknown>;
  }) => void;
}

interface InquiryResult {
  id: string;
  customerName: string;
  period: string;
  billAmount: number;
  adminFee: number;
  totalAmount: number;
}

export function OrderPage({
  slug,
  brandName,
  adminWhatsapp = '6285700079299',
  onOrderCreated,
}: OrderPageProps) {
  const { navigate } = useRouter();
  const { addItem } = useCart();
  const [loading, setLoading] = useState(true);
  const [service, setService] = useState<ServiceItem | null>(null);
  const [products, setProducts] = useState<ProductPublic[]>([]);
  const [pulsaOperators, setPulsaOperators] = useState<ServiceItem[]>([]);
  const [errorLoad, setErrorLoad] = useState('');

  // Form states
  const [targetData, setTargetData] = useState<Record<string, string | boolean>>({});
  const [selectedGroup, setSelectedGroup] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [showAllProducts, setShowAllProducts] = useState(false);

  // Contact & Agreements
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [agreeDataCorrect, setAgreeDataCorrect] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formRenderedAt, setFormRenderedAt] = useState<number>(() => Date.now());

  // Check ID & Inquiry states
  const [checkingId, setCheckingId] = useState(false);
  const [checkIdResult, setCheckIdResult] = useState<{
    valid: boolean;
    accountName?: string;
    message: string;
  } | null>(null);

  const [inquiring, setInquiring] = useState(false);
  const [inquiryResult, setInquiryResult] = useState<InquiryResult | null>(null);
  const [inquiryError, setInquiryError] = useState('');

  // Submission & validation feedback
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorLoad('');
    setCheckIdResult(null);
    setInquiryResult(null);
    setInquiryError('');
    setFieldErrors({});
    setSubmitError('');
    setShowAllProducts(false);
    setFormRenderedAt(Date.now());

    fetch(`/api/public/services/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Layanan tidak ditemukan');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        const srv: ServiceItem = data.service;
        const prods: ProductPublic[] = data.products || [];
        setService(srv);
        setProducts(prods);
        setPulsaOperators(data.pulsaOperators || []);

        const firstGroup = prods[0]?.group || '';
        setSelectedGroup(firstGroup);
        const firstActiveProd = prods.find((p) => p.status === 'ACTIVE');
        setSelectedProductId(firstActiveProd?.id || '');

        // Preserve phone_number when switching pulsa operators
        setTargetData((prev) => {
          const next: Record<string, string | boolean> = {};
          for (const f of srv.fieldConfig) {
            if (f.key === 'phone_number' && prev.phone_number) {
              next[f.key] = prev.phone_number;
            } else if (f.type === 'select' && f.options?.length) {
              next[f.key] = f.options[0].value;
            } else if (f.type === 'checkbox') {
              next[f.key] = false;
            } else {
              next[f.key] = '';
            }
          }
          return next;
        });
      })
      .catch((err) => {
        if (active) setErrorLoad(err.message || 'Gagal memuat layanan');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.group));
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (!selectedGroup) return products;
    return products.filter((p) => p.group === selectedGroup);
  }, [products, selectedGroup]);

  const visibleProducts = showAllProducts
    ? filteredProducts
    : filteredProducts.slice(0, 16);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  // Auto-detect Pulsa Operator from phone number prefix
  const handlePulsaPhoneChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    setTargetData((prev) => ({ ...prev, phone_number: digitsOnly }));

    let normalized08 = digitsOnly;
    if (normalized08.startsWith('62')) normalized08 = '0' + normalized08.slice(2);
    else if (normalized08.startsWith('8')) normalized08 = '0' + normalized08;

    if (normalized08.length >= 4 && pulsaOperators.length > 0) {
      const matched = pulsaOperators.find((op) =>
        op.numberPrefixes.some((pref) => normalized08.startsWith(pref))
      );
      if (matched && service && matched.slug !== service.slug) {
        navigate(`/order/${matched.slug}`);
      }
    }
  };

  const handleCheckId = async () => {
    if (!service) return;
    setCheckingId(true);
    setCheckIdResult(null);
    try {
      const res = await fetch('/api/public/check-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceSlug: service.slug, targetData }),
      });
      const data = await res.json();
      setCheckIdResult(data);
    } catch {
      setCheckIdResult({ valid: false, message: 'Gagal menghubungi server cek ID' });
    } finally {
      setCheckingId(false);
    }
  };

  const handleInquiry = async () => {
    if (!service) return;
    const customerNo = String(targetData.customer_no || '').trim();
    if (customerNo.length < 5) {
      setInquiryError('Masukkan ID pelanggan yang valid terlebih dahulu');
      return;
    }
    setInquiring(true);
    setInquiryError('');
    setInquiryResult(null);
    try {
      const extraLabel = String(targetData.wilayah || targetData.bulan || '');
      const res = await fetch('/api/public/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceSlug: service.slug,
          customerNo,
          extraLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal cek tagihan');
      setInquiryResult(data.inquiry);
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Gagal cek tagihan');
    } finally {
      setInquiring(false);
    }
  };

  const totalAmount = useMemo(() => {
    if (!service) return 0;
    if (service.type === 'PASCABAYAR') {
      return inquiryResult ? inquiryResult.totalAmount : 0;
    }
    if (!selectedProduct) return 0;
    return selectedProduct.sellingPrice + selectedProduct.adminFee;
  }, [service, selectedProduct, inquiryResult]);

  const receiverPreview = useMemo(() => {
    if (!service) return '-';
    if (service.isPulsaOperator) {
      const norm = normalizeWhatsappId(String(targetData.phone_number || ''));
      return norm ? `+${norm}` : '-';
    }
    const vals = service.fieldConfig
      .map((f) => {
        const v = targetData[f.key];
        if (!v) return '';
        return f.type === 'phone' ? normalizeWhatsappId(String(v)) : String(v);
      })
      .filter(Boolean);
    return vals.join(' · ') || '-';
  }, [service, targetData]);

  const allDynamicFields: ServiceFieldConfig[] = useMemo(() => {
    if (!service) return [];
    return [...service.fieldConfig, ...(selectedProduct?.extraFieldConfig ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );
  }, [service, selectedProduct]);

  const isReadyToOrder = useMemo(() => {
    if (!service || !selectedProduct) return false;
    if (service.type === 'PASCABAYAR' && !inquiryResult) return false;
    if (!agreeDataCorrect || !agreeTerms) return false;
    if (customerName.trim().length < 2) return false;
    if (!/^628\d{7,12}$/.test(normalizeWhatsappId(customerWhatsapp))) return false;

    const schema = buildDynamicTargetSchema(allDynamicFields);
    return schema.safeParse(targetData).success;
  }, [
    service,
    selectedProduct,
    inquiryResult,
    agreeDataCorrect,
    agreeTerms,
    customerName,
    customerWhatsapp,
    allDynamicFields,
    targetData,
  ]);

  const handleSubmitOrder = async () => {
    if (!service || !selectedProduct) return;
    setSubmitError('');
    const errs: Record<string, string> = {};

    const schema = buildDynamicTargetSchema(allDynamicFields);
    const parsed = schema.safeParse(targetData);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] || '');
        if (k) errs[k] = issue.message;
      }
    }
    if (customerName.trim().length < 2) errs.customerName = 'Nama minimal 2 karakter';
    if (!/^628\d{7,12}$/.test(normalizeWhatsappId(customerWhatsapp))) {
      errs.customerWhatsapp = 'Masukkan nomor WhatsApp aktif (08xx / 628xx)';
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      errs.customerEmail = 'Format email tidak valid';
    }
    if (!agreeDataCorrect) errs.agreeDataCorrect = 'Wajib dicentang';
    if (!agreeTerms) errs.agreeTerms = 'Wajib dicentang';
    if (service.type === 'PASCABAYAR' && !inquiryResult) {
      errs.inquiry = 'Klik Cek Tagihan terlebih dahulu';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: service.id,
          productId: selectedProduct.id,
          customerName: customerName.trim(),
          customerWhatsapp: customerWhatsapp.trim(),
          customerEmail: customerEmail.trim(),
          agreeDataCorrect,
          agreeTerms,
          targetData,
          inquiryId: inquiryResult?.id,
          website_url: honeypot,
          formRenderedAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat pesanan');
      }
      onOrderCreated(data);
      navigate(`/pesanan/${data.orderCode}?t=${encodeURIComponent(data.orderToken)}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Terjadi kesalahan saat checkout');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
        <div className="h-32 rounded-2xl bg-[#232A2D] animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-96 rounded-2xl bg-[#232A2D] animate-pulse" />
          <div className="lg:col-span-4 h-72 rounded-2xl bg-[#232A2D] animate-pulse" />
        </div>
      </div>
    );
  }

  if (errorLoad || !service) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-white">Layanan Tidak Ditemukan</h1>
        <p className="text-sm text-[#9AA7AD] mt-2">{errorLoad}</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-sm cursor-pointer"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  const renderDynamicField = (field: ServiceFieldConfig) => {
    const val = targetData[field.key];
    const errMsg = fieldErrors[field.key];

    if (field.type === 'select') {
      return (
        <div key={field.id}>
          <label className="block text-sm font-semibold text-white mb-1.5">
            {field.label}
            {field.required && <span className="text-[#00B2FF] ml-1">*</span>}
          </label>
          <select
            value={String(val || '')}
            onChange={(e) => {
              setTargetData((prev) => ({ ...prev, [field.key]: e.target.value }));
              setCheckIdResult(null);
              setInquiryResult(null);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white focus:outline-none focus:border-[#00B2FF]"
          >
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {field.helpText && <p className="text-xs text-[#9AA7AD] mt-1">{field.helpText}</p>}
          {errMsg && <p className="text-xs text-rose-400 mt-1">{errMsg}</p>}
        </div>
      );
    }

    if (field.type === 'radio') {
      return (
        <div key={field.id}>
          <label className="block text-sm font-semibold text-white mb-2">
            {field.label}
            {field.required && <span className="text-[#00B2FF] ml-1">*</span>}
          </label>
          <div className="flex flex-wrap gap-2">
            {(field.options || []).map((opt) => {
              const checked = String(val) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTargetData((prev) => ({ ...prev, [field.key]: opt.value }))}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                    checked
                      ? 'border-[#00B2FF] bg-[#00B2FF]/15 text-[#00B2FF]'
                      : 'border-[#38434A] bg-[#1E2427] text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {errMsg && <p className="text-xs text-rose-400 mt-1">{errMsg}</p>}
        </div>
      );
    }

    if (field.type === 'textarea') {
      return (
        <div key={field.id} className="sm:col-span-2">
          <label className="block text-sm font-semibold text-white mb-1.5">
            {field.label}
            {field.required && <span className="text-[#00B2FF] ml-1">*</span>}
          </label>
          <textarea
            rows={2}
            value={String(val || '')}
            placeholder={field.placeholder}
            onChange={(e) => setTargetData((prev) => ({ ...prev, [field.key]: e.target.value }))}
            className="w-full p-3 rounded-xl bg-[#1E2427] border border-[#38434A] text-sm text-white placeholder:text-[#7E8C94] focus:outline-none focus:border-[#00B2FF]"
          />
          {field.helpText && <p className="text-xs text-[#9AA7AD] mt-1">{field.helpText}</p>}
          {errMsg && <p className="text-xs text-rose-400 mt-1">{errMsg}</p>}
        </div>
      );
    }

    if (field.type === 'checkbox') {
      return (
        <div key={field.id} className="sm:col-span-2">
          <label className="flex items-center gap-2.5 text-sm text-[#CBD5DC] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) =>
                setTargetData((prev) => ({ ...prev, [field.key]: e.target.checked }))
              }
              className="w-4 h-4 accent-[#00B2FF]"
            />
            <span>{field.label}</span>
          </label>
          {errMsg && <p className="text-xs text-rose-400 mt-1">{errMsg}</p>}
        </div>
      );
    }

    return (
      <div key={field.id}>
        <label className="block text-sm font-semibold text-white mb-1.5">
          {field.label}
          {field.required && <span className="text-[#00B2FF] ml-1">*</span>}
        </label>
        <input
          type={field.type === 'email' ? 'email' : 'text'}
          inputMode={field.type === 'number' || field.type === 'phone' ? 'numeric' : 'text'}
          value={String(val || '')}
          placeholder={field.placeholder}
          onChange={(e) => {
            const raw = e.target.value;
            const nextVal = field.type === 'number' ? raw.replace(/\D/g, '') : raw;
            setTargetData((prev) => ({ ...prev, [field.key]: nextVal }));
            setCheckIdResult(null);
            setInquiryResult(null);
          }}
          className={`w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border text-sm text-white placeholder:text-[#7E8C94] focus:outline-none transition-colors ${
            errMsg ? 'border-rose-500' : 'border-[#38434A] focus:border-[#00B2FF]'
          }`}
        />
        {field.helpText && <p className="text-xs text-[#9AA7AD] mt-1">{field.helpText}</p>}
        {errMsg && <p className="text-xs text-rose-400 mt-1">{errMsg}</p>}
      </div>
    );
  };

  return (
    <div className="pb-24 lg:pb-12">
      {/* Top Page Banner */}
      <div className="bg-[#1C2124] border-b border-[#38434A]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex items-center gap-2 text-xs text-[#9AA7AD] mb-4">
            <button type="button" onClick={() => navigate('/')} className="hover:text-white cursor-pointer">
              Beranda
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span>{service.isPulsaOperator ? 'Top Up Pulsa' : 'Layanan'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-white font-medium">{service.name}</span>
          </div>

          <div className="flex items-center gap-4 md:gap-6">
            {service.isPulsaOperator ? (
              <img
                src="/src/assets/images/pulsa_banner_illustration_1797237138612.jpg"
                alt="Isi ulang pulsa Indonesia"
                referrerPolicy="no-referrer"
                className="w-20 h-20 md:w-24 md:h-24 rounded-2xl object-cover border border-[#38434A] shrink-0"
              />
            ) : (
              <ServiceIconTile
                iconKey={service.iconKey}
                imageUrl={service.imageUrl}
                accentColor={service.accentColor}
                name={service.name}
                size="lg"
              />
            )}

            <div>
              <h1 className="font-display font-extrabold text-xl md:text-2xl text-white text-balance">
                {service.isPulsaOperator
                  ? `Di Indonesia, Anda dapat mengisi ulang pulsa & paket data ${service.name.replace(' Indonesia', '')} dari mana saja, dengan cepat.`
                  : `${service.name}`}
              </h1>
              <p className="text-sm text-[#9AA7AD] mt-1.5 max-w-2xl">
                {service.description}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Checkout Layout */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT (2/3): Numbered Wizard Panel */}
        <div className="lg:col-span-8 bg-[#2A3235] border border-[#38434A] rounded-2xl p-5 md:p-6 space-y-6">
          {/* STEP 1: Target Input (Pulsa fixed +62 OR Dynamic Service Fields) */}
          {service.isPulsaOperator ? (
            <>
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                    1
                  </span>
                  <h2 className="font-display font-bold text-base text-white">Nomor Penerima</h2>
                </div>

                <div className="max-w-md">
                  <div
                    className={`flex items-center h-12 rounded-xl bg-[#1E2427] border overflow-hidden ${
                      fieldErrors.phone_number
                        ? 'border-rose-500'
                        : 'border-[#38434A] focus-within:border-[#00B2FF]'
                    }`}
                  >
                    <span className="h-full px-4 bg-[#22282B] border-r border-[#38434A] flex items-center gap-2 text-sm font-mono font-semibold text-[#9AA7AD] shrink-0">
                      <span>+62</span>
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={String(targetData.phone_number || '')}
                      onChange={(e) => handlePulsaPhoneChange(e.target.value)}
                      placeholder="817xxxxxxxx atau 0817xxxxxxxx"
                      className="flex-1 h-full px-3.5 bg-transparent text-sm text-white placeholder:text-[#7E8C94] focus:outline-none tabular-nums"
                    />
                  </div>
                  <p className="text-xs text-[#9AA7AD] mt-1.5">
                    Operator terdeteksi otomatis dari awalan nomor ({service.numberPrefixes.join(', ')}), atau pilih manual di bawah.
                  </p>
                  {fieldErrors.phone_number && (
                    <p className="text-xs text-rose-400 mt-1">{fieldErrors.phone_number}</p>
                  )}
                </div>
              </div>

              <hr className="border-[#38434A]" />

              {/* STEP 2: Pilih Operator */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                    2
                  </span>
                  <h2 className="font-display font-bold text-base text-white">Pilih Operator</h2>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
                  {pulsaOperators.map((op) => {
                    const selected = op.slug === service.slug;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => navigate(`/order/${op.slug}`)}
                        className={`p-2.5 sm:p-3 rounded-xl border flex items-center gap-2 sm:gap-3 text-left transition-all cursor-pointer min-w-0 ${
                          selected
                            ? 'border-[#00B2FF] bg-[#00B2FF]/12 shadow-sm'
                            : 'border-[#38434A] bg-[#1E2427] hover:border-[#52626B]'
                        }`}
                      >
                        <ServiceIconTile
                          iconKey={op.iconKey}
                          accentColor={op.accentColor}
                          name={op.name}
                          size="sm"
                        />
                        <span className="font-display font-semibold text-sm text-white truncate">
                          {op.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                    1
                  </span>
                  <h2 className="font-display font-bold text-base text-white">
                    {service.type === 'PASCABAYAR'
                      ? 'Masukkan Nomor Pelanggan / ID Tagihan'
                      : 'Masukkan Data Akun / Tujuan'}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {service.fieldConfig.map((f) => renderDynamicField(f))}
              </div>

              {checkIdResult && (
                <div
                  className={`mt-3 p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    checkIdResult.valid
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {checkIdResult.valid ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {checkIdResult.message}
                    {checkIdResult.accountName && (
                      <strong className="ml-1.5 text-white">
                        ({checkIdResult.accountName})
                      </strong>
                    )}
                  </span>
                </div>
              )}

              {service.type === 'PASCABAYAR' && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleInquiry}
                    disabled={inquiring}
                    className="px-5 py-2.5 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-xs uppercase tracking-wide inline-flex items-center gap-2 cursor-pointer"
                  >
                    {inquiring && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Cek Tagihan Sekarang</span>
                  </button>
                  {(inquiryError || fieldErrors.inquiry) && (
                    <p className="text-xs text-rose-400 mt-2">
                      {inquiryError || fieldErrors.inquiry}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <hr className="border-[#38434A]" />

          {/* STEP 2/3: Pilih Nominal OR Hasil Cek Tagihan */}
          {service.type === 'PASCABAYAR' ? (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                  2
                </span>
                <h2 className="font-display font-bold text-base text-white">Rincian Tagihan</h2>
              </div>

              {inquiryResult ? (
                <div className="bg-[#1E2427] border border-[#00B2FF]/50 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-[#9AA7AD]">Nama Pelanggan</div>
                    <div className="font-semibold text-white mt-0.5">{inquiryResult.customerName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9AA7AD]">Periode</div>
                    <div className="font-semibold text-white mt-0.5">{inquiryResult.period}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9AA7AD]">Tagihan + Admin</div>
                    <div className="font-semibold text-white mt-0.5 tabular-nums">
                      {formatRupiah(inquiryResult.billAmount)} + {formatRupiah(inquiryResult.adminFee)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9AA7AD]">Total Bayar</div>
                    <div className="font-display font-bold text-[#00B2FF] mt-0.5 tabular-nums">
                      {formatRupiah(inquiryResult.totalAmount)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#1E2427] border border-[#38434A] rounded-xl p-4 text-sm text-[#9AA7AD]">
                  Masukkan nomor pelanggan lalu klik <strong className="text-white">Cek Tagihan Sekarang</strong> untuk melihat nominal tagihan resmi.
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                    {service.isPulsaOperator ? '3' : '2'}
                  </span>
                  <h2 className="font-display font-bold text-base text-white">
                    Pilih Nominal / Produk
                  </h2>
                </div>

                {groups.length > 1 && (
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1E2427] border border-[#38434A] self-start">
                    {groups.map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => {
                          setSelectedGroup(grp);
                          setShowAllProducts(false);
                          const firstInGroup = products.find(
                            (p) => p.group === grp && p.status === 'ACTIVE'
                          );
                          if (firstInGroup) setSelectedProductId(firstInGroup.id);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedGroup === grp
                            ? 'bg-[#00B2FF] text-[#161A1C]'
                            : 'text-[#9AA7AD] hover:text-white'
                        }`}
                      >
                        {grp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
                {visibleProducts.map((prod) => {
                  const isDisrupted = prod.status === 'DISRUPTED';
                  const isSelected = prod.id === selectedProductId && !isDisrupted;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      disabled={isDisrupted}
                      onClick={() => setSelectedProductId(prod.id)}
                      className={`p-2.5 sm:p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 min-w-0 ${
                        isDisrupted
                          ? 'border-[#38434A]/60 bg-[#1E2427]/40 opacity-50 cursor-not-allowed'
                          : isSelected
                          ? 'border-[#00B2FF] bg-[#00B2FF]/12 cursor-pointer'
                          : 'border-[#38434A] bg-[#1E2427] hover:border-[#52626B] cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white leading-snug">
                            {prod.name}
                          </span>
                          {isDisrupted && (
                            <span className="text-[11px] font-semibold text-amber-400 shrink-0">
                              Gangguan
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#9AA7AD] mt-1 line-clamp-2">
                          {prod.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#38434A]/60">
                        <span className="font-display font-extrabold text-sm text-[#00B2FF] tabular-nums">
                          {formatRupiah(prod.sellingPrice)}
                        </span>
                        {prod.validity && (
                          <span className="text-[11px] text-[#9AA7AD]">{prod.validity}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredProducts.length > 16 && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllProducts((v) => !v)}
                    className="px-4 py-2 rounded-lg border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold text-white hover:text-[#00B2FF] cursor-pointer"
                  >
                    {showAllProducts
                      ? 'Tampilkan Lebih Sedikit'
                      : `Lihat Lebih Banyak (${filteredProducts.length - 16} lagi)`}
                  </button>
                </div>
              )}

              {/* Product-specific extra dynamic fields if configured */}
              {selectedProduct?.extraFieldConfig &&
                selectedProduct.extraFieldConfig.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#38434A] grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {selectedProduct.extraFieldConfig.map((f) => renderDynamicField(f))}
                  </div>
                )}
            </div>
          )}

          <hr className="border-[#38434A]" />

          {/* STEP 3/4: Kontak & Persetujuan */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-6 h-6 rounded-md bg-[#1E2427] border border-[#38434A] text-xs font-mono font-bold text-white flex items-center justify-center">
                {service.isPulsaOperator ? '4' : '3'}
              </span>
              <h2 className="font-display font-bold text-base text-white">
                Data Kontak &amp; Konfirmasi
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-white mb-1.5">
                  Nama Lengkap <span className="text-[#00B2FF]">*</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none"
                />
                {fieldErrors.customerName && (
                  <p className="text-xs text-rose-400 mt-1">{fieldErrors.customerName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-white mb-1.5">
                  Nomor WhatsApp <span className="text-[#00B2FF]">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none tabular-nums"
                />
                {fieldErrors.customerWhatsapp && (
                  <p className="text-xs text-rose-400 mt-1">{fieldErrors.customerWhatsapp}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-white mb-1.5">
                  Email <span className="text-xs text-[#9AA7AD] font-normal">(Opsional)</span>
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="email@contoh.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] focus:border-[#00B2FF] text-sm text-white focus:outline-none"
                />
                {fieldErrors.customerEmail && (
                  <p className="text-xs text-rose-400 mt-1">{fieldErrors.customerEmail}</p>
                )}
              </div>
            </div>

            {/* Honeypot */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="mt-5 space-y-2.5">
              <label className="flex items-start gap-2.5 text-xs md:text-sm text-[#CBD5DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeDataCorrect}
                  onChange={(e) => setAgreeDataCorrect(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#00B2FF]"
                />
                <span>Saya memastikan data tujuan dan nomor WhatsApp di atas sudah benar.</span>
              </label>
              {fieldErrors.agreeDataCorrect && (
                <p className="text-xs text-rose-400 pl-6">{fieldErrors.agreeDataCorrect}</p>
              )}

              <label className="flex items-start gap-2.5 text-xs md:text-sm text-[#CBD5DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#00B2FF]"
                />
                <span>
                  Saya setuju dengan{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/syarat-ketentuan')}
                    className="text-[#00B2FF] underline cursor-pointer"
                  >
                    Syarat &amp; Ketentuan
                  </button>{' '}
                  yang berlaku di {brandName}.
                </span>
              </label>
              {fieldErrors.agreeTerms && (
                <p className="text-xs text-rose-400 pl-6">{fieldErrors.agreeTerms}</p>
              )}
            </div>

            {submitError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT (1/3, Sticky on Desktop): Kartu Jumlah Total */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-20 bg-[#2A3235] border border-[#38434A] rounded-2xl p-6">
          <div className="flex items-baseline justify-between gap-3 pb-4 border-b border-[#38434A]">
            <span className="font-display font-bold text-base text-white">Jumlah total</span>
            <span className="font-display font-extrabold text-2xl text-[#00B2FF] tabular-nums">
              {totalAmount > 0 ? formatRupiah(totalAmount) : 'Rp 0'}
            </span>
          </div>

          <div className="py-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[#9AA7AD]">Penerima</span>
              <span className="text-white font-medium text-right break-all">
                {receiverPreview}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-[#9AA7AD]">Menerima</span>
              <span className="text-white font-semibold text-right">
                {selectedProduct ? selectedProduct.name : '-'}
              </span>
            </div>
            {selectedProduct?.validity && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AA7AD]">Validitas</span>
                <span className="text-white">{selectedProduct.validity}</span>
              </div>
            )}
            {(inquiryResult?.adminFee || selectedProduct?.adminFee || 0) > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AA7AD]">Biaya Admin</span>
                <span className="text-white tabular-nums">
                  {formatRupiah(inquiryResult?.adminFee || selectedProduct?.adminFee || 0)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#9AA7AD]">Estimasi Terima</span>
              <span className="text-white">
                {selectedProduct ? selectedProduct.name : '-'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!selectedProduct}
              onClick={() => {
                if (!selectedProduct) return;
                const targetVal =
                  Object.values(targetValues).find((v) => String(v).trim() !== '') || '-';
                addItem({
                  productName: `${service?.name ? `${service.name} - ` : ''}${selectedProduct.name}`,
                  targetNumber: String(targetVal),
                  amount: selectedProduct.sellingPrice + (selectedProduct.adminFee || 0),
                });
              }}
              className="h-12 px-4 rounded-xl border border-[#38434A] hover:border-amber-400 bg-[#1B2023] text-amber-400 disabled:opacity-40 font-display font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Tambahkan ke Keranjang</span>
            </button>

            <button
              type="button"
              disabled={submitting || !isReadyToOrder}
              onClick={handleSubmitOrder}
              className="h-12 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-[#38434A] disabled:text-[#9AA7AD] text-slate-950 font-display font-extrabold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageCircle className="w-4 h-4" />
              )}
              <span>{submitting ? 'Memproses...' : 'Beli Sekarang'}</span>
            </button>
          </div>

          <p className="mt-3 text-xs text-[#9AA7AD] text-center leading-relaxed">
            Terhubung langsung ke WhatsApp Admin{' '}
            <span className="font-mono font-semibold text-white">
              {formatWhatsappDisplay(adminWhatsapp)}
            </span>{' '}
            setelah tombol ditekan.
          </p>
        </aside>
      </div>

      {/* Bottom Informational Description & Guide Section */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-6 mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#232A2D] border border-[#38434A] rounded-2xl p-6 space-y-5">
          <h3 className="font-display font-bold text-lg text-white">
            {service.isPulsaOperator
              ? `Cara isi ulang ${service.name}?`
              : `Panduan & Deskripsi ${service.name}`}
          </h3>

          {service.isPulsaOperator ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#38434A] border-t border-b border-[#38434A] text-xs text-[#9AA7AD] leading-relaxed">
              <div className="py-4 sm:pr-4">
                <div className="font-display font-bold text-white mb-1">1. Masukkan Nomor</div>
                Ketik nomor HP tujuan berawalan 08xx atau +628xx. Operator otomatis disesuaikan.
              </div>
              <div className="py-4 sm:px-4">
                <div className="font-display font-bold text-white mb-1">2. Pilih Nominal</div>
                Pilih tab Isi Ulang Pulsa atau Paket Data, lalu tentukan nominal sesuai kebutuhan.
              </div>
              <div className="py-4 sm:pl-4">
                <div className="font-display font-bold text-white mb-1">3. Kirim ke WhatsApp</div>
                Klik Pesan via WhatsApp untuk mendapatkan nomor rekening atau QRIS pembayaran admin.
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-[#CBD5DC] leading-relaxed">{service.description}</p>
              {service.howToFindId && (
                <div className="border-t border-[#38434A] pt-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-white mb-1.5">
                    <HelpCircle className="w-4 h-4 text-[#00B2FF]" />
                    <span>Cara Menemukan ID Tujuan</span>
                  </div>
                  <p className="text-xs text-[#9AA7AD] leading-relaxed">{service.howToFindId}</p>
                </div>
              )}
              {service.faq && service.faq.length > 0 && (
                <div className="divide-y divide-[#38434A] border-t border-[#38434A]">
                  {service.faq.map((f) => (
                    <div key={f.q} className="py-3.5">
                      <div className="text-xs font-bold text-white">{f.q}</div>
                      <div className="text-xs text-[#9AA7AD] mt-1 leading-relaxed">{f.a}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="pt-2 flex items-center gap-2 text-xs text-[#9AA7AD]">
            <ShieldCheck className="w-4 h-4 text-[#00B2FF] shrink-0" />
            <span>Data Anda aman dan hanya digunakan untuk memproses pesanan ini.</span>
          </div>
        </div>
      </section>

      {/* Mobile Sticky Bottom Total Bar (<= 15% height) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#22282B]/95 backdrop-blur-md border-t border-[#38434A] px-4 py-3 no-print">
        {mobileSheetOpen && (
          <div className="mb-3 pb-3 border-b border-[#38434A] space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#9AA7AD]">Penerima</span>
              <span className="text-white font-medium">{receiverPreview}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9AA7AD]">Produk</span>
              <span className="text-white font-medium">{selectedProduct?.name || '-'}</span>
            </div>
            {selectedProduct?.validity && (
              <div className="flex justify-between">
                <span className="text-[#9AA7AD]">Masa Aktif</span>
                <span className="text-white">{selectedProduct.validity}</span>
              </div>
            )}
          </div>
        )}
        <div className="flex items-stretch gap-2">
          <a
            href={`https://wa.me/${normalizeWhatsappId(adminWhatsapp)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat Admin"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#38434A] bg-[#1B2023] text-slate-200 hover:border-amber-400 hover:text-amber-400"
          >
            <MessageCircle className="h-5 w-5" />
          </a>

          <button
            type="button"
            disabled={!selectedProduct}
            aria-label="Tambahkan ke Keranjang"
            onClick={() => {
              if (!selectedProduct) return;
              const targetVal =
                Object.values(targetValues).find((v) => String(v).trim() !== '') || '-';
              addItem({
                productName: `${service?.name ? `${service.name} - ` : ''}${selectedProduct.name}`,
                targetNumber: String(targetVal),
                amount: selectedProduct.sellingPrice + (selectedProduct.adminFee || 0),
              });
            }}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#38434A] bg-[#1B2023] text-amber-400 hover:border-amber-400 disabled:opacity-40 cursor-pointer"
          >
            <ShoppingCart className="h-5 w-5" />
          </button>

          <button
            type="button"
            disabled={submitting || !isReadyToOrder}
            onClick={handleSubmitOrder}
            className="flex-1 h-12 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-[#38434A] disabled:text-[#9AA7AD] text-slate-950 font-display font-extrabold text-xs flex flex-col items-center justify-center leading-tight cursor-pointer"
          >
            <span>{submitting ? 'Memproses...' : 'Beli Sekarang'}</span>
            <span className="text-[11px] font-bold tabular-nums">
              {totalAmount > 0 ? formatRupiah(totalAmount) : 'Rp 0'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
