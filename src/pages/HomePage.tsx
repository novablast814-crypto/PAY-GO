import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  ShoppingCart,
  Smartphone,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type {
  ArticleItem,
  BannerItem,
  CategoryItem,
  ServiceItem,
} from '../types/ppob.ts';
import { formatRupiah } from '../types/ppob.ts';
import { useRouter } from '../lib/router.tsx';
import { useCart } from '../lib/cart.tsx';
import { ServiceIconTile } from '../components/BrandIcons.tsx';

interface HomePageProps {
  banners: BannerItem[];
  categories: CategoryItem[];
  services: ServiceItem[];
  articles: ArticleItem[];
}

const HOME_FAQS = [
  {
    q: 'Apakah saya perlu mendaftar akun atau login untuk membeli?',
    a: 'Tidak perlu. Sistem kami menggunakan konsep Pay-Go tanpa akun dan tanpa deposit. Pilih produk, isi data tujuan, lalu klik Pesan via WhatsApp.',
  },
  {
    q: 'Bagaimana proses pembayarannya?',
    a: 'Setelah Anda klik Pesan via WhatsApp, rincian pesanan terkirim otomatis ke admin. Admin akan mengirimkan rekening bank atau QRIS tujuan transfer melalui chat WhatsApp.',
  },
  {
    q: 'Bagaimana cara memantau status pesanan saya?',
    a: 'Setelah membuat pesanan, Anda menerima Kode Order dan link status unik. Anda juga dapat memeriksa status kapan saja melalui tombol Cek Pesanan di bagian atas.',
  },
  {
    q: 'Apakah transaksi gagal setelah transfer bisa di-refund?',
    a: 'Bisa. Jika transaksi mengalami gangguan dari server setelah pembayaran diverifikasi, status berubah menjadi Perlu Refund dan admin akan mengembalikan dana Anda secara manual.',
  },
];

export function HomePage({
  banners,
  categories,
  services,
  articles,
}: HomePageProps) {
  const { navigate } = useRouter();
  const { addItem } = useCart();
  const [slideIdx, setSlideIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedArticle, setSelectedArticle] = useState<ArticleItem | null>(null);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const panelGroups: { title: string; slug: string }[] = [
    { title: 'TOP-UP GAME POPULER', slug: 'top-up-game' },
    { title: 'E-WALLET POPULER', slug: 'e-wallet' },
    { title: 'TAGIHAN & TOKEN PLN', slug: 'tagihan' },
    { title: 'APLIKASI & STREAMING POPULER', slug: 'aplikasi-streaming' },
  ];

  const prevIdx = banners.length > 0 ? (slideIdx - 1 + banners.length) % banners.length : 0;
  const nextIdx = banners.length > 0 ? (slideIdx + 1) % banners.length : 0;
  const isPlnLogoBanner = (b: BannerItem) => b.imageUrl.includes('image_7f307b04.png');
  const isEwalletLogoBanner = (b: BannerItem) => b.imageUrl.includes('image_a15a3241.png');
  const isLightLogoBanner = (b: BannerItem) => isPlnLogoBanner(b) || isEwalletLogoBanner(b);
  const isDarkLogoBanner = (b: BannerItem) =>
    b.imageUrl.includes('image_17db5fda.png') || b.imageUrl.includes('image_c74b55d0.png');
  const isLogoBanner = (b: BannerItem) => isLightLogoBanner(b) || isDarkLogoBanner(b);
  const getLogoSurfaceBg = (b: BannerItem) => {
    if (isEwalletLogoBanner(b)) return 'bg-[#F6F7F9]';
    if (isDarkLogoBanner(b)) return 'bg-black';
    return 'bg-white';
  };
  const activeBanner = banners[slideIdx];
  const activeIsLightLogo = activeBanner ? isLightLogoBanner(activeBanner) : false;
  const activeIsDarkLogo = activeBanner ? isDarkLogoBanner(activeBanner) : false;

  return (
    <div className="pb-8">
      {/* a) Hero Carousel with Peek Effect */}
      {banners.length > 0 && (
        <section className="max-w-[1340px] mx-auto px-4 md:px-6 pt-5 md:pt-7">
          <div className="relative flex items-center gap-3 md:gap-4 overflow-hidden">
            {/* Left peek */}
            {banners.length > 1 && (
              <button
                type="button"
                onClick={() => setSlideIdx(prevIdx)}
                aria-label="Banner sebelumnya"
                className={`hidden lg:flex w-24 xl:w-32 h-[300px] rounded-2xl overflow-hidden opacity-45 hover:opacity-70 transition-opacity shrink-0 border border-[#38434A] items-center justify-center cursor-pointer ${
                  isLogoBanner(banners[prevIdx]) ? getLogoSurfaceBg(banners[prevIdx]) : 'bg-[#1D2428]'
                }`}
              >
                {isLogoBanner(banners[prevIdx]) ? (
                  <img
                    src={banners[prevIdx].imageUrl}
                    alt={banners[prevIdx].title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain ${
                      isEwalletLogoBanner(banners[prevIdx]) ? 'scale-125' : 'px-2'
                    }`}
                  />
                ) : (
                  <img
                    src={banners[prevIdx].imageUrl}
                    alt={banners[prevIdx].title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[center_22%]"
                  />
                )}
              </button>
            )}

            {/* Active Center Banner */}
            <div
              className={`relative flex-1 h-[220px] sm:h-[280px] md:h-[320px] rounded-2xl overflow-hidden border border-[#38434A] ${
                activeBanner && isLogoBanner(activeBanner)
                  ? getLogoSurfaceBg(activeBanner)
                  : 'bg-[#22282B]'
              }`}
            >
              {activeIsLightLogo ? (
                <div className={`w-full h-full flex items-center ${getLogoSurfaceBg(activeBanner)}`}>
                  {/* Mobile watermark logo behind light scrim */}
                  <div className="sm:hidden absolute inset-0 flex items-center justify-end opacity-20 pointer-events-none">
                    <img
                      src={activeBanner.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className={`h-full w-auto object-contain ${
                        isEwalletLogoBanner(activeBanner) ? 'scale-125' : 'p-4'
                      }`}
                    />
                  </div>

                  {/* Left text block (dark ink on seamless light card) */}
                  <div className="relative z-10 w-full sm:w-[46%] md:w-[44%] p-6 sm:pl-14 md:pl-16 sm:pr-2 md:py-10">
                    <h1 className="font-display font-extrabold text-xl sm:text-2xl md:text-[28px] text-[#0F172A] leading-tight text-balance">
                      {activeBanner.title}
                    </h1>
                    {activeBanner.subtitle && (
                      <p className="mt-2.5 text-sm md:text-[15px] text-[#475569] line-clamp-2">
                        {activeBanner.subtitle}
                      </p>
                    )}
                    <div className="mt-5 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(activeBanner.linkSlug || '/order/xl-indonesia')}
                        className="px-5 py-2.5 rounded-lg bg-[#00B2FF] hover:bg-[#009CE0] text-[#0F172A] font-display font-bold text-xs md:text-sm uppercase tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Order Sekarang
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/cek-pesanan')}
                        className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] hover:border-[#0F172A] text-[#0F172A] font-semibold text-xs md:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Cek Pesanan
                      </button>
                    </div>
                  </div>

                  {/* Right full unshadowed logo filling entire right half */}
                  <div className="hidden sm:flex flex-1 h-full items-center justify-center overflow-hidden pr-12 md:pr-14">
                    <img
                      src={activeBanner.imageUrl}
                      alt={activeBanner.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-contain ${
                        isEwalletLogoBanner(activeBanner)
                          ? 'scale-[1.48]'
                          : 'py-5 md:py-6 px-2 md:px-4'
                      }`}
                    />
                  </div>
                </div>
              ) : (
                <>
                  {activeIsDarkLogo ? (
                    <div className="w-full h-full flex justify-end bg-black">
                      <div className="w-full sm:w-[58%] md:w-[56%] h-full flex items-center justify-center sm:pr-12 md:pr-14">
                        <img
                          src={activeBanner.imageUrl}
                          alt={activeBanner.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain scale-110 sm:scale-125"
                        />
                      </div>
                    </div>
                  ) : (
                    <img
                      src={activeBanner.imageUrl}
                      alt={activeBanner.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[center_22%]"
                    />
                  )}

                  <div
                    className={`absolute inset-0 flex items-center ${
                      activeIsDarkLogo
                        ? 'bg-gradient-to-r from-black/95 from-42% via-black/80 via-65% to-transparent sm:from-black sm:from-38% sm:via-black/80 sm:via-44% sm:to-transparent sm:to-54%'
                        : 'bg-gradient-to-r from-[#161A1C]/90 via-[#161A1C]/55 to-transparent'
                    }`}
                  >
                    <div className="p-6 sm:pl-14 md:pl-16 md:pr-8 md:py-10 max-w-xl">
                      <h1 className="font-display font-extrabold text-xl sm:text-2xl md:text-3xl text-white leading-tight text-balance">
                        {activeBanner.title}
                      </h1>
                      {activeBanner.subtitle && (
                        <p className="mt-2.5 text-sm md:text-base text-[#CBD5DC] line-clamp-2">
                          {activeBanner.subtitle}
                        </p>
                      )}
                      <div className="mt-5 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(activeBanner.linkSlug || '/order/xl-indonesia')}
                          className="px-5 py-2.5 rounded-lg bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-xs md:text-sm uppercase tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Order Sekarang
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/cek-pesanan')}
                          className="px-4 py-2.5 rounded-lg border border-white/25 hover:border-white text-white font-semibold text-xs md:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Cek Pesanan
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {banners.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSlideIdx(prevIdx)}
                    aria-label="Geser ke kiri"
                    className={`hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-lg items-center justify-center cursor-pointer ${
                      activeIsLightLogo
                        ? 'bg-[#0F172A]/80 hover:bg-[#0F172A] text-white'
                        : 'bg-[#161A1C]/75 hover:bg-[#161A1C] text-white border border-white/15'
                    }`}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx(nextIdx)}
                    aria-label="Geser ke kanan"
                    className={`hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-lg items-center justify-center cursor-pointer ${
                      activeIsLightLogo
                        ? 'bg-[#0F172A]/80 hover:bg-[#0F172A] text-white'
                        : 'bg-[#161A1C]/75 hover:bg-[#161A1C] text-white border border-white/15'
                    }`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Right peek */}
            {banners.length > 1 && (
              <button
                type="button"
                onClick={() => setSlideIdx(nextIdx)}
                aria-label="Banner berikutnya"
                className={`hidden lg:flex w-24 xl:w-32 h-[300px] rounded-2xl overflow-hidden opacity-45 hover:opacity-70 transition-opacity shrink-0 border border-[#38434A] items-center justify-center cursor-pointer ${
                  isLogoBanner(banners[nextIdx]) ? getLogoSurfaceBg(banners[nextIdx]) : 'bg-[#1D2428]'
                }`}
              >
                {isLogoBanner(banners[nextIdx]) ? (
                  <img
                    src={banners[nextIdx].imageUrl}
                    alt={banners[nextIdx].title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain ${
                      isEwalletLogoBanner(banners[nextIdx]) ? 'scale-125' : 'px-2'
                    }`}
                  />
                ) : (
                  <img
                    src={banners[nextIdx].imageUrl}
                    alt={banners[nextIdx].title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[center_22%]"
                  />
                )}
              </button>
            )}
          </div>

          {/* Segment indicators */}
          {banners.length > 1 && (
            <div className="flex items-center justify-center gap-2 mt-3">
              {banners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Banner ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                    idx === slideIdx ? 'w-10 bg-[#00B2FF]' : 'w-6 bg-[#38434A] hover:bg-[#52626B]'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* b) Panel-Panel Katalog Layanan (2x2 grid, tanpa duplikasi) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-6 mt-10 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {panelGroups.map((panel) => {
          const items = services
            .filter((s) => s.popularPanelGroup === panel.title && s.status === 'ACTIVE')
            .slice(0, 9);
          if (items.length === 0) return null;

          return (
            <div
              key={panel.title}
              className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-5"
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="font-display font-extrabold text-sm md:text-base uppercase tracking-wide text-white">
                  {panel.title}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate(`/kategori/${panel.slug}`)}
                  className="text-xs font-semibold text-[#9AA7AD] hover:text-[#00B2FF] transition-colors flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Lihat lebih banyak</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
                {items.map((srv) => (
                  <div
                    key={srv.id}
                    onClick={() => navigate(`/order/${srv.slug}`)}
                    className="group flex flex-col justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-[#1E2427]/70 hover:bg-[#2A3235] border border-[#38434A]/60 hover:border-[#38434A] transition-colors text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <ServiceIconTile
                        iconKey={srv.iconKey}
                        imageUrl={srv.imageUrl}
                        accentColor={srv.accentColor}
                        name={srv.name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-white group-hover:text-[#00B2FF] transition-colors truncate">
                          {srv.name}
                        </div>
                        <div className="text-[11px] sm:text-xs font-semibold text-[#00B2FF] mt-0.5 tabular-nums truncate">
                          {srv.startingPrice && srv.startingPrice > 0
                            ? `Mulai ${formatRupiah(srv.startingPrice)}`
                            : 'Cek Tagihan'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addItem({
                            productName: srv.name,
                            targetNumber: '',
                            amount: srv.startingPrice || 0,
                          });
                        }}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-[#38434A] hover:border-[#4F5D66] bg-[#161A1C]/70 hover:bg-[#161A1C] text-[11px] sm:text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Keranjang</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/order/${srv.slug}`);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#F47B53] hover:bg-[#ff8d68] text-[11px] sm:text-xs font-bold text-[#161A1C] transition-colors cursor-pointer"
                      >
                        <span>Detail</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      {/* Shortcut Pulsa & Operator Section */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-6 mt-8">
        <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-extrabold text-base uppercase tracking-wide text-white">
              PULSA &amp; PAKET DATA SELURUH OPERATOR
            </h3>
            <p className="text-sm text-[#9AA7AD] mt-1">
              Deteksi otomatis operator XL, Telkomsel, Indosat, Smartfren, Tri, Axis, dan by.U.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {services
              .filter((s) => s.isPulsaOperator && s.status === 'ACTIVE')
              .map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => navigate(`/order/${op.slug}`)}
                  className="px-3 py-2 rounded-lg bg-[#1E2427] hover:bg-[#2A3235] border border-[#38434A] hover:border-[#00B2FF] text-xs font-semibold text-white transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <ServiceIconTile
                    iconKey={op.iconKey}
                    accentColor={op.accentColor}
                    name={op.name}
                    size="sm"
                  />
                  <div className="text-left">
                    <div className="leading-tight">{op.name.replace(' Indonesia', '')}</div>
                    {op.startingPrice && op.startingPrice > 0 && (
                      <div className="text-[11px] text-[#00B2FF] tabular-nums">
                        Mulai {formatRupiah(op.startingPrice)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
          </div>
        </div>
      </section>

      {/* d) CARA ORDER (4 Langkah Ikonik) + FAQ Akordeon */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-6 mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7">
          <h2 className="font-display font-extrabold text-lg md:text-xl uppercase tracking-wide text-white mb-5 text-balance">
            CARA ORDER PAY-GO
          </h2>
          <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2">
            {[
              {
                step: '01',
                icon: Smartphone,
                title: 'Pilih Layanan & Nominal',
                desc: 'Tentukan game, e-wallet, pulsa, atau tagihan yang ingin Anda bayar.',
              },
              {
                step: '02',
                icon: ShieldCheck,
                title: 'Isi Data Tujuan',
                desc: 'Masukkan nomor HP, User ID, atau ID pelanggan sesuai layanan yang dipilih.',
              },
              {
                step: '03',
                icon: MessageCircle,
                title: 'Klik Pesan via WhatsApp',
                desc: 'Rincian pesanan otomatis tersusun untuk dikirim langsung ke WhatsApp Admin.',
              },
              {
                step: '04',
                icon: Zap,
                title: 'Bayar & Langsung Diproses',
                desc: 'Transfer sesuai instruksi admin, kirim bukti chat, dan pesanan diproses instan.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              const borderClasses = [
                idx < 3 ? 'border-b sm:border-b-0' : '',
                idx < 2 ? 'sm:border-b' : '',
                idx % 2 === 0 ? 'sm:border-r' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div
                  key={item.step}
                  className={`flex items-start gap-3 p-3 sm:p-3.5 border-[#38434A]/80 ${borderClasses}`}
                >
                  <span className="w-7 h-7 rounded-md bg-[#00B2FF]/15 text-[#00B2FF] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[#00B2FF] tabular-nums">
                        {item.step}
                      </span>
                      <h3 className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-[11px] text-[#9AA7AD] mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <h2 className="font-display font-extrabold text-lg md:text-xl uppercase tracking-wide text-white mb-5">
            PERTANYAAN UMUM
          </h2>
          <div className="space-y-2.5">
            {HOME_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-[#232A2D] border border-[#38434A] rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-semibold text-white hover:text-[#00B2FF] transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#9AA7AD] transition-transform ${
                        isOpen ? 'rotate-180 text-[#00B2FF]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs text-[#9AA7AD] leading-relaxed border-t border-[#38434A]/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* e) INFO & PANDUAN (Artikel) */}
      {articles.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 md:px-6 mt-12">
          <h2 className="font-display font-extrabold text-lg md:text-xl uppercase tracking-wide text-white mb-5">
            INFO &amp; PANDUAN
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {articles.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => setSelectedArticle(art)}
                className="text-left bg-[#232A2D] hover:bg-[#2A3235] border border-[#38434A] rounded-xl p-5 transition-colors cursor-pointer"
              >
                <div className="text-xs text-[#00B2FF] font-semibold mb-1.5">Panduan Transaksi</div>
                <h3 className="font-display font-bold text-base text-white">{art.title}</h3>
                <p className="text-xs text-[#9AA7AD] mt-2 line-clamp-2 leading-relaxed">
                  {art.excerpt}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#22282B] border border-[#38434A] rounded-2xl p-6 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-white">{selectedArticle.title}</h3>
            <p className="mt-3 text-sm text-[#CBD5DC] leading-relaxed whitespace-pre-line">
              {selectedArticle.body}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-sm cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
