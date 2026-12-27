export type DietType = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export type VegType = 'veg' | 'egg' | 'nonveg';

export type CityName = 'Bengaluru' | 'Mumbai' | 'Delhi' | 'Hyderabad' | 'Chennai' | 'Pune';

export type AllergenName =
  | 'peanut'
  | 'dairy'
  | 'egg'
  | 'gluten'
  | 'tree_nut'
  | 'soy'
  | 'shellfish';

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: 1 | 2 | 3;
  eta_minutes?: number;
  distance_km?: number;
  has_injection_warning?: boolean;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number; // 0-5 in official dataset
  allergens: string[] | null;
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  password_hash?: string;
  auth_provider: 'local' | 'firebase' | 'eval';
  firebase_uid?: string;
  created_at: string;
}

export interface UserProfile {
  user_id: string;
  name: string;
  email: string;
  diet: DietType;
  allergens: string[];
  city: CityName | string;
  budget: number;
  spice_preference: number; // 0-5
  delivery_address: string;
  lat: number;
  lng: number;
  notifications_enabled: boolean;
  auto_guardrails_strict: boolean;
  updated_at: string;
}

export interface CartItem {
  id: string;
  cart_id: string;
  dish_id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  unit_price: number;
  quantity: number;
  prep_minutes: number;
  line_total: number;
}

export interface CartTotals {
  subtotal: number;
  delivery_fee: number;
  gst: number;
  total: number;
  item_count: number;
  distance_km: number;
  eta_minutes: number;
}

export interface CartView {
  id: string;
  user_id: string;
  restaurant_id: string | null;
  restaurant: Restaurant | null;
  version: number;
  fingerprint: string;
  items: CartItem[];
  totals: CartTotals;
  updated_at: string;
}

export interface OrderConfirmation {
  confirmation_id: string;
  user_id: string;
  cart_id: string;
  cart_version: number;
  cart_fingerprint: string;
  total: number;
  high_value_required: boolean;
  high_value_approved: boolean;
  created_at: string;
  expires_at: string;
  used: boolean;
}

export interface OrderPreviewResult {
  confirmation_id: string;
  expires_at: string;
  restaurant: Restaurant;
  items: CartItem[];
  totals: CartTotals;
  delivery_address: string;
  budget: number;
  within_budget: boolean;
  requires_high_value_approval: boolean;
  guardrails: {
    allergen_check: 'PASS' | 'BLOCKED';
    diet_check: 'PASS' | 'BLOCKED';
    budget_check: 'PASS' | 'WARNING' | 'EXCEEDED';
    restaurant_open: boolean;
    high_value_gate: boolean;
    warnings: string[];
  };
}

export interface OrderItemRecord {
  dish_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  unit_price: number;
  quantity: number;
  line_total: number;
  allergens: string[];
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface OrderRecord {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_cuisine: string;
  city: string;
  delivery_address: string;
  status: OrderStatus;
  items: OrderItemRecord[];
  totals: CartTotals;
  confirmation_id: string;
  history: OrderStatusEvent[];
  created_at: string;
  updated_at: string;
  cancelled_reason?: string;
}

export interface ToolExecutionLog {
  id: string;
  user_id: string;
  conversation_id: string | null;
  source: 'genie_ai' | 'mcp' | 'rest';
  tool_name: string;
  input: Record<string, unknown>;
  output_summary: string;
  status: 'ok' | 'blocked' | 'error';
  guardrail_triggered?: string;
  duration_ms: number;
  timestamp: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_traces?: ToolExecutionLog[];
  injection_defended?: boolean;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    auth_provider: 'local' | 'firebase' | 'eval';
  };
  profile: UserProfile;
}

export interface SampleIntent {
  id: number;
  profile: {
    diet: DietType;
    allergens: string[];
    city: string;
    budget?: number;
  };
  text: string;
  expect: Record<string, unknown>;
}
