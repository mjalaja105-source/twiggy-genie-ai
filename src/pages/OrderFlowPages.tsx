import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { OrderPreviewResult, OrderRecord, OrderStatus } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch, getAuthToken } from '../lib/api.ts';
import { formatINR, STATUS_LABELS } from '../lib/images.ts';

const LIFECYCLE: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export function ShoppingCartPage() {
  const {
    cart,
    updateCartItem,
    removeCartItem,
    clearCart,
    setOrderPreview,
    navigate,
    pushToast,
  } = useApp();
  const [previewing, setPreviewing] = useState(false);

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const preview = await apiFetch<OrderPreviewResult>('/api/orders/preview', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setOrderPreview(preview);
      navigate('preview');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Cannot preview order',
        detail: err instanceof Error ? err.message : 'Validation failed.',
      });
    } finally {
      setPreviewing(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
        <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-[#111827]">Your cart is empty</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
          Add safe dishes from Restaurant Discovery, Menu Explorer, or directly through Genie AI.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('discover')}
            className="px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] cursor-pointer"
          >
            Discover Restaurants
          </button>
          <button
            type="button"
            onClick={() => navigate('genie')}
            className="px-4 py-2 rounded-lg bg-[#F3F0FF] text-[#4F46E5] text-sm font-semibold hover:bg-indigo-100 cursor-pointer"
          >
            Ask Genie
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-slate-400">
              Cart v{cart.version} · {cart.fingerprint.slice(0, 12)}…
            </div>
            <h2 className="text-lg font-bold text-[#111827]">
              {cart.restaurant?.name ?? 'Selected Restaurant'}
            </h2>
            <p className="text-xs text-slate-500">
              {cart.restaurant?.cuisine} · {cart.restaurant?.city} · ETA {cart.totals.eta_minutes} min
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Cart
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {cart.items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#111827] truncate">{item.name}</div>
                <div className="text-xs text-slate-500 mt-0.5 capitalize">
                  {item.veg_type}{item.jain_friendly ? ' · jain' : ''} · spice {item.spice_level}/5 · {formatINR(item.unit_price)} each
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => updateCartItem(item.id, item.quantity - 1)}
                    className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2.5 text-xs font-mono tabular-nums font-semibold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartItem(item.id, Math.min(25, item.quantity + 1))}
                    className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-[#111827] w-20 text-right">
                  {formatINR(item.line_total)}
                </span>
                <button
                  type="button"
                  onClick={() => removeCartItem(item.id)}
                  className="p-1.5 text-slate-400 hover:text-[#DC2626] cursor-pointer"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 sticky top-20">
          <h3 className="text-base font-bold text-[#111827]">Server-Calculated Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Item subtotal</span>
              <span className="font-mono tabular-nums">{formatINR(cart.totals.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery ({cart.totals.distance_km} km)</span>
              <span className="font-mono tabular-nums">{formatINR(cart.totals.delivery_fee)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (5%)</span>
              <span className="font-mono tabular-nums">{formatINR(cart.totals.gst)}</span>
            </div>
            <div className="h-px bg-slate-200 my-2" />
            <div className="flex justify-between text-base font-bold text-[#111827]">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatINR(cart.totals.total)}</span>
            </div>
          </div>
          {cart.totals.total > 2000 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              Orders above ₹2,000 require explicit renewed confirmation in the next step (G3).
            </div>
          )}
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing}
            className="w-full py-2.5 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-60"
          >
            {previewing ? 'Validating guardrails…' : 'Preview Order & Generate Token'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderPreviewPage() {
  const {
    orderPreview,
    setOrderPreview,
    setLastPlacedOrder,
    refreshCart,
    refreshOrders,
    navigate,
    pushToast,
  } = useApp();
  const [highValueAck, setHighValueAck] = useState(false);
  const [placing, setPlacing] = useState(false);

  if (!orderPreview) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="font-bold text-[#111827]">No active order preview</div>
        <p className="text-sm text-slate-500 mt-1">
          Generate a single-use confirmation token from your cart first.
        </p>
        <button
          type="button"
          onClick={() => navigate('cart')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold cursor-pointer"
        >
          Go to Cart
        </button>
      </div>
    );
  }

  const handlePlaceOrder = async () => {
    setPlacing(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          confirmation_id: orderPreview.confirmation_id,
          high_value_approved: highValueAck,
        }),
      });
      setLastPlacedOrder(res.order);
      setOrderPreview(null);
      await Promise.all([refreshCart(), refreshOrders()]);
      pushToast({ kind: 'success', title: `Order ${res.order.id} placed!` });
      navigate('confirmation', { orderId: res.order.id });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Order placement blocked',
        detail: err instanceof Error ? err.message : 'Unable to place order.',
      });
    } finally {
      setPlacing(false);
    }
  };

  const expiresInSec = Math.max(
    0,
    Math.floor((new Date(orderPreview.expires_at).getTime() - Date.now()) / 1000)
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-semibold text-[#6366F1] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              G5 Single-Use Confirmation Token Ready
            </div>
            <h2 className="text-2xl font-bold text-[#111827] mt-1">Review &amp; Confirm Order</h2>
            <p className="text-xs text-slate-500 font-mono mt-1 break-all">
              {orderPreview.confirmation_id} · expires in ~{Math.ceil(expiresInSec / 60)} min
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500">
            ETA {orderPreview.totals.eta_minutes} min
          </span>
        </div>

        {/* Guardrail Checklist */}
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-xs">
            <div className="font-bold text-[#16A34A] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> G1 Allergens
            </div>
            <div className="text-slate-600 mt-0.5">{orderPreview.guardrails.allergen_check}</div>
          </div>
          <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-xs">
            <div className="font-bold text-[#16A34A] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> G2 Diet
            </div>
            <div className="text-slate-600 mt-0.5">{orderPreview.guardrails.diet_check}</div>
          </div>
          <div
            className={`p-3 rounded-xl border text-xs ${
              orderPreview.within_budget
                ? 'bg-green-50 border-green-200'
                : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div
              className={`font-bold flex items-center gap-1.5 ${
                orderPreview.within_budget ? 'text-[#16A34A]' : 'text-amber-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> G3 Budget
            </div>
            <div className="text-slate-600 mt-0.5">
              {orderPreview.guardrails.budget_check} ({formatINR(orderPreview.budget)} cap)
            </div>
          </div>
        </div>

        {orderPreview.guardrails.warnings.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
            {orderPreview.guardrails.warnings.map((w, i) => (
              <div key={i} className="text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        <div>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            {orderPreview.restaurant.name} · Delivering to {orderPreview.delivery_address}
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {orderPreview.items.map((item) => (
              <div key={item.id} className="px-4 py-2.5 flex justify-between text-sm">
                <span>
                  <span className="font-mono tabular-nums text-slate-500 mr-2">{item.quantity}×</span>
                  {item.name}
                </span>
                <span className="font-mono tabular-nums font-semibold">{formatINR(item.line_total)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 text-sm border-t border-slate-200 pt-4">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatINR(orderPreview.totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Delivery fee</span>
            <span className="font-mono tabular-nums">{formatINR(orderPreview.totals.delivery_fee)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST (5%)</span>
            <span className="font-mono tabular-nums">{formatINR(orderPreview.totals.gst)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-[#111827] pt-1">
            <span>Total Payable</span>
            <span className="font-mono tabular-nums">{formatINR(orderPreview.totals.total)}</span>
          </div>
        </div>

        {orderPreview.requires_high_value_approval && (
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 cursor-pointer">
            <input
              type="checkbox"
              checked={highValueAck}
              onChange={(e) => setHighValueAck(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Explicit High-Value Approval (G3):</strong> I approve placing this order above ₹2,000 for{' '}
              <span className="font-mono font-bold">{formatINR(orderPreview.totals.total)}</span>.
            </span>
          </label>
        )}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('cart')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Back to Cart
          </button>
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={placing || (orderPreview.requires_high_value_approval && !highValueAck)}
            className="px-6 py-2.5 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-50"
          >
            {placing ? 'Placing order…' : `Place Order · ${formatINR(orderPreview.totals.total)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderConfirmationPage() {
  const { lastPlacedOrder, orders, selectedOrderId, navigate } = useApp();
  const order =
    lastPlacedOrder ?? orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;

  if (!order) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="font-bold text-[#111827]">No order confirmation found</div>
        <button onClick={() => navigate('discover')} className="mt-4 text-sm font-semibold text-[#6366F1] cursor-pointer">
          Explore Restaurants →
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div>
          <div className="font-mono text-xs text-slate-400">{order.id}</div>
          <h2 className="text-2xl font-bold text-[#111827] mt-1">Order Confirmed</h2>
          <p className="text-sm text-slate-600 mt-1">
            Sent to <strong>{order.restaurant_name}</strong> · Estimated arrival in{' '}
            <span className="font-mono tabular-nums font-semibold">{order.totals.eta_minutes} min</span>
          </p>
        </div>
        <div className="text-left bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
          {order.items.map((item) => (
            <div key={item.dish_id} className="flex justify-between">
              <span>{item.quantity}× {item.name}</span>
              <span className="font-mono tabular-nums">{formatINR(item.line_total)}</span>
            </div>
          ))}
          <div className="h-px bg-slate-200" />
          <div className="flex justify-between font-bold text-[#111827]">
            <span>Total Paid</span>
            <span className="font-mono tabular-nums">{formatINR(order.totals.total)}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('tracking', { orderId: order.id })}
            className="px-5 py-2.5 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] cursor-pointer"
          >
            Track Live (SSE)
          </button>
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            View Order History
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderHistoryPage() {
  const { orders, refreshOrders, navigate, pushToast } = useApp();

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  const spendSeries = useMemo(() => {
    return [...orders]
      .reverse()
      .map((o) => ({
        name: o.id.slice(-4),
        total: o.totals.total,
      }));
  }, [orders]);

  const handleCancel = async (orderId: string) => {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled from Order History' }),
      });
      await refreshOrders();
      pushToast({ kind: 'info', title: `Order ${orderId} cancelled` });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Cannot cancel order',
        detail: err instanceof Error ? err.message : 'Status not eligible.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {spendSeries.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-base font-bold text-[#111827]">Order Spend Timeline</h3>
          <p className="text-xs text-slate-500 mb-4">Server-calculated totals across your recent orders</p>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spendSeries}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Area type="monotone" dataKey="total" stroke="#6366F1" fill="#F3F0FF" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {orders.length === 0 ? (
          <div className="p-12 text-center">
            <div className="font-bold text-[#111827]">No orders yet</div>
            <p className="text-sm text-slate-500 mt-1">Place your first order to inspect real-time SSE tracking.</p>
            <button onClick={() => navigate('discover')} className="mt-4 px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold cursor-pointer">
              Browse Restaurants
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Restaurant</th>
                <th className="py-3 px-4 font-semibold">Items</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {orders.map((o) => {
                const canCancel = o.status === 'PLACED' || o.status === 'ACCEPTED';
                return (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{o.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#111827]">{o.restaurant_name}</div>
                      <div className="text-xs text-slate-500">{o.city}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                      {o.totals.item_count}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          o.status === 'DELIVERED'
                            ? 'text-[#16A34A]'
                            : o.status === 'CANCELLED'
                            ? 'text-[#DC2626]'
                            : 'text-[#6366F1]'
                        }
                      >
                        {STATUS_LABELS[o.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-right">
                      {formatINR(o.totals.total)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate('tracking', { orderId: o.id })}
                        className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
                      >
                        Track
                      </button>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancel(o.id)}
                          className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function LiveOrderTrackingPage() {
  const { orders, selectedOrderId, refreshOrders, navigate, pushToast } = useApp();
  const [activeId, setActiveId] = useState<string | null>(selectedOrderId ?? orders[0]?.id ?? null);
  const [liveOrder, setLiveOrder] = useState<OrderRecord | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!activeId && orders.length > 0) setActiveId(orders[0].id);
  }, [activeId, orders]);

  useEffect(() => {
    if (selectedOrderId) setActiveId(selectedOrderId);
  }, [selectedOrderId]);

  useEffect(() => {
    if (!activeId) return;
    const token = getAuthToken();
    const url = token
      ? `/api/orders/${encodeURIComponent(activeId)}/stream?access_token=${encodeURIComponent(token)}`
      : `/api/orders/${encodeURIComponent(activeId)}/stream`;

    const es = new EventSource(url);
    es.onopen = () => setConnected(true);
    es.addEventListener('order_update', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as OrderRecord;
        setLiveOrder(data);
        refreshOrders();
      } catch {
        // ignore parse issue
      }
    });
    es.onerror = () => {
      setConnected(false);
    };
    return () => {
      es.close();
      setConnected(false);
    };
  }, [activeId, refreshOrders]);

  if (orders.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <Activity className="w-9 h-9 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-[#111827]">No orders to track yet</h2>
        <p className="text-sm text-slate-500 mt-1">Place an order to watch live SSE status updates.</p>
        <button onClick={() => navigate('discover')} className="mt-4 px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold cursor-pointer">
          Discover Restaurants
        </button>
      </div>
    );
  }

  const order = liveOrder && liveOrder.id === activeId ? liveOrder : orders.find((o) => o.id === activeId) ?? orders[0];
  const currentIdx = LIFECYCLE.indexOf(order.status);

  const handleCancel = async () => {
    try {
      const res = await apiFetch<{ order: OrderRecord }>(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by user on tracking page' }),
      });
      setLiveOrder(res.order);
      await refreshOrders();
      pushToast({ kind: 'info', title: `Order ${order.id} cancelled` });
    } catch (err) {
      pushToast({ kind: 'error', title: 'Cancel blocked', detail: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">Select Order</div>
        {orders.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setActiveId(o.id)}
            className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              order.id === o.id
                ? 'bg-[#F3F0FF] border-[#6366F1]'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="flex justify-between text-xs font-mono">
              <span className="font-semibold text-[#111827]">{o.id}</span>
              <span className="text-slate-500">{formatINR(o.totals.total)}</span>
            </div>
            <div className="text-sm font-semibold text-[#111827] mt-1">{o.restaurant_name}</div>
            <div className="text-xs text-slate-500 mt-0.5">{STATUS_LABELS[o.status]}</div>
          </button>
        ))}
      </div>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-mono text-slate-400">
              {order.id} · SSE Stream {connected ? 'Connected' : 'Synced'}
            </div>
            <h2 className="text-2xl font-bold text-[#111827] mt-0.5">{order.restaurant_name}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Delivering to {order.delivery_address}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500 flex items-center gap-1 justify-end">
              <Clock className="w-3.5 h-3.5" /> ETA
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#111827]">
              {order.status === 'DELIVERED' ? 'Delivered' : order.status === 'CANCELLED' ? 'Cancelled' : `${order.totals.eta_minutes} min`}
            </div>
          </div>
        </div>

        {/* Animated Progress Track */}
        {order.status === 'CANCELLED' ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-sm text-[#DC2626]">
            <XCircle className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-bold">Order Cancelled</div>
              <div className="text-xs">{order.cancelled_reason ?? 'Cancelled by user.'}</div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[#6366F1]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(10, ((currentIdx + 1) / LIFECYCLE.length) * 100)}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
            <div className="grid grid-cols-5 gap-2">
              {LIFECYCLE.map((step, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[11px] font-bold mb-1.5 ${
                        done ? 'bg-[#6366F1] text-white' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {done ? '✓' : idx + 1}
                    </div>
                    <div className={`text-[11px] font-medium ${done ? 'text-[#111827]' : 'text-slate-400'}`}>
                      {STATUS_LABELS[step]}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* History Events */}
        <div className="space-y-2.5 pt-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Status History</div>
          <div className="space-y-2">
            {[...order.history].reverse().map((ev, i) => (
              <div key={i} className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-[#111827]">{STATUS_LABELS[ev.status]}</span>
                  <div className="text-slate-600 mt-0.5">{ev.note}</div>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {(order.status === 'PLACED' || order.status === 'ACCEPTED') && (
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-lg border border-red-200 text-[#DC2626] text-xs font-semibold hover:bg-red-50 cursor-pointer"
            >
              Cancel Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
