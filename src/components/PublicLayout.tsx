import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Headphones,
  Menu,
  ReceiptText,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  formatWhatsappDisplay,
  normalizeWhatsappId,
  type AppSettingsPublic,
  type CategoryItem,
  type SearchLogItem,
  type ServiceItem,
} from '../types/ppob.ts';
import { useRouter } from '../lib/router.tsx';
import { useCart } from '../lib/cart.tsx';
import { PayGoLogo, ServiceIconTile } from './BrandIcons.tsx';

interface PublicLayoutProps {
  settings: AppSettingsPublic;
  categories: CategoryItem[];
  services: ServiceItem[];
  popularSearches: SearchLogItem[];
  recentSearches: SearchLogItem[];
  hideFloatingChat?: boolean;
  children: React.ReactNode;
}

export function PublicLayout({
  settings,
  categories,
  services,
  popularSearches,
  recentSearches,
  hideFloatingChat = false,
  children,
}: PublicLayoutProps) {
  const { navigate, pathname } = useRouter();
  const { items: cartItems, setIsOpen: setCartOpen } = useCart();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openMegaSlug, setOpenMegaSlug] = useState<string | null>(null);
  const [mobileAccordion, setMobileAccordion] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const menuCategories = categories.filter(
    (c) => c.showInMenu && c.parentId === null && c.status === 'ACTIVE'
  );

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMegaSlug(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setOpenMegaSlug(null);
    setSearchOpen(false);
    setMobileSearchOpen(false);
  }, [pathname]);

  const submitSearch = (termToSearch: string) => {
    const clean = termToSearch.trim();
    if (!clean) return;
    fetch('/api/public/search-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ term: clean }),
    }).catch(() => {});
    setSearchOpen(false);
    setMobileSearchOpen(false);
    navigate(`/cari?q=${encodeURIComponent(clean)}`);
  };

  const getCategoryServices = (catId: string) => {
    const childIds = categories
      .filter((c) => c.parentId === catId)
      .map((c) => c.id);
    const validIds = new Set([catId, ...childIds]);
    return services.filter((s) => validIds.has(s.categoryId) && s.status === 'ACTIVE');
  };

  const normalizedAdminWa = normalizeWhatsappId(settings.adminWhatsapp);
  const displayAdminWa = formatWhatsappDisplay(settings.adminWhatsapp);
  const adminWaHref = `https://wa.me/${normalizedAdminWa}?text=${encodeURIComponent(
    `Halo Admin ${settings.brandName}, saya butuh bantuan terkait pesanan.`
  )}`;
  const instagramUrl =
    settings.socialLinks.find((s) => s.label.toLowerCase().includes('instagram'))?.url ||
    'https://www.instagram.com/paygo_digital?hvrq=MW4yMGdxcTY2ejZseA==';

  return (
    <div className="min-h-screen flex flex-col bg-[#161A1C] text-white overflow-x-clip">
      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#22282B]/95 backdrop-blur-md border-b border-[#38434A] no-print">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3 xl:gap-6">
          {/* Left: Mobile/Tablet Hamburger + Brand Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-[#9AA7AD] hover:text-white rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label={settings.brandName}
              className="flex items-center text-left whitespace-nowrap shrink-0 cursor-pointer bg-transparent"
            >
              <PayGoLogo size="md" />
            </button>
          </div>

          {/* Center: Desktop Mega-Menu Navigation */}
          <nav
            ref={navRef}
            className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] xl:text-sm font-semibold text-white relative"
          >
            {menuCategories.map((cat) => {
              const catServices = getCategoryServices(cat.id);
              const isOpen = openMegaSlug === cat.slug;
              return (
                <div key={cat.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMegaSlug(isOpen ? null : cat.slug)}
                    className={`flex items-center gap-1 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isOpen ? 'text-[#00B2FF]' : 'text-white hover:text-[#00B2FF]'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isOpen ? 'rotate-180 text-[#00B2FF]' : 'text-[#9AA7AD]'
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 top-full mt-2 w-[380px] bg-[#2A3235] border border-[#38434A] rounded-xl shadow-2xl p-4 z-50">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#38434A]">
                        <span className="font-display font-bold text-xs tracking-wider uppercase text-[#9AA7AD]">
                          {cat.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(`/kategori/${cat.slug}`)}
                          className="text-xs font-semibold text-[#00B2FF] hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          Semua <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 max-h-72 overflow-y-auto">
                        {catServices.slice(0, 8).map((srv) => (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => navigate(`/order/${srv.slug}`)}
                            className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#1E2427] transition-colors text-left cursor-pointer"
                          >
                            <ServiceIconTile
                              iconKey={srv.iconKey}
                              imageUrl={srv.imageUrl}
                              accentColor={srv.accentColor}
                              name={srv.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-white truncate">
                                {srv.name}
                              </div>
                              <div className="text-xs text-[#9AA7AD] truncate">
                                {srv.type === 'PASCABAYAR' ? 'Cek & Bayar Tagihan' : 'Top Up Instan'}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right: Search Input + Cek Pesanan CTA */}
          <div className="flex items-center gap-2.5 md:gap-3 flex-1 lg:flex-initial justify-end">
            <div ref={searchBoxRef} className="hidden md:block relative w-52 lg:w-52 xl:w-64">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch(query);
                }}
                className="relative"
              >
                <input
                  type="text"
                  value={query}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari layanan, game, atau pulsa..."
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-[#1E2427] border border-[#38434A] text-sm text-white placeholder:text-[#7E8C94] focus:outline-none focus:border-[#00B2FF] transition-colors"
                />
                <button
                  type="submit"
                  aria-label="Cari layanan"
                  className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#9AA7AD] hover:text-white cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              </form>

              {searchOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-[#2A3235] border border-[#38434A] rounded-xl shadow-2xl p-4 z-50">
                  {popularSearches.length > 0 && (
                    <div className="mb-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#9AA7AD] mb-2">
                        Pencarian Populer
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {popularSearches.map((item) => (
                          <button
                            key={item.term}
                            type="button"
                            onClick={() => submitSearch(item.term)}
                            className="px-2.5 py-1 text-xs rounded-md bg-[#1E2427] hover:bg-[#38434A] text-white transition-colors cursor-pointer"
                          >
                            {item.term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {recentSearches.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#9AA7AD] mb-1.5">
                        Pencarian Terbaru
                      </div>
                      <div className="space-y-1">
                        {recentSearches.map((item) => (
                          <button
                            key={item.term}
                            type="button"
                            onClick={() => submitSearch(item.term)}
                            className="w-full text-left px-2 py-1.5 text-xs text-[#9AA7AD] hover:text-white hover:bg-[#1E2427] rounded-md flex items-center justify-between cursor-pointer"
                          >
                            <span>{item.term}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile search toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Cari layanan"
              className="md:hidden p-2 text-[#9AA7AD] hover:text-white rounded-lg cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Keranjang Kuning button near Cek Pesanan (icon only, no yellow background) */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Keranjang"
              className="relative h-10 w-10 rounded-lg border border-[#38434A] hover:border-amber-400 text-amber-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              {cartItems.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950">
                  {cartItems.length}
                </span>
              )}
            </button>

            {/* Primary right-side outline button: Cek Pesanan */}
            <button
              type="button"
              onClick={() => navigate('/cek-pesanan')}
              className="h-10 px-3.5 md:px-4 rounded-lg border border-[#38434A] hover:border-[#00B2FF] text-sm font-semibold text-white hover:text-[#00B2FF] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ReceiptText className="w-4 h-4 text-[#00B2FF]" />
              <span>Cek Pesanan</span>
            </button>
          </div>
        </div>

        {/* Mobile inline search bar */}
        {mobileSearchOpen && (
          <div className="md:hidden px-4 pb-3 border-t border-[#38434A] pt-2.5 bg-[#22282B]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch(query);
              }}
              className="relative"
            >
              <input
                type="text"
                value={query}
                autoFocus
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari layanan, game, pulsa..."
                className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-[#1E2427] border border-[#38434A] text-sm text-white placeholder:text-[#7E8C94] focus:outline-none focus:border-[#00B2FF]"
              />
              <button
                type="submit"
                className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#00B2FF]"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile/Tablet Left Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#22282B] border-r border-[#38434A] h-full flex flex-col z-10 overflow-y-auto">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#38434A]">
              <PayGoLogo size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="p-2 text-[#9AA7AD] hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-1 flex-1">
              {menuCategories.map((cat) => {
                const catServices = getCategoryServices(cat.id);
                const expanded = mobileAccordion === cat.id;
                return (
                  <div key={cat.id} className="border-b border-[#38434A]/60 pb-1">
                    <button
                      type="button"
                      onClick={() => setMobileAccordion(expanded ? null : cat.id)}
                      className="w-full py-3 flex items-center justify-between text-sm font-bold uppercase tracking-wide text-white cursor-pointer"
                    >
                      <span>{cat.name}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#9AA7AD] transition-transform ${
                          expanded ? 'rotate-180 text-[#00B2FF]' : ''
                        }`}
                      />
                    </button>
                    {expanded && (
                      <div className="pb-2 pl-2 space-y-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/kategori/${cat.slug}`)}
                          className="block w-full text-left py-1.5 text-xs font-semibold text-[#00B2FF] cursor-pointer"
                        >
                          Lihat Semua {cat.name}
                        </button>
                        {catServices.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => navigate(`/order/${s.slug}`)}
                            className="block w-full text-left py-1.5 text-sm text-[#9AA7AD] hover:text-white cursor-pointer"
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => navigate('/order/xl-indonesia')}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-wide text-white hover:text-[#00B2FF] border-b border-[#38434A]/60 cursor-pointer"
              >
                Top Up Pulsa
              </button>
              <button
                type="button"
                onClick={() => navigate('/cek-pesanan')}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-wide text-[#00B2FF] cursor-pointer"
              >
                Cek Pesanan
              </button>
              <button
                type="button"
                onClick={() => navigate('/panduan')}
                className="w-full py-2.5 text-left text-sm text-[#9AA7AD] hover:text-white cursor-pointer"
              >
                Panduan &amp; FAQ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer (Tanpa tautan Login / Admin) */}
      <footer className="bg-[#1C2124] border-t border-[#38434A] mt-16 no-print">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-[#38434A]">
            <div className="col-span-2 md:col-span-1">
              <div className="mb-3 bg-transparent">
                <PayGoLogo size="md" />
              </div>
              <p className="text-sm text-[#9AA7AD] leading-relaxed">
                Layanan top up game, pulsa, paket data, e-wallet, dan tagihan PPOB dengan sistem
                bayar per transaksi langsung via WhatsApp Admin.
              </p>
            </div>

            <div>
              <h4 className="font-display font-bold text-sm uppercase tracking-wider text-white mb-3">
                Tentang
              </h4>
              <ul className="space-y-2 text-sm text-[#9AA7AD]">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/tentang')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Tentang Kami
                  </button>
                </li>
                <li>
                  <a
                    href={adminWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    WhatsApp ({displayAdminWa})
                  </a>
                </li>
                <li>
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    Instagram (@paygo_digital)
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9AA7AD]">
            <span>{settings.footerCopyright}</span>
            <div className="flex items-center gap-5">
              {settings.socialLinks.map((soc) => {
                const isIg = soc.label.toLowerCase().includes('instagram');
                return (
                  <a
                    key={soc.label}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#00B2FF] transition-colors"
                  >
                    {isIg && (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      >
                        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                      </svg>
                    )}
                    <span>{isIg ? 'Instagram (@paygo_digital)' : soc.label}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Right Cyan Chat Admin Button */}
      {!hideFloatingChat && (
        <a
          href={adminWaHref}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-4 right-4 z-40 h-11 px-4 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-sm shadow-lg shadow-[#00B2FF]/20 flex items-center gap-2 transition-transform hover:-translate-y-0.5 no-print"
        >
          <Headphones className="w-4 h-4" />
          <span>Chat Admin</span>
        </a>
      )}
    </div>
  );
}
