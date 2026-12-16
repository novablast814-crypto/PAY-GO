import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Search, ShoppingCart } from 'lucide-react';
import type { CategoryItem, ServiceItem } from '../types/ppob.ts';
import { formatRupiah } from '../types/ppob.ts';
import { useRouter } from '../lib/router.tsx';
import { useCart } from '../lib/cart.tsx';
import {
  CategoryIconCircle,
  ServiceIconTile,
} from '../components/BrandIcons.tsx';

export function CategoryAndSearchPage({
  mode,
  slug,
  searchQuery,
  categories,
  services,
}: {
  mode: 'category' | 'search';
  slug?: string;
  searchQuery?: string;
  categories: CategoryItem[];
  services: ServiceItem[];
}) {
  const { navigate } = useRouter();
  const { addItem } = useCart();
  const [sortBy, setSortBy] = useState<'popular' | 'az' | 'newest'>('popular');

  const activeCategory = categories.find((c) => c.slug === slug);

  const sidebarCategories = useMemo(() => {
    return categories
      .filter((c) => c.status === 'ACTIVE')
      .map((cat) => {
        const childIds = categories.filter((ch) => ch.parentId === cat.id).map((ch) => ch.id);
        const setIds = new Set([cat.id, ...childIds]);
        const count = services.filter((s) => s.status === 'ACTIVE' && setIds.has(s.categoryId)).length;
        return { ...cat, count };
      })
      .filter((c) => c.count > 0);
  }, [categories, services]);

  const filteredServices = useMemo(() => {
    let list = services.filter((s) => s.status === 'ACTIVE');

    if (mode === 'category' && activeCategory) {
      const childIds = categories
        .filter((c) => c.parentId === activeCategory.id)
        .map((c) => c.id);
      const validIds = new Set([activeCategory.id, ...childIds]);
      list = list.filter((s) => validIds.has(s.categoryId));
    }

    if (mode === 'search' && searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.slug.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'popular') {
      list = [...list].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    } else if (sortBy === 'az') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list = [...list].reverse();
    }
    return list;
  }, [mode, activeCategory, searchQuery, categories, services, sortBy]);

  const gridItems = filteredServices;

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 pt-6 pb-12">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#9AA7AD] mb-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="hover:text-white cursor-pointer"
        >
          Beranda
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-white font-medium">
          {mode === 'search'
            ? `Pencarian: "${searchQuery}"`
            : activeCategory?.name || 'Semua Kategori'}
        </span>
      </div>

      {/* Mobile horizontal category chips */}
      <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4">
        {sidebarCategories.map((cat) => {
          const active = cat.slug === slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/kategori/${cat.slug}`)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00B2FF]/15 border-[#00B2FF] text-[#00B2FF]'
                  : 'bg-[#232A2D] border-[#38434A] text-white'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[#9AA7AD] tabular-nums">{cat.count}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar Kategori */}
        <aside className="hidden lg:block lg:col-span-3 bg-[#232A2D] border border-[#38434A] rounded-2xl p-4">
          <h2 className="font-display font-bold text-sm uppercase tracking-wide text-white px-2 mb-3">
            Kategori
          </h2>
          <div className="space-y-1">
            {sidebarCategories.map((cat) => {
              const active = cat.slug === slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/kategori/${cat.slug}`)}
                  className={`w-full px-2.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00B2FF]/15 text-[#00B2FF] font-semibold'
                      : 'text-[#CBD5DC] hover:bg-[#1E2427] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIconCircle iconKey={cat.iconKey} color={cat.iconColor} />
                    <span className="truncate">{cat.name}</span>
                  </div>
                  <span className="text-xs text-[#9AA7AD] tabular-nums shrink-0">
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Content */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="font-display font-extrabold text-xl md:text-2xl text-white">
              {mode === 'search'
                ? `Hasil Pencarian "${searchQuery}"`
                : activeCategory?.name || 'Katalog Layanan'}
            </h1>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#232A2D] border border-[#38434A] self-start">
              {(
                [
                  { id: 'popular', label: 'Populer' },
                  { id: 'newest', label: 'Terbaru' },
                  { id: 'az', label: 'A–Z' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    sortBy === opt.id
                      ? 'bg-[#00B2FF] text-[#161A1C]'
                      : 'text-[#9AA7AD] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredServices.length === 0 ? (
            <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-10 text-center">
              <Search className="w-8 h-8 text-[#9AA7AD] mx-auto mb-3" />
              <div className="font-display font-bold text-base text-white">
                Layanan tidak ditemukan
              </div>
              <p className="text-sm text-[#9AA7AD] mt-1">
                Coba kata kunci lain seperti Mobile Legends, XL, DANA, atau PLN.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs uppercase cursor-pointer"
              >
                Kembali ke Beranda
              </button>
            </div>
          ) : (
            <>
              {/* Vertical 5-col Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {gridItems.map((srv) => (
                  <div
                    key={srv.id}
                    onClick={() => navigate(`/order/${srv.slug}`)}
                    className="group flex flex-col justify-between text-left bg-[#232A2D] hover:bg-[#2A3235] border border-[#38434A] hover:border-[#00B2FF] rounded-2xl p-3.5 transition-all cursor-pointer"
                  >
                    <div>
                      <div className="flex justify-center py-2">
                        <ServiceIconTile
                          iconKey={srv.iconKey}
                          imageUrl={srv.imageUrl}
                          accentColor={srv.accentColor}
                          name={srv.name}
                          size="lg"
                        />
                      </div>
                      <div className="mt-2.5 font-display font-bold text-sm text-white group-hover:text-[#00B2FF] transition-colors line-clamp-2 text-center">
                        {srv.name}
                      </div>
                      <div className="mt-1 text-xs text-[#9AA7AD] text-center tabular-nums">
                        {srv.startingPrice && srv.startingPrice > 0
                          ? `Mulai ${formatRupiah(srv.startingPrice)}`
                          : 'Tagihan'}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3.5">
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
                        className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#38434A] hover:border-[#4F5D66] bg-[#161A1C]/70 hover:bg-[#161A1C] text-[11px] font-semibold text-white transition-colors cursor-pointer"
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
                        className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#F47B53] hover:bg-[#ff8d68] text-[11px] font-bold text-[#161A1C] transition-colors cursor-pointer"
                      >
                        <span>Detail</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
