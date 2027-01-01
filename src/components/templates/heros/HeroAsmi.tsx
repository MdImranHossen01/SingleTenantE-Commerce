/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

interface Banner {
  _id?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  link?: string;
  primaryBtnText?: string;
  primaryBtnLink?: string;
}

interface HeroAsmiProps {
  banners: Banner[];
  onSlideChange?: (index: number) => void;
}

export default function HeroAsmi({ banners, onSlideChange }: HeroAsmiProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const slides = banners && banners.length > 0 ? banners : [
    {
      _id: 'default-asmi-1',
      title: 'Welcome Banner',
      image: '/placeholder.png',
      link: '/shop',
    },
  ];

  const autoplayRef = useRef(
    Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: true })
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, duration: 25, dragThreshold: 12 },
    [autoplayRef.current]
  );

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    const idx = emblaApi.selectedScrollSnap();
    setActiveIndex(idx);
    onSlideChange?.(idx);
  }, [emblaApi, onSlideChange]);

  useEffect(() => {
    if (!emblaApi) return;
    const t = setTimeout(onSelect, 0);
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      clearTimeout(t);
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <section className="w-full px-2.5 sm:px-4 pt-2.5 sm:pt-4 pb-2 bg-background">
      <div className="relative w-full aspect-[21/9] lg:aspect-[3/1] rounded-[6px] overflow-hidden bg-muted group">
        <div className="w-full h-full overflow-hidden touch-pan-y" ref={emblaRef}>
          <div className="flex h-full will-change-transform">
            {slides.map((slide, index) => {
              const href = slide.primaryBtnLink || slide.link || '/shop';
              return (
                <div key={slide._id || index} className="relative flex-[0_0_100%] min-w-0 h-full select-none">
                  <Link href={href} draggable={false} className="block relative w-full h-full">
                    <Image
                      src={slide.image || '/placeholder.png'}
                      alt={slide.title || 'Banner'}
                      fill
                      sizes="(max-width: 1024px) 100vw, calc(100vw - 250px)"
                      draggable={false}
                      className="object-cover object-center w-full h-full"
                      priority={index === 0}
                    />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Left/Right Circular Arrows (35x35px) */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-[35px] w-[35px] rounded-full bg-foreground/50 hover:bg-foreground/70 text-background flex items-center justify-center transition-all cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-[35px] w-[35px] rounded-full bg-foreground/50 hover:bg-foreground/70 text-background flex items-center justify-center transition-all cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Centered Pagination Dots */}
      {slides.length > 1 && (
        <div className="flex items-center justify-center gap-2 mt-2.5">
          {slides.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => emblaApi?.scrollTo(index)}
              aria-label={`Slide ${index + 1}`}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                activeIndex === index
                  ? 'w-5 bg-primary'
                  : 'w-2 bg-border hover:bg-muted-foreground/50'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
