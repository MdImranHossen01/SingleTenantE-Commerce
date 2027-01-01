/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Plus, Minus } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToCart, updateQuantity, isMatchingCartItem } from '@/store/slices/cartSlice';
import { toast } from 'sonner';
import { useSession } from 'next-auth/react';
import { ProductAdminMenu } from '@/components/admin/ProductAdminMenu';
import { fbEvent } from '@/lib/fpixel';
import { ttEvent } from '@/lib/tiktok';

interface ProductCardAsmiProps {
  product: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    salePrice?: number;
    images: string[];
    stock: number;
    categories?: any[];
    variants?: any[];
    sku?: string;
    isFreeDelivery?: boolean;
  };
  isFlashSale?: boolean;
  priority?: boolean;
  layout?: string;
}

function FlashCountdownBar() {
  const [timeLeft, setTimeLeft] = useState({ d: '00', h: '11', m: '45', s: '30' });

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);
      const diff = Math.max(0, endOfDay.getTime() - now.getTime());
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setTimeLeft({
        d: String(d).padStart(2, '0'),
        h: String(h).padStart(2, '0'),
        m: String(m).padStart(2, '0'),
        s: String(s).padStart(2, '0'),
      });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="absolute bottom-1.5 left-2 right-2 z-10 h-[28px] rounded-[6px] bg-secondary/95 text-secondary-foreground flex items-center justify-center gap-1.5 text-[11px] sm:text-[12px] font-bold tracking-wider shadow-sm">
      <span>{timeLeft.d}d</span>
      <span className="opacity-60">:</span>
      <span>{timeLeft.h}h</span>
      <span className="opacity-60">:</span>
      <span>{timeLeft.m}m</span>
      <span className="opacity-60">:</span>
      <span>{timeLeft.s}s</span>
    </div>
  );
}

export default function ProductCardAsmi({
  product: initialProduct,
  isFlashSale,
  priority,
}: ProductCardAsmiProps) {
  const dispatch = useAppDispatch();
  const { data: session } = useSession();
  const cartItems = useAppSelector((state) => state.cart.items);

  const firstVariant =
    initialProduct.variants && initialProduct.variants.length > 0
      ? initialProduct.variants[0]
      : null;

  const displayPrice =
    firstVariant && firstVariant.price !== undefined && firstVariant.price !== null
      ? Number(firstVariant.price)
      : Number(initialProduct.price ?? 0);

  const rawSale = firstVariant
    ? firstVariant.salePrice !== undefined && firstVariant.salePrice !== null
      ? Number(firstVariant.salePrice)
      : undefined
    : initialProduct.salePrice !== undefined && initialProduct.salePrice !== null
    ? Number(initialProduct.salePrice)
    : undefined;

  const hasDiscount = Boolean(rawSale !== undefined && rawSale > 0 && rawSale < displayPrice);
  const effectivePrice = hasDiscount && rawSale ? rawSale : displayPrice;
  const savings = hasDiscount && rawSale ? Math.round(displayPrice - rawSale) : 0;

  const stock = firstVariant?.stock ?? initialProduct.stock ?? 0;
  const isOutOfStock = stock <= 0;

  const primaryImage =
    firstVariant?.image ||
    firstVariant?.images?.[0] ||
    initialProduct.images?.[0] ||
    '/placeholder.png';

  const variantColor = firstVariant?.color || '';
  const variantSize = firstVariant?.size || '';

  const cartItem = cartItems.find((item) =>
    isMatchingCartItem(item, {
      productId: initialProduct._id,
      color: variantColor,
      size: variantSize,
    })
  );

  const handleAddToBag = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    dispatch(
      addToCart({
        productId: initialProduct._id,
        name: initialProduct.name,
        price: effectivePrice,
        basePrice: displayPrice,
        quantity: 1,
        image: primaryImage,
        color: variantColor || undefined,
        size: variantSize || undefined,
        isFreeDelivery: Boolean(initialProduct.isFreeDelivery),
      })
    );

    const payload = {
      content_name: initialProduct.name,
      content_category: initialProduct.categories?.[0]?.name || 'Uncategorized',
      content_ids: [initialProduct._id],
      content_type: 'product',
      value: effectivePrice,
      currency: 'BDT',
    };
    const trackingUser = {
      em: session?.user?.email || undefined,
      ph: (session?.user as any)?.phone || undefined,
      fn: session?.user?.name || undefined,
    };
    fbEvent('AddToCart', payload, trackingUser);
    ttEvent('AddToCart', payload, trackingUser);
    toast.success('Added to bag');
  };

  const handleDelta = (e: React.MouseEvent, delta: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (delta > 0 && cartItem && cartItem.quantity >= stock) {
      toast.error('Maximum stock reached');
      return;
    }
    dispatch(
      updateQuantity({
        productId: initialProduct._id,
        color: variantColor || undefined,
        size: variantSize || undefined,
        delta,
      })
    );
  };

  return (
    <div className="group relative flex flex-col h-full bg-card border border-border rounded-[10px] overflow-hidden hover:shadow-md hover:border-primary/40 transition-all duration-200">
      {/* Top-Left Notched Bookmark Discount Ribbon */}
      {hasDiscount && savings > 0 && (
        <div
          className="absolute top-0 left-2.5 z-10 w-[42px] bg-destructive text-destructive-foreground flex flex-col items-center justify-start pt-1.5 pb-3 leading-none shadow-sm"
          style={{
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
          }}
        >
          <span className="text-[11px] font-bold tracking-tight">৳{savings}</span>
          <span className="text-[9px] italic font-semibold mt-0.5">OFF</span>
        </div>
      )}

      {/* Admin 3-Dot Menu */}
      <ProductAdminMenu
        product={initialProduct}
        variant="card"
        className="absolute top-2 right-2 z-20"
      />

      {/* Media Area */}
      <Link
        href={`/product/${initialProduct.slug}`}
        prefetch={true}
        className="relative block w-full h-[148px] sm:h-[172px] bg-card shrink-0 overflow-hidden"
      >
        <Image
          src={primaryImage}
          alt={initialProduct.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          className="object-contain p-3 sm:p-3.5 transition-transform duration-300 group-hover:scale-105"
          priority={priority}
        />
        {isFlashSale && <FlashCountdownBar />}
      </Link>

      {/* Body */}
      <div className="px-2.5 sm:px-3 pt-1 pb-3 sm:pb-3.5 flex flex-col items-center text-center gap-1.5 flex-1">
        <span className="text-[11px] sm:text-[12px] italic text-muted-foreground leading-tight">
          Delivery 1–2 days
        </span>

        <Link
          href={`/product/${initialProduct.slug}`}
          prefetch={true}
          title={initialProduct.name}
          className="text-[13px] sm:text-[14px] font-medium leading-[1.35] text-foreground hover:text-primary transition-colors line-clamp-2 min-h-[36px] sm:min-h-[38px]"
        >
          {initialProduct.name}
        </Link>

        {/* Price Row: Old Price Left, Current Price Right */}
        <div className="flex items-baseline justify-center gap-1.5 mt-0.5">
          {hasDiscount && (
            <del className="text-[12px] sm:text-[14px] font-normal text-muted-foreground/80">
              {Math.round(displayPrice).toLocaleString()}৳
            </del>
          )}
          <span className="text-[16px] sm:text-[18px] font-bold leading-tight text-primary">
            {Math.round(effectivePrice).toLocaleString()}৳
          </span>
        </div>

        {/* Full-Width Pill CTA or Live Qty Stepper */}
        <div className="w-full mt-auto pt-1">
          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="w-full h-[36px] sm:h-[38px] rounded-full bg-border text-muted-foreground text-[12px] sm:text-[13px] font-semibold cursor-not-allowed"
            >
              Out of Stock
            </button>
          ) : cartItem ? (
            <div className="w-full h-[36px] sm:h-[38px] rounded-full bg-primary text-primary-foreground flex items-center justify-between px-1.5 shadow-sm">
              <button
                type="button"
                onClick={(e) => handleDelta(e, -1)}
                aria-label="Decrease quantity"
                className="h-7 w-7 rounded-full hover:bg-primary-foreground/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-[13px] font-bold">
                {cartItem.quantity} in bag
              </span>
              <button
                type="button"
                onClick={(e) => handleDelta(e, 1)}
                aria-label="Increase quantity"
                className="h-7 w-7 rounded-full hover:bg-primary-foreground/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAddToBag}
              className="w-full h-[36px] sm:h-[38px] rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] sm:text-[13px] font-semibold flex items-center justify-center gap-1 transition-all active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Add to Bag</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
