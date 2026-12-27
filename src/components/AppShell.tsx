import React, { useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
  User,
  UtensilsCrossed,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useApp, type PageRoute } from '../context/AppContext.tsx';

interface NavItem {
  route: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: 'cart' | 'orders';
}

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Workspace',
    items: [
      { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { route: 'genie', label: 'Genie AI', icon: Sparkles },
      { route: 'discover', label: 'Discover Restaurants', icon: Compass },
      { route: 'menus', label: 'Explore Menus', icon: UtensilsCrossed },
    ],
  },
  {
    heading: 'Orders',
    items: [
      { route: 'cart', label: 'My Cart', icon: ShoppingBag, badgeKey: 'cart' },
      { route: 'orders', label: 'My Orders', icon: Package },
      { route: 'tracking', label: 'Order Tracking', icon: Activity },
      { route: 'favorites', label: 'Favorites', icon: Heart },
    ],
  },
  {
    heading: 'Account & Protocol',
    items: [
      { route: 'preferences', label: 'My Preferences', icon: ShieldCheck },
      { route: 'mcp', label: 'MCP Developer Center', icon: Terminal },
      { route: 'settings', label: 'Settings', icon: Settings },
      { route: 'profile', label: 'User Profile', icon: User },
    ],
  },
];

const ROUTE_TITLES: Record<PageRoute, string> = {
  landing: 'Twiggy Genie',
  register: 'Create Account',
  login: 'Sign In',
  dashboard: 'Dashboard',
  genie: 'Genie AI Assistant',
  discover: 'Discover Restaurants',
  restaurant: 'Restaurant Details',
  menus: 'Explore Menus',
  cart: 'Shopping Cart',
  preview: 'Order Preview',
  confirmation: 'Order Confirmation',
  orders: 'Order History',
  tracking: 'Live Order Tracking',
  favorites: 'Favorites',
  profile: 'User Profile',
  preferences: 'Dietary Preferences',
  settings: 'Settings',
  mcp: 'MCP Developer Center',
};

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="w-8 h-8 rounded-lg bg-[#6366F1] flex items-center justify-center text-white shrink-0">
        <Sparkles className="w-4 h-4" />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="text-[15px] font-extrabold tracking-tight text-[#111827] truncate">
            Twiggy Genie
          </div>
          <div className="text-[11px] text-slate-500 truncate">Food Commerce AI</div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { route, navigate, user, profile, cart, orders, logout } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const cartCount = cart?.totals.item_count ?? 0;
  const activeOrders = orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length;

  const isActive = (itemRoute: PageRoute) => {
    if (route === itemRoute) return true;
    if (itemRoute === 'discover' && route === 'restaurant') return true;
    if (itemRoute === 'cart' && route === 'preview') return true;
    if (itemRoute === 'orders' && route === 'confirmation') return true;
    return false;
  };

  const renderNav = (compact: boolean, onSelect?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading}>
          {!compact && (
            <div className="px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.heading}
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.route);
              const badge = item.badgeKey === 'cart' ? cartCount : item.badgeKey === 'orders' ? activeOrders : 0;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => {
                    navigate(item.route);
                    onSelect?.();
                  }}
                  title={compact ? item.label : undefined}
                  className={`w-full flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-2.5'} py-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F3F0FF] text-[#4F46E5]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6366F1]' : 'text-slate-400'}`} />
                    {!compact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!compact && badge > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#6366F1] text-white shrink-0">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200 sticky top-0 h-screen transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        <div className={`h-16 border-b border-slate-200 flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <button type="button" onClick={() => navigate('dashboard')} className="cursor-pointer min-w-0">
            <BrandMark compact={collapsed} />
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="px-2 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNav(collapsed)}

        <div className="p-3 border-t border-slate-200">
          {!collapsed && user && (
            <div className="flex items-center gap-2.5 px-2 py-2 mb-1">
              <div className="w-8 h-8 rounded-full bg-[#F3F0FF] text-[#6366F1] font-bold text-xs flex items-center justify-center shrink-0">
                {(profile?.name || user.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#111827] truncate">{profile?.name || user.name}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {profile?.city} · {profile?.diet}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            title={collapsed ? 'Sign out' : undefined}
            className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'} py-2 rounded-lg text-[13px] font-medium text-slate-600 hover:bg-red-50 hover:text-[#DC2626] transition-colors cursor-pointer`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[272px] max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 border-b border-slate-200 px-4 flex items-center justify-between">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
            <div className="p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-[#DC2626]"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Twiggy Genie</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-bold text-[#111827] truncate">{ROUTE_TITLES[route]}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {profile && (
              <span className="hidden md:inline-block text-xs text-slate-500 whitespace-nowrap shrink-0">
                {profile.city} · {profile.diet}
                {profile.allergens.length > 0 ? ` · no ${profile.allergens.join(', ')}` : ''}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate('cart')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-slate-500" />
              <span className="font-mono tabular-nums">{cartCount}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('genie')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ask Genie</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastStack />
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[360px] max-w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 flex items-start gap-3"
        >
          {t.kind === 'success' && <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />}
          {t.kind === 'error' && <AlertCircle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" />}
          {t.kind === 'info' && <Info className="w-4 h-4 text-[#6366F1] mt-0.5 shrink-0" />}
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-[#111827]">{t.title}</div>
            {t.detail && <div className="text-xs text-slate-600 mt-0.5 break-words">{t.detail}</div>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
