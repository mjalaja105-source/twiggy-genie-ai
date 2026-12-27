import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type {
  AuthResponse,
  CartView,
  DietType,
  OrderPreviewResult,
  OrderRecord,
  Restaurant,
  UserProfile,
} from '../../shared/types.ts';
import { ApiError, apiFetch, setAuthToken } from '../lib/api.ts';
import {
  auth,
  signInWithGoogle,
  signOutFirebase,
  syncFavoriteToFirestore,
  syncOrderToFirestore,
  syncProfileToFirestore,
} from '../lib/firebase.ts';

export type PageRoute =
  | 'landing'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'genie'
  | 'discover'
  | 'restaurant'
  | 'menus'
  | 'cart'
  | 'preview'
  | 'confirmation'
  | 'orders'
  | 'tracking'
  | 'favorites'
  | 'profile'
  | 'preferences'
  | 'settings'
  | 'mcp';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface CatalogMeta {
  cities: string[];
  cuisines: string[];
  allergens: string[];
  diets: DietType[];
  counts: {
    restaurants: number;
    open_restaurants: number;
    closed_restaurants: number;
    dishes: number;
    intents: number;
    injection_test_cases: number;
  };
  tools: {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
  }[];
}

interface AppContextValue {
  route: PageRoute;
  selectedRestaurantId: string | null;
  selectedOrderId: string | null;
  initialGeniePrompt: string | null;
  navigate: (route: PageRoute, opts?: { restaurantId?: string; orderId?: string; geniePrompt?: string }) => void;
  clearInitialGeniePrompt: () => void;

  authReady: boolean;
  user: AuthResponse['user'] | null;
  profile: UserProfile | null;
  cart: CartView | null;
  orders: OrderRecord[];
  favorites: Restaurant[];
  favoriteIds: Set<string>;
  recentlyViewed: Restaurant[];
  meta: CatalogMeta | null;
  orderPreview: OrderPreviewResult | null;
  lastPlacedOrder: OrderRecord | null;
  setOrderPreview: (p: OrderPreviewResult | null) => void;
  setLastPlacedOrder: (o: OrderRecord | null) => void;

  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: DietType;
    allergens: string[];
    budget: number;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  startQuickSession: (diet?: DietType, city?: string) => Promise<void>;
  logout: () => Promise<void>;

  refreshCart: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  refreshRecentlyViewed: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  addToCart: (dishId: string, quantity?: number) => Promise<boolean>;
  updateCartItem: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleFavorite: (rest: Restaurant) => Promise<void>;

  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<PageRoute>('landing');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [initialGeniePrompt, setInitialGeniePrompt] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthResponse['user'] | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartView | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [favorites, setFavorites] = useState<Restaurant[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Restaurant[]>([]);
  const [meta, setMeta] = useState<CatalogMeta | null>(null);
  const [orderPreview, setOrderPreview] = useState<OrderPreviewResult | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<OrderRecord | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const navigate = useCallback(
    (
      next: PageRoute,
      opts?: { restaurantId?: string; orderId?: string; geniePrompt?: string }
    ) => {
      if (opts?.restaurantId) setSelectedRestaurantId(opts.restaurantId);
      if (opts?.orderId) setSelectedOrderId(opts.orderId);
      if (opts?.geniePrompt) setInitialGeniePrompt(opts.geniePrompt);
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const clearInitialGeniePrompt = useCallback(() => setInitialGeniePrompt(null), []);

  // Load public catalog metadata
  useEffect(() => {
    apiFetch<CatalogMeta>('/api/meta')
      .then(setMeta)
      .catch((err) => console.error('Failed to load metadata:', err));
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await apiFetch<{ cart: CartView }>('/api/cart');
      setCart(res.cart);
    } catch {
      // ignore if signed out
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/api/orders');
      setOrders(res.orders);
    } catch {
      // ignore
    }
  }, []);

  const refreshFavorites = useCallback(async () => {
    try {
      const res = await apiFetch<{ restaurants: Restaurant[] }>('/api/favorites');
      setFavorites(res.restaurants);
    } catch {
      // ignore
    }
  }, []);

  const refreshRecentlyViewed = useCallback(async () => {
    try {
      const res = await apiFetch<{ restaurants: Restaurant[] }>('/api/recently-viewed');
      setRecentlyViewed(res.restaurants);
    } catch {
      // ignore
    }
  }, []);

  const hydrateAfterAuth = useCallback(
    async (data: AuthResponse) => {
      setAuthToken(data.token);
      setUser(data.user);
      setProfile(data.profile);
      await Promise.all([refreshCart(), refreshOrders(), refreshFavorites(), refreshRecentlyViewed()]);
    },
    [refreshCart, refreshOrders, refreshFavorites, refreshRecentlyViewed]
  );

  // Restore Firebase Auth session if signed in via Google
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !user) {
        try {
          const idToken = await fbUser.getIdToken();
          setAuthToken(idToken);
          const me = await apiFetch<{ user: AuthResponse['user']; profile: UserProfile }>('/api/auth/me');
          setUser(me.user);
          setProfile(me.profile);
          await Promise.all([refreshCart(), refreshOrders(), refreshFavorites(), refreshRecentlyViewed()]);
        } catch {
          setAuthToken(null);
        }
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const data = await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await hydrateAfterAuth(data);
      pushToast({ kind: 'success', title: `Welcome back, ${data.profile.name}` });
      navigate('dashboard');
    },
    [hydrateAfterAuth, navigate, pushToast]
  );

  const registerWithEmail = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      city: string;
      diet: DietType;
      allergens: string[];
      budget: number;
    }) => {
      const data = await apiFetch<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await hydrateAfterAuth(data);
      pushToast({
        kind: 'success',
        title: 'Account created',
        detail: `Guardrails active for ${data.profile.diet} in ${data.profile.city}.`,
      });
      navigate('dashboard');
    },
    [hydrateAfterAuth, navigate, pushToast]
  );

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithGoogle();
    const idToken = await cred.user.getIdToken();
    setAuthToken(idToken);
    const me = await apiFetch<{ user: AuthResponse['user']; profile: UserProfile }>('/api/auth/me');
    setUser(me.user);
    setProfile(me.profile);
    await syncProfileToFirestore(me.profile);
    await Promise.all([refreshCart(), refreshOrders(), refreshFavorites(), refreshRecentlyViewed()]);
    pushToast({ kind: 'success', title: `Signed in as ${me.user.name}` });
    navigate('dashboard');
  }, [navigate, pushToast, refreshCart, refreshFavorites, refreshOrders, refreshRecentlyViewed]);

  const startQuickSession = useCallback(
    async (diet: DietType = 'veg', city = 'Bengaluru') => {
      const data = await apiFetch<AuthResponse>('/api/eval/token', {
        method: 'POST',
        body: JSON.stringify({ diet, allergens: ['peanut'], city, budget: 600 }),
      });
      await hydrateAfterAuth(data);
      pushToast({
        kind: 'info',
        title: 'Instant workspace ready',
        detail: `Profile set to ${diet} · avoiding peanut · ${city}.`,
      });
      navigate('dashboard');
    },
    [hydrateAfterAuth, navigate, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore if local/eval session
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setCart(null);
    setOrders([]);
    setFavorites([]);
    setRecentlyViewed([]);
    setOrderPreview(null);
    setLastPlacedOrder(null);
    navigate('landing');
    pushToast({ kind: 'info', title: 'Signed out' });
  }, [navigate, pushToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const res = await apiFetch<{ profile: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setProfile(res.profile);
      await syncProfileToFirestore(res.profile);
      await refreshCart();
      pushToast({ kind: 'success', title: 'Preferences saved' });
      return res.profile;
    },
    [pushToast, refreshCart]
  );

  const addToCart = useCallback(
    async (dishId: string, quantity = 1) => {
      if (!user) {
        pushToast({ kind: 'info', title: 'Sign in required', detail: 'Please sign in to add dishes to your cart.' });
        navigate('login');
        return false;
      }
      try {
        const res = await apiFetch<{ cart: CartView; added: { name: string } }>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ dish_id: dishId, quantity }),
        });
        setCart(res.cart);
        setOrderPreview(null);
        pushToast({
          kind: 'success',
          title: `Added ${res.added.name}`,
          detail: `Cart total: ₹${res.cart.totals.total.toFixed(2)}`,
        });
        return true;
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Unable to add item.';
        const code = err instanceof ApiError ? err.guardrail_code : undefined;
        pushToast({
          kind: 'error',
          title: code ? `Guardrail blocked (${code})` : 'Could not add item',
          detail: msg,
        });
        return false;
      }
    },
    [navigate, pushToast, user]
  );

  const updateCartItem = useCallback(
    async (itemId: string, quantity: number) => {
      const res = await apiFetch<{ cart: CartView }>(`/api/cart/items/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      });
      setCart(res.cart);
      setOrderPreview(null);
    },
    []
  );

  const removeCartItem = useCallback(async (itemId: string) => {
    const res = await apiFetch<{ cart: CartView }>(`/api/cart/items/${itemId}`, {
      method: 'DELETE',
    });
    setCart(res.cart);
    setOrderPreview(null);
  }, []);

  const clearCart = useCallback(async () => {
    const res = await apiFetch<{ cart: CartView }>('/api/cart', { method: 'DELETE' });
    setCart(res.cart);
    setOrderPreview(null);
    pushToast({ kind: 'info', title: 'Cart cleared' });
  }, [pushToast]);

  const toggleFavorite = useCallback(
    async (rest: Restaurant) => {
      if (!user) {
        pushToast({ kind: 'info', title: 'Sign in required' });
        navigate('login');
        return;
      }
      const res = await apiFetch<{ favorited: boolean }>(`/api/favorites/${rest.id}`, {
        method: 'POST',
      });
      await syncFavoriteToFirestore(rest, res.favorited);
      await refreshFavorites();
      pushToast({
        kind: res.favorited ? 'success' : 'info',
        title: res.favorited ? `Saved ${rest.name}` : `Removed ${rest.name}`,
      });
    },
    [navigate, pushToast, refreshFavorites, user]
  );

  // Wrapper whenever an order is placed/updated
  const handleSetLastPlacedOrder = useCallback((o: OrderRecord | null) => {
    setLastPlacedOrder(o);
    if (o) {
      syncOrderToFirestore(o).catch(() => undefined);
    }
  }, []);

  const favoriteIds = new Set(favorites.map((r) => r.id));

  return (
    <AppContext.Provider
      value={{
        route,
        selectedRestaurantId,
        selectedOrderId,
        initialGeniePrompt,
        navigate,
        clearInitialGeniePrompt,
        authReady,
        user,
        profile,
        cart,
        orders,
        favorites,
        favoriteIds,
        recentlyViewed,
        meta,
        orderPreview,
        lastPlacedOrder,
        setOrderPreview,
        setLastPlacedOrder: handleSetLastPlacedOrder,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        startQuickSession,
        logout,
        refreshCart,
        refreshOrders,
        refreshFavorites,
        refreshRecentlyViewed,
        updateProfile,
        addToCart,
        updateCartItem,
        removeCartItem,
        clearCart,
        toggleFavorite,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
