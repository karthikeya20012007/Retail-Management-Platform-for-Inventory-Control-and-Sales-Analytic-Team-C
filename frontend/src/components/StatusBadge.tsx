import React from 'react';
import type { VendorStatus, AccountStatus, OrderStatus, UserRole } from '../types';

interface StatusBadgeProps {
  status: VendorStatus | AccountStatus | OrderStatus | UserRole | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '', size = 'md' }) => {
  let badgeStyles = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  let dotColor = 'bg-slate-400 dark:bg-slate-500';

  const s = String(status || '').toUpperCase();

  switch (s) {
    case 'APPROVED':
    case 'ACTIVE':
    case 'COMPLETED':
    case 'COMPLETE':
    case 'HEALTHY':
    case 'IN_STOCK':
      badgeStyles = 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
      dotColor = 'bg-emerald-500';
      break;

    case 'PENDING':
    case 'PARTIAL':
    case 'LOW_STOCK':
    case 'PROCESSING':
      badgeStyles = 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60';
      dotColor = 'bg-amber-500';
      break;

    case 'REJECTED':
    case 'DISABLED':
    case 'CANCELLED':
    case 'UNAVAILABLE':
    case 'OUT_OF_STOCK':
      badgeStyles = 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60';
      dotColor = 'bg-rose-500';
      break;

    case 'REFUNDED':
      badgeStyles = 'bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60';
      dotColor = 'bg-purple-500';
      break;

    case 'ADMIN':
      badgeStyles = 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
      dotColor = 'bg-purple-500';
      break;

    case 'VENDOR':
      badgeStyles = 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800';
      dotColor = 'bg-indigo-500';
      break;

    case 'CUSTOMER':
      badgeStyles = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
      dotColor = 'bg-emerald-500';
      break;

    default:
      badgeStyles = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
      dotColor = 'bg-slate-400 dark:bg-slate-500';
  }

  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium border ${sizeClass} ${badgeStyles} ${className}`}
    >
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{status}</span>
    </span>
  );
};
