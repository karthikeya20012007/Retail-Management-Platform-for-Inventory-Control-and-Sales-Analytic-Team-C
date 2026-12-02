import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X, ArrowRight } from 'lucide-react';

export const AnnouncementBar: React.FC = () => {
  const [isDismissed, setIsDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('shopsense_announcement_dismissed') === 'true';
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem('shopsense_announcement_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  if (isDismissed) return null;

  return (
    <aside aria-label="Announcement" className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white text-xs py-2 px-4 border-b border-indigo-700/50 shadow-xs relative z-50">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 mx-auto sm:mx-0">
          <span className="inline-flex items-center justify-center p-1 rounded-md bg-indigo-500/20 text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span className="font-medium text-slate-200">
            <strong className="text-white font-semibold">ShopSense 2.0</strong> — Production-grade multi-vendor B2B commercial electronics & retail IoT ecosystem.
          </span>
          <Link
            to="/styleguide"
            className="hidden md:inline-flex items-center gap-1 text-indigo-300 hover:text-white font-medium underline underline-offset-2 ml-2 transition-colors"
          >
            <span>Explore Styleguide</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <button
          onClick={handleDismiss}
          className="text-slate-400 hover:text-white p-1 rounded-md transition-colors shrink-0"
          aria-label="Dismiss announcement"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
