/**
 * ShopSense Formatting Utilities
 * Standardized Indian Rupee (INR) formatting, digit grouping, percentages and dates.
 */

/**
 * Formats a number or string into Indian Rupee (₹) format with Indian digit grouping.
 * Example: 124500 -> "₹1,24,500.00"
 */
export function formatINR(val: number | string | null | undefined, options?: { hideDecimals?: boolean }): string {
  if (val === null || val === undefined) return '₹0.00';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '₹0.00';

  const parts = num.toFixed(2).split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1];
  const isNegative = integerPart.startsWith('-');
  if (isNegative) {
    integerPart = integerPart.slice(1);
  }

  // Indian digit grouping: last 3 digits, then pairs of 2 digits
  let lastThree = integerPart.slice(-3);
  const otherNumbers = integerPart.slice(0, -3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInteger = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  const prefix = isNegative ? '-₹' : '₹';

  if (options?.hideDecimals && decimalPart === '00') {
    return `${prefix}${formattedInteger}`;
  }

  return `${prefix}${formattedInteger}.${decimalPart}`;
}

/**
 * Plain price formatter without currency symbol (for unit test compatibility)
 * Example: 124500 -> "124500.00"
 */
export function formatPrice(val: number | string | null | undefined): string {
  if (val === null || val === undefined) return '0.00';
  const num = typeof val === 'number' ? val : parseFloat(val);
  return isNaN(num) ? '0.00' : num.toFixed(2);
}

/**
 * Formats large amounts into compact Indian notation (Lakhs, Crores)
 * Example: 1250000 -> "₹12.50L", 88800000 -> "₹8.88Cr"
 */
export function formatCompactINR(val: number | string | null | undefined): string {
  if (val === null || val === undefined) return '₹0';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '₹0';

  const absNum = Math.abs(num);
  const prefix = num < 0 ? '-₹' : '₹';

  if (absNum >= 10000000) {
    // Crores (1 Cr = 10,000,000)
    return `${prefix}${(absNum / 10000000).toFixed(2)}Cr`;
  } else if (absNum >= 100000) {
    // Lakhs (1 L = 100,000)
    return `${prefix}${(absNum / 100000).toFixed(2)}L`;
  } else if (absNum >= 1000) {
    // Thousands (k)
    return `${prefix}${(absNum / 1000).toFixed(1)}k`;
  }

  return formatINR(num, { hideDecimals: true });
}

/**
 * Formats a number with Indian commas
 */
export function formatNumberIN(val: number | string | null | undefined): string {
  if (val === null || val === undefined) return '0';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0';

  return num.toLocaleString('en-IN');
}

/**
 * Formats percentage with sign option
 * Example: 12.4 -> "+12.4%" or "12.4%"
 */
export function formatPercent(val: number | string | null | undefined, showSign = false): string {
  if (val === null || val === undefined) return '0.0%';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0.0%';

  const sign = showSign && num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

/**
 * Formats date into standard readable B2B format
 * Example: 2026-11-23 -> "23 Nov 2026"
 */
export function formatDate(val: string | Date | null | undefined): string {
  if (!val) return '—';
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

/**
 * Formats date and time
 */
export function formatDateTime(val: string | Date | null | undefined): string {
  if (!val) return '—';
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}
