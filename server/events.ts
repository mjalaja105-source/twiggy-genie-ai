import { EventEmitter } from 'events';
import type { OrderRecord, OrderStatus } from '../shared/types.ts';
import { store } from './store.ts';

export const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);

const activeTimers = new Map<string, NodeJS.Timeout[]>();

const TRANSITION_PLAN: { status: OrderStatus; note: string; delayMs: number }[] = [
  { status: 'ACCEPTED', note: 'Restaurant confirmed your order and reserved kitchen capacity.', delayMs: 6000 },
  { status: 'PREPARING', note: 'Chef started preparing your dishes fresh.', delayMs: 14000 },
  { status: 'OUT_FOR_DELIVERY', note: 'Courier picked up your sealed order bag.', delayMs: 24000 },
  { status: 'DELIVERED', note: 'Order delivered safely. Enjoy your meal!', delayMs: 36000 },
];

export function emitOrderUpdate(order: OrderRecord): void {
  orderEvents.emit(`order:${order.id}`, order);
}

export function clearOrderSimulation(orderId: string): void {
  const timers = activeTimers.get(orderId);
  if (timers) {
    for (const t of timers) clearTimeout(t);
    activeTimers.delete(orderId);
  }
}

export function startOrderSimulation(orderId: string): void {
  if (process.env.NODE_ENV === 'test' || process.env.TWIGGY_DISABLE_SIMULATOR === 'true') {
    return;
  }
  clearOrderSimulation(orderId);

  const timers: NodeJS.Timeout[] = [];
  for (const step of TRANSITION_PLAN) {
    const timer = setTimeout(() => {
      const current = store.getOrder(orderId);
      if (!current || current.status === 'CANCELLED' || current.status === 'DELIVERED') {
        clearOrderSimulation(orderId);
        return;
      }
      const updated = store.updateOrderStatus(orderId, step.status, step.note);
      if (updated) {
        emitOrderUpdate(updated);
      }
      if (step.status === 'DELIVERED') {
        clearOrderSimulation(orderId);
      }
    }, step.delayMs);
    timer.unref?.();
    timers.push(timer);
  }
  activeTimers.set(orderId, timers);
}
