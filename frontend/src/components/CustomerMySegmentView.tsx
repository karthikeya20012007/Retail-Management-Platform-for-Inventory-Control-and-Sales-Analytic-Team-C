import React, { useState, useEffect } from 'react';
import {
  Crown,
  Gem,
  Sparkles,
  Zap,
  ShoppingBag,
  Clock,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { CustomerMySegment } from '../types';
import { RecommendationsSection } from './RecommendationsSection';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { Breadcrumbs } from './ui/Breadcrumbs';
import { formatINR } from '../utils/formatters';

export const CustomerMySegmentView: React.FC = () => {
  const [data, setData] = useState<CustomerMySegment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadSegment = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.get<CustomerMySegment>('/customer-analytics/my-segment');
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to retrieve your membership profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSegment();
  }, []);

  const getTierDetails = (label: string) => {
    const l = (label || '').toLowerCase();
    if (l.includes('champion')) {
      return {
        icon: <Crown className="w-8 h-8 text-amber-300" />,
        name: 'Enterprise Champion',
        gradient: 'from-amber-600 via-yellow-500 to-amber-700',
        badgeBg: 'bg-amber-400/20 text-amber-200 border-amber-300/30',
        perkTitle: 'Elite VIP Rewards & Priority Logistics',
        perkDescription:
          'You are in our highest tier of corporate buyers. Enjoy zero-cost express pallet delivery, priority allocations, and dedicated concierge support.',
        perks: [
          'Zero-cost express pallet & courier delivery across all 4 metro zones',
          'Automated volume contract pricing with guaranteed price caps',
          'Direct enterprise vendor SLA & rapid 24-hr replacement priority',
          'Early procurement reservation on scarce optical and RFID inventory',
        ],
      };
    }
    if (l.includes('loyal')) {
      return {
        icon: <Gem className="w-8 h-8 text-sky-300" />,
        name: 'Loyal Commercial Partner',
        gradient: 'from-sky-700 via-blue-600 to-indigo-800',
        badgeBg: 'bg-sky-400/20 text-sky-200 border-sky-300/30',
        perkTitle: 'Loyal Member Volume Incentives',
        perkDescription:
          'Thank you for your repeat business! You qualify for loyalty volume incentives and priority restock notifications.',
        perks: [
          'Pre-allocated inventory hold during supply shortages',
          'Standard net-30 vendor invoicing eligibility',
          'Priority RMA warranty resolution turnaround',
        ],
      };
    }
    if (l.includes('at-risk') || l.includes('lapsed')) {
      return {
        icon: <Sparkles className="w-8 h-8 text-rose-300" />,
        name: 'Re-engagement Member',
        gradient: 'from-rose-700 via-orange-600 to-amber-700',
        badgeBg: 'bg-orange-400/20 text-orange-200 border-orange-300/30',
        perkTitle: 'Exclusive Comeback Incentive',
        perkDescription:
          'We miss your enterprise fleet orders. Discover our newly stocked catalog additions and use your dedicated re-engagement tier discount at checkout.',
        perks: [
          'One-click stock replenishments from order history',
          'Special comeback margin discounts on checkout',
          'Personalized catalog feed matching past store equipment',
        ],
      };
    }
    return {
      icon: <Zap className="w-8 h-8 text-indigo-300" />,
      name: 'Standard Commerce Tier',
      gradient: 'from-slate-800 via-slate-900 to-slate-950',
      badgeBg: 'bg-slate-700/50 text-slate-200 border-slate-600/50',
      perkTitle: 'Welcome Member Tier',
      perkDescription:
        'Explore verified retail hardware and smart POS sensors. Build your order history to unlock tiered perks and automated volume benefits.',
      perks: [
        'Verified marketplace supplier warranties',
        'Real-time automated inventory tracking',
        'Standard B2B order fulfillment tracking',
      ],
    };
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
          <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
          <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
          <p className="text-sm font-bold text-slate-900 dark:text-white mb-2">Notice</p>
          <p className="text-xs text-slate-500 mb-6 leading-relaxed">
            {error || 'No customer membership profile is registered for your user session.'}
          </p>
          <Button variant="primary" size="sm" onClick={() => window.location.assign('/products')}>
            Browse Products
          </Button>
        </div>
      </div>
    );
  }

  const tier = getTierDetails(data.segment_label);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Breadcrumbs items={[{ label: 'Account' }, { label: 'Customer Tier & Perks' }]} />

      {/* Hero Tier Card */}
      <div
        className={`rounded-3xl p-8 sm:p-12 text-white bg-gradient-to-br ${tier.gradient} shadow-xl relative overflow-hidden`}
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-2xl bg-white/10 backdrop-blur-md">{tier.icon}</span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${tier.badgeBg}`}>
                {data.segment_label}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{tier.name}</h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl leading-relaxed">
              {tier.perkDescription}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 text-right shrink-0">
            <span className="text-[11px] text-white/70 block mb-0.5">Total Completed Spend</span>
            <span className="text-2xl font-extrabold font-mono tracking-tight text-white block">
              {formatINR(data.monetary_spend)}
            </span>
            <span className="text-[10px] text-white/60">Across {data.frequency} completed orders</span>
          </div>
        </div>
      </div>

      {/* RFM Activity Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500">Order Frequency</span>
              <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                {data.frequency} Orders
              </div>
              <span className="text-[11px] text-slate-400">Past 365-day observation window</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500">Total B2B Spend</span>
              <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                {formatINR(data.monetary_spend)}
              </div>
              <span className="text-[11px] text-slate-400">Input Tax Credit applicable</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500">Last Purchase</span>
              <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                {data.recency_days !== null && data.recency_days !== undefined ? `${data.recency_days}d ago` : 'First-time'}
              </div>
              <span className="text-[11px] text-slate-400">Recency velocity index</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unlocked Perks List */}
      <Card>
        <CardContent className="p-8 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {tier.perkTitle}
              </h2>
              <p className="text-xs text-slate-500">Active benefits assigned to your customer profile</p>
            </div>
            <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
              Customer ID: {data.customer_id.substring(0, 10)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {tier.perks.map((perk, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{perk}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Personalized Recommendations Section */}
      <RecommendationsSection variant="for-me" />
    </div>
  );
};
