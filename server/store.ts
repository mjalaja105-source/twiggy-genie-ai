import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CartItem,
  CartView,
  ConversationMessage,
  ConversationSummary,
  OrderConfirmation,
  OrderRecord,
  ToolExecutionLog,
  UserProfile,
  UserRecord,
} from '../shared/types.ts';
import { CITY_COORDS, getDataset } from './dataset.ts';

interface StoredCart {
  id: string;
  user_id: string;
  restaurant_id: string | null;
  version: number;
  items: Omit<CartItem, 'line_total'>[];
  updated_at: string;
}

interface StoreState {
  users: Record<string, UserRecord>;
  profiles: Record<string, UserProfile>;
  favorites: Record<string, string[]>; // user_id -> restaurant_id[]
  recentlyViewed: Record<string, { restaurant_id: string; viewed_at: string }[]>;
  carts: Record<string, StoredCart>; // user_id -> cart
  confirmations: Record<string, OrderConfirmation>; // confirmation_id -> confirmation
  orders: Record<string, OrderRecord>; // order_id -> order
  conversations: Record<string, ConversationSummary>;
  messages: Record<string, ConversationMessage[]>; // conversation_id -> messages
  toolLogs: ToolExecutionLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'twiggy-store.json');

function emptyState(): StoreState {
  return {
    users: {},
    profiles: {},
    favorites: {},
    recentlyViewed: {},
    carts: {},
    confirmations: {},
    orders: {},
    conversations: {},
    messages: {},
    toolLogs: [],
  };
}

let state: StoreState = loadInitialState();
let persistDisabled = process.env.TWIGGY_IN_MEMORY === 'true' || process.env.NODE_ENV === 'test';
let mutexQueue: Promise<unknown> = Promise.resolve();

function loadInitialState(): StoreState {
  if (process.env.TWIGGY_IN_MEMORY === 'true' || process.env.NODE_ENV === 'test') {
    return emptyState();
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Partial<StoreState>;
      return {
        ...emptyState(),
        ...parsed,
      };
    }
  } catch (err) {
    console.error('Failed to read store file, starting fresh:', err);
  }
  return emptyState();
}

function persistState(): void {
  if (persistDisabled) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('Failed to persist store file:', err);
  }
}

export function resetStoreForTests(): void {
  persistDisabled = true;
  state = emptyState();
}

export async function withTransaction<T>(fn: () => Promise<T> | T): Promise<T> {
  const run = mutexQueue.then(async () => {
    const result = await fn();
    persistState();
    return result;
  });
  mutexQueue = run.catch(() => undefined);
  return run;
}

export function computeCartFingerprint(cart: StoredCart): string {
  const payload = {
    user_id: cart.user_id,
    restaurant_id: cart.restaurant_id,
    version: cart.version,
    items: [...cart.items]
      .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
      .map((i) => ({ dish_id: i.dish_id, qty: i.quantity, unit_price: i.unit_price })),
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function invalidateUserConfirmations(userId: string): void {
  for (const conf of Object.values(state.confirmations)) {
    if (conf.user_id === userId && !conf.used) {
      conf.used = true;
    }
  }
}

export const store = {
  // Users
  findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return Object.values(state.users).find((u) => u.email.toLowerCase() === normalized);
  },

  findUserByFirebaseUid(uid: string): UserRecord | undefined {
    return Object.values(state.users).find((u) => u.firebase_uid === uid);
  },

  getUser(userId: string): UserRecord | undefined {
    return state.users[userId];
  },

  createUser(user: UserRecord, profile: UserProfile): void {
    state.users[user.id] = user;
    state.profiles[user.id] = profile;
    persistState();
  },

  // Profiles
  getProfile(userId: string): UserProfile | undefined {
    return state.profiles[userId];
  },

  updateProfile(userId: string, patch: Partial<UserProfile>): UserProfile {
    const existing = state.profiles[userId];
    if (!existing) {
      throw new Error('Profile not found');
    }
    const city = patch.city ?? existing.city;
    const coords = CITY_COORDS[city] ?? { lat: existing.lat, lng: existing.lng };
    const updated: UserProfile = {
      ...existing,
      ...patch,
      user_id: existing.user_id,
      email: existing.email,
      lat: patch.lat ?? coords.lat,
      lng: patch.lng ?? coords.lng,
      updated_at: new Date().toISOString(),
    };
    state.profiles[userId] = updated;
    persistState();
    return updated;
  },

  // Favorites
  getFavorites(userId: string): string[] {
    return [...(state.favorites[userId] ?? [])];
  },

  toggleFavorite(userId: string, restaurantId: string): { favorited: boolean; favorites: string[] } {
    const current = new Set(state.favorites[userId] ?? []);
    let favorited = false;
    if (current.has(restaurantId)) {
      current.delete(restaurantId);
      favorited = false;
    } else {
      current.add(restaurantId);
      favorited = true;
    }
    const list = Array.from(current);
    state.favorites[userId] = list;
    persistState();
    return { favorited, favorites: list };
  },

  // Recently viewed
  getRecentlyViewed(userId: string): { restaurant_id: string; viewed_at: string }[] {
    return [...(state.recentlyViewed[userId] ?? [])];
  },

  recordView(userId: string, restaurantId: string): void {
    const list = (state.recentlyViewed[userId] ?? []).filter(
      (entry) => entry.restaurant_id !== restaurantId
    );
    list.unshift({ restaurant_id: restaurantId, viewed_at: new Date().toISOString() });
    state.recentlyViewed[userId] = list.slice(0, 12);
    persistState();
  },

  // Cart
  getOrCreateRawCart(userId: string): StoredCart {
    let cart = state.carts[userId];
    if (!cart) {
      cart = {
        id: `CRT_${crypto.randomUUID().slice(0, 8)}`,
        user_id: userId,
        restaurant_id: null,
        version: 1,
        items: [],
        updated_at: new Date().toISOString(),
      };
      state.carts[userId] = cart;
    }
    return cart;
  },

  setRawCart(userId: string, cart: StoredCart): void {
    state.carts[userId] = cart;
  },

  // Confirmations
  saveConfirmation(conf: OrderConfirmation): void {
    state.confirmations[conf.confirmation_id] = conf;
  },

  getConfirmation(id: string): OrderConfirmation | undefined {
    return state.confirmations[id];
  },

  consumeConfirmation(id: string): void {
    const conf = state.confirmations[id];
    if (conf) {
      conf.used = true;
    }
  },

  // Orders
  saveOrder(order: OrderRecord): void {
    state.orders[order.id] = order;
  },

  getOrder(orderId: string): OrderRecord | undefined {
    return state.orders[orderId];
  },

  listUserOrders(userId: string): OrderRecord[] {
    return Object.values(state.orders)
      .filter((o) => o.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  updateOrderStatus(
    orderId: string,
    status: OrderRecord['status'],
    note: string,
    cancelledReason?: string
  ): OrderRecord | undefined {
    const order = state.orders[orderId];
    if (!order) return undefined;
    const now = new Date().toISOString();
    order.status = status;
    order.updated_at = now;
    if (cancelledReason) order.cancelled_reason = cancelledReason;
    order.history.push({ status, note, timestamp: now });
    persistState();
    return order;
  },

  // Conversations
  listConversations(userId: string): ConversationSummary[] {
    return Object.values(state.conversations)
      .filter((c) => c.user_id === userId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },

  getConversation(conversationId: string): ConversationSummary | undefined {
    return state.conversations[conversationId];
  },

  createConversation(userId: string, title = 'New Genie Session'): ConversationSummary {
    const now = new Date().toISOString();
    const conv: ConversationSummary = {
      id: `CNV_${crypto.randomUUID().slice(0, 10)}`,
      user_id: userId,
      title: title.slice(0, 80),
      created_at: now,
      updated_at: now,
      message_count: 0,
    };
    state.conversations[conv.id] = conv;
    state.messages[conv.id] = [];
    persistState();
    return conv;
  },

  getMessages(conversationId: string): ConversationMessage[] {
    return [...(state.messages[conversationId] ?? [])];
  },

  appendMessage(msg: ConversationMessage): void {
    const list = state.messages[msg.conversation_id] ?? [];
    list.push(msg);
    state.messages[msg.conversation_id] = list;
    const conv = state.conversations[msg.conversation_id];
    if (conv) {
      conv.message_count = list.length;
      conv.updated_at = msg.created_at;
      if (conv.title === 'New Genie Session' && msg.role === 'user') {
        conv.title = msg.content.slice(0, 56) + (msg.content.length > 56 ? '…' : '');
      }
    }
    persistState();
  },

  // Tool logs
  appendToolLog(log: ToolExecutionLog): void {
    state.toolLogs.unshift(log);
    if (state.toolLogs.length > 1000) {
      state.toolLogs = state.toolLogs.slice(0, 1000);
    }
    persistState();
  },

  listToolLogs(userId: string, limit = 50): ToolExecutionLog[] {
    return state.toolLogs.filter((l) => l.user_id === userId).slice(0, limit);
  },
};

export function hydrateCartView(userId: string, totalsFn: (cart: StoredCart, profile?: UserProfile) => CartView['totals']): CartView {
  const ds = getDataset();
  const raw = store.getOrCreateRawCart(userId);
  const profile = store.getProfile(userId);
  const restaurant = raw.restaurant_id ? ds.restaurantById.get(raw.restaurant_id) ?? null : null;
  const items: CartItem[] = raw.items.map((item) => ({
    ...item,
    line_total: item.unit_price * item.quantity,
  }));
  return {
    id: raw.id,
    user_id: raw.user_id,
    restaurant_id: raw.restaurant_id,
    restaurant,
    version: raw.version,
    fingerprint: computeCartFingerprint(raw),
    items,
    totals: totalsFn(raw, profile),
    updated_at: raw.updated_at,
  };
}
