/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';

interface AsmiProductCarouselProps {
  products: any[];
  cardStyle?: string;
  isFlashSale?: boolean;
  autoplayDelay?: number;
}

export function AsmiProductCarousel({
  products,
  cardStyle = 'asmi',
  isFlashSale = false,
  autoplayDelay = 3500,
}: AsmiProductCarouselProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [snapCount, setSnapCount] = useState(0);

  const autoplayRef = useRef(
    Autoplay({
      delay: autoplayDelay,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: products.length > 5,
      align: 'start',
      slidesToScroll: 1,
      dragFree: false,
      containScroll: 'trimSnaps',
    },
    products.length > 2 ? [autoplayRef.current] : []
  );

  const onSync = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
    setSnapCount(emblaApi.scrollSnapList().length);
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const t = setTimeout(onSync, 0);
    emblaApi.on('select', onSync);
    emblaApi.on('reInit', onSync);
    return () => {
      clearTimeout(t);
      emblaApi.off('select', onSync);
      emblaApi.off('reInit', onSync);
    };
  }, [emblaApi, onSync]);

  // Reset to first slide when products array changes (e.g. tab switch)
  useEffect(() => {
    if (emblaApi) {
      emblaApi.reInit();
      emblaApi.scrollTo(0, true);
    }
  }, [products, emblaApi]);

  if (!products || products.length === 0) return null;

  // Group dots cleanly so there are 3-6 dots like AsmiShop's Slick slider
  const maxDots = Math.min(snapCount, 5);
  const activeDot =
    snapCount <= maxDots
      ? selectedIndex
      : Math.min(
          maxDots - 1,
          Math.floor((selectedIndex / Math.max(1, snapCount - 1)) * (maxDots - 1) + 0.001)
        );

  const handleDotClick = (dotIdx: number) => {
    if (!emblaApi || snapCount <= 1) return;
    const targetSnap =
      snapCount <= maxDots
        ? dotIdx
        : Math.round((dotIdx / Math.max(1, maxDots - 1)) * (snapCount - 1));
    emblaApi.scrollTo(targetSnap);
  };

  return (
    <div className="relative group/asmi-slider">
      <div className="overflow-hidden -mx-1.5 sm:-mx-2 touch-pan-y" ref={emblaRef}>
        <div className="flex will-change-transform py-1">
          {products.map((product: any) => (
            <div
              key={product._id}
              className="flex-[0_0_50%] sm:flex-[0_0_33.333%] md:flex-[0_0_25%] xl:flex-[0_0_20%] min-w-0 px-1.5 sm:px-2"
            >
              <ProductCard
                product={product}
                isFlashSale={isFlashSale}
                style={cardStyle}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Subtle Hover Navigation Arrows on Desktop */}
      {snapCount > 1 && (
        <>
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            aria-label="Previous products"
            className="hidden md:flex absolute -left-2.5 top-[42%] -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-card/95 border border-border shadow-md items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all opacity-0 group-hover/asmi-slider:opacity-100 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            aria-label="Next products"
            className="hidden md:flex absolute -right-2.5 top-[42%] -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-card/95 border border-border shadow-md items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all opacity-0 group-hover/asmi-slider:opacity-100 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      )}

      {/* Centered Circular Pagination Dots (AsmiShop Slick Style) */}
      {maxDots > 1 && (
        <div className="flex items-center justify-center gap-2.5 mt-4">
          {Array.from({ length: maxDots }).map((_, idx) => {
            const isActive = idx === activeDot;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleDotClick(idx)}
                aria-label={`Slide group ${idx + 1}`}
                className={`h-3 w-3 rounded-full transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-primary scale-110'
                    : 'bg-destructive/20 hover:bg-primary/40'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
