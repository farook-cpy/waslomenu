import React, { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { SuperAdminApp } from './components/admin/SuperAdminApp';
import { CustomerHubView } from './components/customer/CustomerHubView';
import { OwnerApp } from './components/owner/OwnerApp';
import { OwnerLoginView } from './components/owner/OwnerLoginView';
import { OwnerOnboardingView } from './components/owner/OwnerOnboardingView';
import { useWasloStore } from './store/useWasloStore';

type AppRoute =
  | { view: 'owner' }
  | { view: 'admin' }
  | { view: 'hub'; slug?: string; tableNumber: string };

function parseRoute(): AppRoute {
  const path = window.location.pathname;
  if (path === '/farook') return { view: 'admin' };
  if (path === '/hub' || path.startsWith('/menu/')) {
    const params = new URLSearchParams(window.location.search);
    const rawTable = params.get('table') || '04';
    const slug = path.startsWith('/menu/')
      ? path.replace('/menu/', '').split('/')[0]
      : undefined;
    return { view: 'hub', slug, tableNumber: rawTable.padStart(2, '0') };
  }
  return { view: 'owner' };
}

export const App: React.FC = () => {
  const restaurants = useWasloStore((s) => s.restaurants);
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const authenticatedOwnerRestaurantId = useWasloStore(
    (s) => s.authenticatedOwnerRestaurantId
  );
  const impersonatingFromAdmin = useWasloStore((s) => s.impersonatingFromAdmin);
  const selectRestaurantBySlug = useWasloStore((s) => s.selectRestaurantBySlug);
  const hydrateFromCloud = useWasloStore((s) => s.hydrateFromCloud);

  const theme = restaurant.hubConfig.theme;

  const [route, setRoute] = useState<AppRoute>(parseRoute);

  useEffect(() => {
    void hydrateFromCloud(route.view === 'hub' ? route.slug : undefined);
  }, [hydrateFromCloud, route.view, route.view === 'hub' ? route.slug : undefined]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (route.view === 'hub' && route.slug) {
      selectRestaurantBySlug(route.slug);
    }
  }, [route, restaurants, selectRestaurantBySlug]);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToOwner = () => {
    window.history.pushState({}, '', '/');
    setRoute({ view: 'owner' });
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/farook');
    setRoute({ view: 'admin' });
  };

  const isOwnerAuthenticated =
    Boolean(authenticatedOwnerRestaurantId) || impersonatingFromAdmin;

  return (
    <>
      <Toaster
        position="top-center"
        richColors
        toastOptions={{
          style: {
            fontFamily: 'Poppins, sans-serif',
            fontSize: '15px',
          },
        }}
      />

      {route.view === 'hub' && (
        <CustomerHubView
          tableNumber={route.tableNumber}
          showOwnerBackButton={false}
        />
      )}

      {route.view === 'admin' && (
        <SuperAdminApp
          onBackToOwnerPanel={navigateToOwner}
          onImpersonated={navigateToOwner}
        />
      )}

      {route.view === 'owner' &&
        (isOwnerAuthenticated ? (
          !impersonatingFromAdmin &&
          restaurant.hubConfig.onboardingCompleted === false ? (
            <OwnerOnboardingView />
          ) : (
            <OwnerApp onOpenSuperAdmin={navigateToAdmin} />
          )
        ) : (
          <OwnerLoginView />
        ))}
    </>
  );
};

export default App;
