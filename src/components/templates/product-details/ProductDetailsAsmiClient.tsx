/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Plus, Minus, ChevronDown, ChevronUp, ZoomIn, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToCart, updateQuantity, isMatchingCartItem } from '@/store/slices/cartSlice';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { fbEvent } from '@/lib/fpixel';
import { ttEvent } from '@/lib/tiktok';

interface ProductDetailsAsmiClientProps {
  product: any;
  descriptionHtml: string;
}

export default function ProductDetailsAsmiClient({
  product,
  descriptionHtml,
}: ProductDetailsAsmiClientProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { data: session } = useSession();
  const cartItems = useAppSelector((state) => state.cart.items);

  const variants = useMemo(
    () => (Array.isArray(product.variants) ? product.variants : []),
    [product.variants]
  );
  const hasVariants = variants.length > 0;
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const activeVariant = hasVariants ? variants[selectedVariantIdx] || variants[0] : null;

  // Build gallery images
  const galleryImages = useMemo(() => {
    const set = new Set<string>();
    if (activeVariant?.image) set.add(activeVariant.image);
    if (Array.isArray(activeVariant?.images)) {
      activeVariant.images.forEach((img: string) => img && set.add(img));
    }
    if (Array.isArray(product.images)) {
      product.images.forEach((img: string) => img && set.add(img));
    }
    const list = Array.from(set);
    return list.length > 0 ? list : ['/placeholder.png'];
  }, [product.images, activeVariant]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [selectedVariantIdx]);

  const displayPrice =
    activeVariant && activeVariant.price !== undefined && activeVariant.price !== null
      ? Number(activeVariant.price)
      : Number(product.price ?? 0);

  const rawSale = activeVariant
    ? activeVariant.salePrice !== undefined && activeVariant.salePrice !== null
      ? Number(activeVariant.salePrice)
      : undefined
    : product.salePrice !== undefined && product.salePrice !== null
    ? Number(product.salePrice)
    : undefined;

  const hasDiscount = Boolean(rawSale !== undefined && rawSale > 0 && rawSale < displayPrice);
  const effectivePrice = hasDiscount && rawSale ? rawSale : displayPrice;
  const discountPct =
    hasDiscount && displayPrice > 0
      ? Math.round(((displayPrice - effectivePrice) / displayPrice) * 100)
      : 0;

  const stock = activeVariant?.stock ?? product.stock ?? 0;
  const isOutOfStock = stock <= 0;
  const sku = activeVariant?.sku || product.sku || product._id?.slice(-8).toUpperCase();

  const variantColor = activeVariant?.color || '';
  const variantSize = activeVariant?.size || '';

  const cartItem = cartItems.find((item) =>
    isMatchingCartItem(item, {
      productId: product._id,
      color: variantColor,
      size: variantSize,
    })
  );

  // Track ViewContent strictly once per product._id (prevents duplicate CAPI API calls on variant click)
  const trackedProductIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!product?._id || trackedProductIdRef.current === String(product._id)) return;
    trackedProductIdRef.current = String(product._id);
    const payload = {
      content_name: product.name,
      content_category: product.categories?.[0]?.name || 'Uncategorized',
      content_ids: [product._id],
      content_type: 'product',
      value: effectivePrice,
      currency: 'BDT',
    };
    fbEvent('ViewContent', payload);
    ttEvent('ViewContent', payload);
  }, [product._id, product.name, product.categories, effectivePrice]);

  const handleAddToBag = () => {
    if (isOutOfStock) return;
    dispatch(
      addToCart({
        productId: product._id,
        name: product.name,
        price: effectivePrice,
        basePrice: displayPrice,
        quantity: 1,
        image: galleryImages[0],
        color: variantColor || undefined,
        size: variantSize || undefined,
        isFreeDelivery: Boolean(product.isFreeDelivery),
      })
    );

    const payload = {
      content_name: product.name,
      content_category: product.categories?.[0]?.name || 'Uncategorized',
      content_ids: [product._id],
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

  const handleDelta = (delta: number) => {
    if (delta > 0 && cartItem && cartItem.quantity >= stock) {
      toast.error('Maximum stock reached');
      return;
    }
    dispatch(
      updateQuantity({
        productId: product._id,
        color: variantColor || undefined,
        size: variantSize || undefined,
        delta,
      })
    );
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    if (!cartItem) {
      handleAddToBag();
    }
    router.push('/checkout');
  };

  const currentMainImage = galleryImages[activeImageIdx] || galleryImages[0];

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Image Gallery Card */}
        <div className="bg-card border border-border rounded-[14px] p-2 sm:p-3">
          <div
            onClick={() => setIsZoomOpen(true)}
            className="relative w-full aspect-square sm:aspect-[5/5.4] max-h-[600px] bg-card rounded-[10px] overflow-hidden cursor-zoom-in group"
          >
            <Image
              src={currentMainImage}
              alt={product.name}
              fill
              sizes="(max-width: 1024px) 100vw, 45vw"
              priority
              className="object-contain p-3 sm:p-5 transition-transform duration-300 group-hover:scale-105"
            />
            <span className="absolute bottom-3 right-3 h-8 w-8 rounded-full bg-card/90 border border-border text-muted-foreground flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
              <ZoomIn className="h-4 w-4" />
            </span>
          </div>

          {/* Horizontal Thumbnail Strip */}
          {galleryImages.length > 1 && (
            <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`relative h-16 w-16 sm:h-[72px] sm:w-[72px] rounded-lg border-2 overflow-hidden bg-card shrink-0 cursor-pointer transition-all ${
                    activeImageIdx === idx
                      ? 'border-primary shadow-sm'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <Image
                    src={img}
                    alt={`${product.name} ${idx + 1}`}
                    fill
                    sizes="72px"
                    className="object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Buy Box + Meta Pills + Collapsible Description Card */}
        <div className="flex flex-col">
          {/* Title */}
          <h1 className="text-[20px] sm:text-[28px] font-bold leading-[1.3] text-foreground mb-3">
            {product.name}
          </h1>

          {/* Price & Discount Row */}
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="text-[26px] sm:text-[34px] font-bold leading-[1.1] text-primary">
              {Math.round(effectivePrice).toLocaleString()} ৳
            </span>
            {hasDiscount && (
              <>
                <del className="text-[15px] sm:text-[17px] font-medium text-muted-foreground">
                  {Math.round(displayPrice).toLocaleString()} ৳
                </del>
                {discountPct > 0 && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-bold bg-accent text-primary border border-primary">
                    {discountPct}% OFF
                  </span>
                )}
              </>
            )}
          </div>

          {/* Variant Pills (if product has variants) */}
          {hasVariants && (
            <div className="mb-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Select Option
              </p>
              <div className="flex flex-wrap gap-2">
                {variants.map((v: any, idx: number) => {
                  const label = [v.color, v.size].filter(Boolean).join(' / ') || `Option ${idx + 1}`;
                  const isSelected = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v._id || idx}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                          : 'bg-card text-foreground border-border hover:border-primary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary Action Buttons (+ Add to Bag / Stepper + Order Now) */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {isOutOfStock ? (
              <button
                type="button"
                disabled
                className="w-full sm:w-[240px] h-[42px] rounded-full bg-border text-muted-foreground text-[14px] font-semibold cursor-not-allowed"
              >
                Out of Stock
              </button>
            ) : cartItem ? (
              <div className="w-full sm:w-[240px] h-[42px] rounded-full bg-primary text-primary-foreground flex items-center justify-between px-2 shadow-sm">
                <button
                  type="button"
                  onClick={() => handleDelta(-1)}
                  aria-label="Decrease quantity"
                  className="h-8 w-8 rounded-full hover:bg-primary-foreground/20 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-[14px] font-bold">
                  {cartItem.quantity} in bag
                </span>
                <button
                  type="button"
                  onClick={() => handleDelta(1)}
                  aria-label="Increase quantity"
                  className="h-8 w-8 rounded-full hover:bg-primary-foreground/20 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToBag}
                className="w-full sm:w-[240px] h-[42px] rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-[14px] font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-sm"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Add to Bag</span>
              </button>
            )}

            {!isOutOfStock && (
              <button
                type="button"
                onClick={handleBuyNow}
                className="w-full sm:w-auto h-[42px] px-6 rounded-full border border-primary text-primary hover:bg-primary hover:text-primary-foreground text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Order Now
              </button>
            )}
          </div>

          {/* Side-by-Side Meta Info Pills (AVAILABILITY & SKU) */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <div className="min-w-[130px] rounded-[10px] bg-muted border border-border px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none mb-1">
                AVAILABILITY
              </p>
              <p
                className={`text-[13.5px] font-semibold leading-tight ${
                  isOutOfStock ? 'text-destructive' : 'text-primary'
                }`}
              >
                {isOutOfStock ? 'Out of Stock' : 'In Stock'}
              </p>
            </div>

            {sku && (
              <div className="min-w-[130px] rounded-[10px] bg-muted border border-border px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none mb-1">
                  SKU
                </p>
                <p className="text-[13.5px] font-semibold text-foreground leading-tight">
                  {sku}
                </p>
              </div>
            )}
          </div>

          {/* Attributes (if any) */}
          {Array.isArray(product.attributes) && product.attributes.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {product.attributes.map((attr: any, idx: number) => (
                <div
                  key={idx}
                  className="rounded-[10px] bg-muted border border-border px-3 py-1.5 text-[12.5px]"
                >
                  <span className="text-muted-foreground font-medium">{attr.name}: </span>
                  <span className="text-foreground font-semibold">{attr.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible Product Description Card (Directly in Right Column like AsmiShop) */}
          {descriptionHtml && (
            <div className="mt-4 bg-card border border-border rounded-[14px] p-4 sm:p-[18px]">
              <div className="mb-3">
                <h2 className="text-[17px] font-bold text-foreground">
                  Product Description
                </h2>
                <span className="block w-12 h-[3px] rounded-full bg-primary mt-1.5" />
              </div>

              <div className="relative">
                <div
                  className={`prose prose-sm max-w-none text-[15px] leading-[1.75] text-foreground overflow-hidden transition-all duration-300 ${
                    isDescExpanded ? 'max-h-[4000px]' : 'max-h-[200px]'
                  }`}
                  dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                />
                {!isDescExpanded && (
                  <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-card to-transparent" />
                )}
              </div>

              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setIsDescExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary text-primary hover:bg-primary hover:text-primary-foreground px-[18px] py-[7px] text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  <span>{isDescExpanded ? 'Show Less' : 'Read More'}</span>
                  {isDescExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Image Zoom Modal */}
      {isZoomOpen && (
        <div
          className="fixed inset-0 z-[200] bg-foreground/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-card text-foreground flex items-center justify-center shadow-lg cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="relative w-full max-w-3xl aspect-square bg-card rounded-2xl overflow-hidden p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={currentMainImage}
              alt={product.name}
              fill
              sizes="90vw"
              className="object-contain p-4"
            />
          </div>
        </div>
      )}
    </>
  );
}
