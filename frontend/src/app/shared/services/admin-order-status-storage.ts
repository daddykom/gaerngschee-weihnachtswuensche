import { ORDER_STATUS_WORKFLOW, OrderStatus } from '../models/order.model';

const STORAGE_KEY = 'gaerngschee.admin-order-statuses';

export function loadPersistedAdminOrderStatuses(): OrderStatus[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const statuses: unknown = JSON.parse(raw);
    return Array.isArray(statuses) &&
      statuses.every(
        (status) =>
          typeof status === 'string' && ORDER_STATUS_WORKFLOW.includes(status as OrderStatus),
      )
      ? statuses
      : null;
  } catch {
    // Disabled storage or invalid data must not prevent opening the overview.
    return null;
  }
}

export function persistAdminOrderStatuses(statuses: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(statuses));
  } catch {
    // Filtering remains available when browser storage is disabled.
  }
}
