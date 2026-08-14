import { Order } from '../types';

/**
 * Calculate days elapsed since order bill print date or creation date
 */
export function getCodDaysElapsed(order: Order): number {
  const baseDateStr = order.printedAt || order.createdAt;
  if (!baseDateStr) return 0;
  const baseTime = new Date(baseDateStr).getTime();
  const now = new Date().getTime();
  const diffDays = (now - baseTime) / (1000 * 60 * 60 * 24);
  return Math.max(0, Math.floor(diffDays));
}

/**
 * Check if order is a COD order that is pending settlement and overdue by threshold days (default 5 days)
 */
export function isCodOverdue(order: Order, daysThreshold = 5): boolean {
  if (order.paymentStatus === 'paid') return false;
  if (order.status === 'cancelled') return false;

  const isCod = 
    order.paymentMethod === 'cod' || 
    order.paymentStatus === 'cod' || 
    order.paymentStatus === 'unpaid' ||
    order.paymentStatus === 'pending' ||
    (!order.paymentMethod && order.paymentStatus !== 'paid');

  if (!isCod) return false;

  return getCodDaysElapsed(order) >= daysThreshold;
}

/**
 * Filter list of orders for COD orders that are >= threshold days overdue
 */
export function getOverdueCodOrders(orders: Order[], daysThreshold = 5): Order[] {
  return orders.filter(o => isCodOverdue(o, daysThreshold));
}

/**
 * Calculate total pending amount for overdue COD orders
 */
export function getOverdueCodTotalAmount(orders: Order[], daysThreshold = 5): number {
  return getOverdueCodOrders(orders, daysThreshold).reduce((sum, o) => sum + (o.totalAmount || 0), 0);
}
