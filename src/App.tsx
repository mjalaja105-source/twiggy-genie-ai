import React from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppShell } from './components/AppShell.tsx';
import { LandingPage, LoginPage, RegisterPage } from './pages/LandingAuthPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { GenieChatPage } from './pages/GenieChatPage.tsx';
import {
  MenuExplorerPage,
  RestaurantDetailsPage,
  RestaurantDiscoveryPage,
} from './pages/DiscoveryPages.tsx';
import {
  LiveOrderTrackingPage,
  OrderConfirmationPage,
  OrderHistoryPage,
  OrderPreviewPage,
  ShoppingCartPage,
} from './pages/OrderFlowPages.tsx';
import {
  DietaryPreferencesPage,
  FavoritesPage,
  McpDeveloperCenterPage,
  SettingsPage,
  UserProfilePage,
} from './pages/AccountAndDevPages.tsx';

function Router() {
  const { route, user, authReady } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Loading Twiggy Genie…</div>
      </div>
    );
  }

  // Public pages
  if (route === 'landing') return <LandingPage />;
  if (route === 'login') return <LoginPage />;
  if (route === 'register') return <RegisterPage />;

  // Protected workspace pages — prompt sign-in cleanly if unauthenticated
  if (!user) {
    return <LoginPage />;
  }

  let page: React.ReactNode = <DashboardPage />;
  switch (route) {
    case 'dashboard':
      page = <DashboardPage />;
      break;
    case 'genie':
      page = <GenieChatPage />;
      break;
    case 'discover':
      page = <RestaurantDiscoveryPage />;
      break;
    case 'restaurant':
      page = <RestaurantDetailsPage />;
      break;
    case 'menus':
      page = <MenuExplorerPage />;
      break;
    case 'cart':
      page = <ShoppingCartPage />;
      break;
    case 'preview':
      page = <OrderPreviewPage />;
      break;
    case 'confirmation':
      page = <OrderConfirmationPage />;
      break;
    case 'orders':
      page = <OrderHistoryPage />;
      break;
    case 'tracking':
      page = <LiveOrderTrackingPage />;
      break;
    case 'favorites':
      page = <FavoritesPage />;
      break;
    case 'profile':
      page = <UserProfilePage />;
      break;
    case 'preferences':
      page = <DietaryPreferencesPage />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    case 'mcp':
      page = <McpDeveloperCenterPage />;
      break;
  }

  return <AppShell>{page}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Router />
      </AppProvider>
    </ErrorBoundary>
  );
}
