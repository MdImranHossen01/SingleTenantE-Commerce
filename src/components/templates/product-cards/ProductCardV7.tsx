/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { Plus, Heart, Search, Share2 } from 'lucide-react';
import { RatingStars } from '@/components/ui/rating-stars';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToCart, isMatchingCartItem } from '@/store/slices/cartSlice';
import { toggleWishlist } from '@/store/slices/wishlistSlice';
import { toast } from 'sonner';
import { fbEvent } from '@/lib/fpixel';
import { ttEvent } from '@/lib/tiktok';
import { ProductAdminMenu } from '@/components/admin/ProductAdminMenu';
import { QuickViewModal } from './QuickViewModal';
import ShareDialog from '@/components/storefront/ShareDialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface ProductCardProps {
  product: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    salePrice?: number;
    images: string[];
    isFeatured?: boolean;
    isNewArrival?: boolean;
    stock: number;
    categories?: any[];
    variants?: any[];
    ratings?: number;
    numReviews?: number;
    sku?: string;
  };
  isFlashSale?: boolean;
}

export default function ProductCardV7({ product: initialProduct, isFlashSale }: ProductCardProps) {
  const dispatch = useAppDispatch();
  const cartItems = useAppSelector((state) => state.cart.items);
  const { data: session, status } = useSession();
  const wishlist = useAppSelector((state) => state.wishlist.items);
  const isInWishlist = wishlist.includes(initialProduct._id);

  const hasVariants = Boolean(initialProduct.variants && initialProduct.variants.length > 0);
  const firstVariant = hasVariants ? initialProduct.variants![0] : null;

  const displayPrice =
    firstVariant && firstVariant.price !== undefined && firstVariant.price !== null
      ? Number(firstVariant.price)
      : Number(initialProduct.price ?? (initialProduct as any).retailPrice ?? 0);

  const rawSale = firstVariant
    ? firstVariant.salePrice !== undefined && firstVariant.salePrice !== null
      ? Number(firstVariant.salePrice)
      : undefined
    : initialProduct.salePrice !== undefined && initialProduct.salePrice !== null
    ? Number(initialProduct.salePrice)
    : undefined;

  const hasDiscount = Boolean(rawSale !== undefined && rawSale > 0 && rawSale < displayPrice);
  const displaySalePrice = hasDiscount ? rawSale : undefined;

  const product = {
    ...initialProduct,
    price: isNaN(displayPrice) ? 0 : displayPrice,
    salePrice: displaySalePrice,
    stock: firstVariant?.stock ?? initialProduct.stock ?? 0,
    sku: firstVariant?.sku ?? initialProduct.sku,
    images: firstVariant?.image
      ? [
          firstVariant.image,
          ...(initialProduct.images || []).filter((img: string) => img !== firstVariant.image),
        ]
      : initialProduct.images || [],
  };

  const [showQuickViewModal, setShowQuickViewModal] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);

  const discount =
    hasDiscount && product.salePrice
      ? Math.round(((product.price - product.salePrice) / product.price) * 100)
      : 0;

  const handleAddToCartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasVariants) {
      setShowQuickViewModal(true);
    } else {
      executeAddToCart();
    }
  };

  const executeAddToCart = () => {
    if (cartItems.some((item) => isMatchingCartItem(item, { productId: product._id }))) {
      toast.info('Already in cart! You can adjust quantity from the cart.');
      return;
    }
    dispatch(
      addToCart({
        productId: product._id,
        name: product.name,
        price: product.salePrice ?? product.price,
        basePrice: product.price,
        quantity: 1,
        image: product.images?.[0],
      })
    );

    const addToCartPayload = {
      content_name: product.name,
      content_category: product.categories?.[0]?.name || 'Uncategorized',
      content_ids: [product._id],
      content_type: 'product',
      value: product.salePrice || product.price,
      currency: 'BDT',
      quantity: 1,
    };
    const trackingUser = {
      em: session?.user?.email || undefined,
      ph: (session?.user as any)?.phone || undefined,
      fn: session?.user?.name || undefined,
    };
    fbEvent('AddToCart', addToCartPayload, trackingUser);
    ttEvent('AddToCart', addToCartPayload, trackingUser);

    toast.success(`${product.name} added to cart`);
  };

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (status === 'unauthenticated') {
      toast.error('Please login to save to wishlist');
      return;
    }

    dispatch(toggleWishlist(product._id));
    const willBeInWishlist = !isInWishlist;

    if (willBeInWishlist) {
      const addToWishlistPayload = {
        content_name: product.name,
        content_category: product.categories?.[0]?.name || 'Uncategorized',
        content_ids: [product._id],
        content_type: 'product',
        value: product.salePrice || product.price,
        currency: 'BDT',
      };
      const trackingUser = {
        em: session?.user?.email || undefined,
        ph: (session?.user as any)?.phone || undefined,
        fn: session?.user?.name || undefined,
      };
      fbEvent('AddToWishlist', addToWishlistPayload, trackingUser);
      ttEvent('AddToWishlist', addToWishlistPayload, trackingUser);
    }

    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product._id }),
      });

      if (!res.ok) {
        throw new Error('Server error updating wishlist');
      }

      toast.success(willBeInWishlist ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err) {
      console.error('Wishlist error:', err);
      dispatch(toggleWishlist(product._id));
      toast.error('Failed to sync wishlist. Please try again.');
    }
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowQuickViewModal(true);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowShareDialog(true);
  };

  return (
    <div
      className="group relative h-full flex flex-col bg-background border border-border transition-all duration-300 hover:border-primary"
      data-aos="fade-up"
    >
      {/* Visual Container */}
      <div className="relative aspect-square overflow-hidden bg-muted/30 border-b border-border/60">
        <Link prefetch={true} href={`/product/${product.slug}`} className="relative block h-full w-full">
          <Image
            src={product.images?.[0] || '/placeholder.png'}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          {discount > 0 && (
            <div className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded shadow-sm uppercase tracking-tight">
              -{discount}%
            </div>
          )}
          {isFlashSale && (
            <div className="bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded shadow-sm uppercase tracking-tight animate-pulse">
              Flash Sale
            </div>
          )}
        </div>

        {/* Action Sidebar */}
        <div className="absolute top-0 right-0 h-full hidden md:flex flex-col border-l border-border/60 translate-x-full group-hover:translate-x-0 transition-transform duration-300 bg-background/85 backdrop-blur-md">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={handleFavorite}
                  className="flex-1 px-3 hover:text-primary transition-colors border-b border-border/60 cursor-pointer"
                >
                  <Heart className={`h-5 w-5 ${isInWishlist ? 'fill-primary text-primary' : ''}`} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>{isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={handleQuickView}
                  className="flex-1 px-3 hover:text-primary transition-colors border-b border-border/60 cursor-pointer"
                >
                  <Search className="h-5 w-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>Quick View</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="flex-1 px-3 hover:text-primary transition-colors cursor-pointer"
                  onClick={handleShare}
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>Share Product</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Admin Quick Action Menu */}
        <ProductAdminMenu
          product={product}
          variant="card"
          className="absolute bottom-2.5 right-2.5 md:group-hover:right-12 transition-all duration-300 z-30"
        />
      </div>

      {/* Content Section */}
      <div className="px-1.5 py-2 md:px-2.5 md:py-3 flex-1 flex flex-col gap-1.5 md:gap-2.5">
        <div className="space-y-1">
          {(product.isNewArrival || product.isFeatured) && (
            <div className="flex items-center gap-2 text-[9px] md:text-[10px] font-semibold tracking-wide uppercase">
              {product.isNewArrival && <span className="text-primary">New Arrival</span>}
              {product.isFeatured && <span className="text-primary">Featured</span>}
            </div>
          )}
          <Link prefetch={true} href={`/product/${product.slug}`} className="block">
            <h3 className="text-[11px] md:text-[13px] font-semibold leading-snug tracking-tight line-clamp-2 min-h-[2.5em] group-hover:text-primary transition-colors">
              {product.name}
            </h3>
          </Link>
          {(product.numReviews || 0) > 0 && (
            <div
              className="flex items-center gap-1.5 mt-1"
              aria-label={`${product.ratings || 0} out of 5 stars, ${product.numReviews || 0} reviews`}
            >
              <RatingStars rating={product.ratings || 0} starClassName="h-2.5 w-2.5" />
              <span className="text-[10px] text-muted-foreground font-semibold">({product.numReviews})</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-1 mt-auto">
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1.5 md:gap-2 flex-wrap">
              <span className="text-base md:text-xl font-black text-primary">
                ৳{Math.round(hasDiscount && product.salePrice ? product.salePrice : product.price || 0).toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-[11px] md:text-xs text-muted-foreground line-through opacity-60">
                  ৳{Math.round(product.price ?? 0).toLocaleString()}
                </span>
              )}
            </div>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  className="rounded-md md:rounded-lg h-7 w-7 md:h-10 md:w-10 shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-sm"
                  onClick={handleAddToCartClick}
                  disabled={product.stock === 0}
                >
                  <Plus className="h-3.5 w-3.5 md:h-5 md:w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Add to cart</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <QuickViewModal
        product={initialProduct}
        isOpen={showQuickViewModal}
        onClose={() => setShowQuickViewModal(false)}
      />

      <ShareDialog
        isOpen={showShareDialog}
        onOpenChange={setShowShareDialog}
        title={product.name}
        url={`/product/${product.slug}`}
      />
    </div>
  );
}
