import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Formats monetary values using the active organization's currency.
 * Falls back to INR when the organization has no currency configured.
 */
export function useMoney() {
  const { activeOrg } = useAuth();
  const currency = activeOrg?.currency || 'INR';

  const format = useCallback(
    (value) =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value) || 0),
    [currency]
  );

  return { currency, format };
}
