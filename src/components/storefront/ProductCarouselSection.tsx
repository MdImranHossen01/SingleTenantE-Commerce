/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductCard } from '@/components/storefront/ProductCard';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { useLanguage } from '@/contexts/LanguageContext';

interface ProductCarouselSectionProps {
  title: string;
  description?: string;
  products: any[];
  viewAllLink: string;
  isFlashSale?: boolean;
  saleEndTimestamp?: number | string;
  bgColor?: string;
  cardStyle?: string;
  layout?: string;
}

export function ProductCarouselSection({
  title,
  description,
  products,
  viewAllLink,
  isFlashSale = false,
  bgColor = "bg-background",
  cardStyle = 'v1',
  layout
}: ProductCarouselSectionProps) {
  const { t } = useLanguage();

  // Stable Autoplay plugin ref so Embla never reInits on re-renders
  const autoplayRef = useRef(
    Autoplay({ delay: 3000, stopOnInteraction: false, stopOnMouseEnter: true })
  );

  // Initialize Embla Carousel with Autoplay
  const [emblaRef] = useEmblaCarousel(
    {
      loop: true,
      align: 'start',
      slidesToScroll: 1,
      dragFree: false,
      dragThreshold: 15,
    },
    [autoplayRef.current]
  );

  if (!products || products.length === 0) return null;

  return (
    <section className={`py-4 md:py-6 ${bgColor} overflow-hidden`}>
      <div className="px-[2px] md:px-4">

        {/* Header */}
        <div className="flex flex-row items-center justify-between mb-3 md:mb-5 px-1 md:px-0 gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg md:text-2xl font-bold tracking-tight text-foreground">
                {t(`store.home.${title.toLowerCase().replace(/ /g, '_')}`) || title}
              </h2>
              {isFlashSale && (
                <Badge variant="default" className="hidden sm:flex bg-primary text-primary-foreground animate-pulse border-none rounded-full items-center gap-1.5 px-2.5 py-0.5 text-[10px]">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  LIVE
                </Badge>
              )}
            </div>

          </div>

          <Button asChild size="sm" variant="default" className="rounded-full h-7 md:h-8 px-3 md:px-4 text-[11px] md:text-xs font-semibold group shrink-0">
            <Link href={viewAllLink}>
              {t('store.home.view_all') || 'View All'}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>

        {/* Embla Carousel Viewport */}
        <div className="relative -mx-[2px] md:-mx-2">
          <div className="overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y" ref={emblaRef}>
            <div className="flex will-change-transform">
              {products.map((product) => (
                <div
                  key={product._id}
                  className="flex-[0_0_42%] min-w-0 px-[2px] md:flex-[0_0_33.33%] lg:flex-[0_0_25%] md:px-2"
                >
                  <ProductCard product={product} isFlashSale={isFlashSale} style={cardStyle} layout={layout} />
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}

