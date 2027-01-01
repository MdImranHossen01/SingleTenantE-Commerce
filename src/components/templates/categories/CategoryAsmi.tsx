/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

interface CategoryAsmiProps {
  categories: any[];
}

export default function CategoryAsmi({ categories }: CategoryAsmiProps) {
  const autoplayRef = useRef(
    Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true })
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: categories.length > 8,
      align: 'start',
      dragFree: true,
    },
    categories.length > 8 ? [autoplayRef.current] : []
  );

  if (!categories || categories.length === 0) return null;

  return (
    <section className="w-full py-4 sm:py-6 px-2.5 sm:px-5 bg-background">
      <div className="relative">
        {/* Centered Asmi Heading */}
        <div className="text-center mb-4 sm:mb-5">
          <h2 className="text-[22px] sm:text-[32px] font-medium leading-[1.2] tracking-tight text-foreground">
            Categories
          </h2>
        </div>

        {/* Horizontal Carousel */}
        <div className="relative group">
          <div className="overflow-hidden touch-pan-y" ref={emblaRef}>
            <div className="flex gap-3 sm:gap-3.5 will-change-transform py-1">
              {categories.map((cat: any) => (
                <Link
                  key={cat._id}
                  href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="flex-[0_0_31%] sm:flex-[0_0_18%] md:flex-[0_0_14.5%] xl:flex-[0_0_11.5%] min-w-[104px] sm:min-w-[126px] flex flex-col items-center text-center group/cat"
                >
                  <div className="w-[104px] h-[104px] sm:w-[126px] sm:h-[126px] rounded-xl bg-card border border-border/80 shadow-sm group-hover/cat:border-primary/60 group-hover/cat:shadow-md transition-all duration-200 flex items-center justify-center p-3 overflow-hidden relative">
                    {cat.image ? (
                      <Image
                        src={cat.image}
                        alt={cat.name}
                        fill
                        sizes="130px"
                        className="object-contain p-2.5 transition-transform duration-300 group-hover/cat:scale-105"
                      />
                    ) : (
                      <Layers className="h-9 w-9 text-primary/60" />
                    )}
                  </div>
                  <span className="mt-2 text-[12px] sm:text-[13px] font-medium leading-[1.3] text-foreground group-hover/cat:text-primary transition-colors line-clamp-2 px-1">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Desktop Carousel Arrows */}
          {categories.length > 6 && (
            <>
              <button
                type="button"
                onClick={() => emblaApi?.scrollPrev()}
                aria-label="Previous categories"
                className="hidden md:flex absolute -left-2 top-[54px] z-10 h-8 w-8 rounded-full bg-card border border-border shadow-md items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer opacity-0 group-hover:opacity-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => emblaApi?.scrollNext()}
                aria-label="Next categories"
                className="hidden md:flex absolute -right-2 top-[54px] z-10 h-8 w-8 rounded-full bg-card border border-border shadow-md items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer opacity-0 group-hover:opacity-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
