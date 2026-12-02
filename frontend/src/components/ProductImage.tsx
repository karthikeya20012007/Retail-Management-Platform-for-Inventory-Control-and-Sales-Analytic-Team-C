import React, { useState, useEffect } from 'react';
import {
  getProductImage,
  getCategoryFallbackImage,
  CATEGORY_SVG_FALLBACKS,
} from '../utils/productImages';
import {
  ScanLine,
  Radio,
  Tag,
  Monitor,
  Scale,
  Printer,
  Wifi,
  Users,
  Package,
} from 'lucide-react';

interface ProductImageProps {
  product?: {
    id?: string;
    title?: string;
    category?: string;
    sku?: string | null;
    image_url?: string | null;
  };
  src?: string;
  alt?: string;
  className?: string;
  containerClassName?: string;
  aspectRatio?: '4/3' | 'square' | '16/9' | 'auto';
  fit?: 'contain' | 'cover';
  zoomOnHover?: boolean;
  priority?: boolean;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  product,
  src,
  alt,
  className = '',
  containerClassName = '',
  aspectRatio = '4/3',
  fit = 'contain',
  zoomOnHover = true,
  priority = false,
}) => {
  const primarySrc = src || getProductImage(product);
  const [currentSrc, setCurrentSrc] = useState<string>(primarySrc);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [fallbackStep, setFallbackStep] = useState<number>(0);

  // Synchronize when incoming props change
  useEffect(() => {
    const nextSrc = src || getProductImage(product);
    setCurrentSrc(nextSrc);
    setStatus('loading');
    setFallbackStep(0);
  }, [src, product?.id, product?.image_url, product?.category, product?.title, product?.sku]);

  const handleLoad = () => {
    setStatus('loaded');
  };

  const handleError = () => {
    // Step 0 -> Step 1: Try locally bundled static category SVG asset (/images/products/*.svg)
    if (fallbackStep === 0) {
      const localAsset = getCategoryFallbackImage(product?.category, false);
      if (localAsset && localAsset !== currentSrc) {
        setFallbackStep(1);
        setCurrentSrc(localAsset);
        setStatus('loading');
        return;
      }
    }

    // Step 1 -> Step 2: Try inline Vector SVG Data URI for the specific category
    if (fallbackStep <= 1) {
      const inlineFallback = getCategoryFallbackImage(product?.category, true);
      if (inlineFallback && inlineFallback !== currentSrc) {
        setFallbackStep(2);
        setCurrentSrc(inlineFallback);
        setStatus('loading');
        return;
      }
    }

    // Step 2 -> Step 3: Try baseline Default SVG Data URI
    if (fallbackStep === 2) {
      const defaultInline = CATEGORY_SVG_FALLBACKS['Default'];
      if (defaultInline && defaultInline !== currentSrc) {
        setFallbackStep(3);
        setCurrentSrc(defaultInline);
        setStatus('loading');
        return;
      }
    }

    // Terminate to prevent infinite loops; fallback to robust JSX vector graphic
    setFallbackStep(4);
    setStatus('error');
  };

  const aspectClass =
    aspectRatio === '4/3'
      ? 'aspect-[4/3]'
      : aspectRatio === 'square'
      ? 'aspect-square'
      : aspectRatio === '16/9'
      ? 'aspect-video'
      : '';

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';
  const zoomClass = zoomOnHover ? 'group-hover:scale-105 transition-transform duration-300 ease-out' : '';

  const getCategoryIconComponent = (cat?: string) => {
    const c = (cat || '').toLowerCase();
    if (c.includes('scan') || c.includes('barcode') || c.includes('qr')) return <ScanLine className="w-10 h-10 text-indigo-500" />;
    if (c.includes('rfid')) return <Radio className="w-10 h-10 text-blue-500" />;
    if (c.includes('shelf') || c.includes('esl') || c.includes('label')) return <Tag className="w-10 h-10 text-emerald-500" />;
    if (c.includes('pos') || c.includes('point of sale') || c.includes('terminal')) return <Monitor className="w-10 h-10 text-violet-500" />;
    if (c.includes('scale') || c.includes('counting')) return <Scale className="w-10 h-10 text-amber-500" />;
    if (c.includes('printer') || c.includes('drawer')) return <Printer className="w-10 h-10 text-rose-500" />;
    if (c.includes('sensor') || c.includes('iot') || c.includes('environmental')) return <Wifi className="w-10 h-10 text-sky-500" />;
    if (c.includes('footfall') || c.includes('tracking')) return <Users className="w-10 h-10 text-teal-500" />;
    return <Package className="w-10 h-10 text-indigo-500" />;
  };

  return (
    <div
      className={`relative w-full overflow-hidden bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center ${aspectClass} ${containerClassName}`}
    >
      {/* Loading Shimmer Skeleton */}
      {status === 'loading' && (
        <div className="absolute inset-0 bg-gradient-to-r from-slate-100 dark:from-slate-800 via-slate-200/70 dark:via-slate-700 to-slate-100 dark:to-slate-800 animate-pulse pointer-events-none z-10" />
      )}

      {/* Actual Product / Hardware Image */}
      {status !== 'error' ? (
        <img
          src={currentSrc}
          alt={alt || product?.title || 'ShopSense Hardware Product'}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          className={`w-full h-full p-2 ${fitClass} ${zoomClass} transition-opacity duration-200 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${className}`}
        />
      ) : (
        /* Category-colored gradient + category Lucide icon branded fallback */
        <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-indigo-50/80 via-slate-50 to-blue-50/50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-850 select-none text-center">
          <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/80 shadow-xs mb-2">
            {getCategoryIconComponent(product?.category)}
          </div>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 line-clamp-1 px-2">
            {product?.category || 'Retail Technology'}
          </span>
          <span className="text-[9px] font-mono text-slate-400 mt-0.5">
            {product?.sku || 'ShopSense Certified Hardware'}
          </span>
        </div>
      )}
    </div>
  );
};
