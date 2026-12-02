import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Heart, Check, AlertCircle } from 'lucide-react';
import type { Product } from '../types';
import { useCart } from '../context/CartContext';
import { ProductImage } from './ProductImage';
import { useToast } from './ui/Toast';
import { formatINR } from '../utils/formatters';

interface ProductCardProps {
  product: Product;
  onWishlistToggle?: (productId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onWishlistToggle }) => {
  const { addToCart } = useCart();
  const { toast } = useToast();
  const [added, setAdded] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = product.stock_quantity > 0 && product.stock_quantity <= (product.reorder_level ?? 15);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isOutOfStock) {
      addToCart(product, 1);
      setAdded(true);
      toast.success(`Added 1x ${product.title} to your procurement cart.`, 'Item Added');
      setTimeout(() => setAdded(false), 1600);
    }
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsWishlisted(!isWishlisted);
    if (!isWishlisted) {
      toast.info(`Saved ${product.title} to your wishlist.`);
    }
    if (onWishlistToggle) {
      onWishlistToggle(product.id);
    }
  };

  // Verified B2B unit price from backend
  const numericPrice = typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col h-full group overflow-hidden">
      {/* 4:3 Image Stage */}
      <Link
        to={`/products/${product.id}`}
        className="relative block w-full bg-slate-50 dark:bg-slate-850/60 border-b border-slate-100 dark:border-slate-800 overflow-hidden"
      >
        <ProductImage
          product={product}
          aspectRatio="4/3"
          fit="contain"
          containerClassName="p-3"
          zoomOnHover={true}
        />

        {/* Stock Badge */}
        <span
          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold backdrop-blur-md shadow-xs ${
            isOutOfStock
              ? 'bg-rose-50/95 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800'
              : isLowStock
              ? 'bg-amber-50/95 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800'
              : 'bg-emerald-50/95 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
          }`}
        >
          {isOutOfStock ? 'Out of Stock' : isLowStock ? `Low: ${product.stock_quantity} left` : 'In Stock'}
        </span>

        {/* Wishlist Heart Button */}
        <button
          onClick={handleWishlistClick}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 backdrop-blur-md ${
            isWishlisted
              ? 'bg-rose-50 text-rose-600 shadow-xs scale-110'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-400 hover:text-rose-500 hover:bg-white dark:hover:bg-slate-800 shadow-2xs'
          }`}
          aria-label="Save to Wishlist"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        {/* SKU mono badge overlay */}
        {product.sku && (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/70 text-slate-200 text-[10px] font-mono backdrop-blur-xs">
            {product.sku}
          </span>
        )}
      </Link>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Vendor store name & category */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 mb-1.5">
            <span className="truncate max-w-[150px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
              {product.store_name || 'Verified B2B Vendor'}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 truncate max-w-[120px]">
              {product.category}
            </span>
          </div>

          {/* 2-Line Clamped Title */}
          <Link
            to={`/products/${product.id}`}
            className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-snug line-clamp-2 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors mb-2 block"
            title={product.title}
          >
            {product.title}
          </Link>

          {/* Verified Procurement Metadata */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-3">
            <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              {product.sku || 'B2B SKU'}
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">GST Invoiced</span>
          </div>
        </div>

        {/* Price & Quick-Add Action Footer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tracking-tight leading-none">
              {formatINR(numericPrice)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
              {product.stock_quantity} units available
            </div>
          </div>

          <button
            onClick={handleQuickAdd}
            disabled={isOutOfStock}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 shadow-xs ${
              isOutOfStock
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                : added
                ? 'bg-emerald-600 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95'
            }`}
          >
            {isOutOfStock ? (
              <>
                <AlertCircle className="w-3.5 h-3.5" />
                <span>OOS</span>
              </>
            ) : added ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Quick Add</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
