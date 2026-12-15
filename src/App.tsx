import React, { Suspense, useCallback, useEffect, useState } from 'react';
import type {
  AppSettingsPublic,
  ArticleItem,
  BannerItem,
  CategoryItem,
  SearchLogItem,
  ServiceItem,
} from './types/ppob.ts';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { CartProvider } from './lib/cart.tsx';
import { YellowCartDrawer } from './components/YellowCartDrawer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { CategoryAndSearchPage } from './pages/CategoryAndSearchPage.tsx';
import { OrderPage } from './pages/OrderPage.tsx';
import { OrderTrackingPage } from './pages/OrderTrackingPage.tsx';
import { InfoLegalPage, NotFoundPage } from './pages/StaticPages.tsx';

// Code-split admin dashboard so it is never bundled or fetched on public pages
const LazyAdminPanel = React.lazy(() => import('./pages/admin/AdminPanel.tsx'));
const SECRET_ADMIN_PATH = '/x-7f3k9-panel';

interface BootstrapData {
  settings: AppSettingsPublic;
  categories: CategoryItem[];
  services: ServiceItem[];
  banners: BannerItem[];
  articles: ArticleItem[];
  popularSearches: SearchLogItem[];
  recentSearches: SearchLogItem[];
}

function AppRouter() {
  const { pathname, search } = useRouter();
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [lastCreatedWaUrl, setLastCreatedWaUrl] = useState<string>('');

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      if (res.ok) {
        const json = (await res.json()) as BootstrapData;
        setBootstrap(json);
      }
    } catch {
      // ignore transient boot error
    }
  }, []);

  useEffect(() => {
    if (!pathname.startsWith(SECRET_ADMIN_PATH)) {
      fetchBootstrap();
    }
  }, [pathname, fetchBootstrap]);

  // Secret Admin Zone
  if (pathname === SECRET_ADMIN_PATH || pathname.startsWith(`${SECRET_ADMIN_PATH}/`)) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#161A1C] flex items-center justify-center text-sm text-[#9AA7AD]">
            Memuat panel...
          </div>
        }
      >
        <LazyAdminPanel secretPath={SECRET_ADMIN_PATH} />
      </Suspense>
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen bg-[#161A1C] flex flex-col">
        <div className="h-16 bg-[#22282B] border-b border-[#38434A]" />
        <div className="max-w-[1280px] w-full mx-auto px-6 py-8 space-y-6">
          <div className="h-72 rounded-2xl bg-[#232A2D] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-[#232A2D] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const isOrderPage = pathname.startsWith('/order/');
  const renderPage = () => {
    // Common guessed admin paths return standard 404
    if (
      pathname === '/admin' ||
      pathname.startsWith('/admin/') ||
      pathname === '/login' ||
      pathname.startsWith('/login/') ||
      pathname === '/dashboard' ||
      pathname.startsWith('/dashboard/')
    ) {
      return <NotFoundPage />;
    }

    if (pathname === '/' || pathname === '') {
      return (
        <HomePage
          banners={bootstrap.banners}
          categories={bootstrap.categories}
          services={bootstrap.services}
          articles={bootstrap.articles}
        />
      );
    }

    if (pathname.startsWith('/kategori/')) {
      const slug = decodeURIComponent(pathname.replace('/kategori/', '').split('/')[0]);
      return (
        <CategoryAndSearchPage
          mode="category"
          slug={slug}
          categories={bootstrap.categories}
          services={bootstrap.services}
        />
      );
    }

    if (pathname === '/cari') {
      const params = new URLSearchParams(search);
      const q = params.get('q') || '';
      return (
        <CategoryAndSearchPage
          mode="search"
          searchQuery={q}
          categories={bootstrap.categories}
          services={bootstrap.services}
        />
      );
    }

    if (isOrderPage) {
      const slug = decodeURIComponent(pathname.replace('/order/', '').split('/')[0]);
      return (
        <OrderPage
          slug={slug}
          brandName={bootstrap.settings.brandName}
          adminWhatsapp={bootstrap.settings.adminWhatsapp}
          onOrderCreated={(payload) => {
            setLastCreatedWaUrl(payload.waUrl);
            fetchBootstrap();
          }}
        />
      );
    }

    if (pathname.startsWith('/pesanan/')) {
      const kode = decodeURIComponent(pathname.replace('/pesanan/', '').split('/')[0]);
      const params = new URLSearchParams(search);
      const t = params.get('t') || '';
      return (
        <OrderTrackingPage
          orderCodeParam={kode}
          tokenParam={t}
          initialWaUrl={lastCreatedWaUrl}
          adminWhatsapp={bootstrap.settings.adminWhatsapp}
        />
      );
    }

    if (pathname === '/cek-pesanan') {
      return <OrderTrackingPage adminWhatsapp={bootstrap.settings.adminWhatsapp} />;
    }

    if (pathname === '/panduan') {
      return <InfoLegalPage type="panduan" brandName={bootstrap.settings.brandName} />;
    }
    if (pathname === '/syarat-ketentuan') {
      return <InfoLegalPage type="terms" brandName={bootstrap.settings.brandName} />;
    }
    if (pathname === '/kebijakan-privasi') {
      return <InfoLegalPage type="privacy" brandName={bootstrap.settings.brandName} />;
    }
    if (pathname === '/tentang') {
      return <InfoLegalPage type="about" brandName={bootstrap.settings.brandName} />;
    }
    if (pathname === '/pengembalian-dana') {
      return <InfoLegalPage type="refund" brandName={bootstrap.settings.brandName} />;
    }

    return <NotFoundPage />;
  };

  return (
    <PublicLayout
      settings={bootstrap.settings}
      categories={bootstrap.categories}
      services={bootstrap.services}
      popularSearches={bootstrap.popularSearches}
      recentSearches={bootstrap.recentSearches}
      hideFloatingChat={isOrderPage}
    >
      {renderPage()}
      <YellowCartDrawer adminWhatsapp={bootstrap.settings.adminWhatsapp} />
    </PublicLayout>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <CartProvider>
        <AppRouter />
      </CartProvider>
    </RouterProvider>
  );
}
