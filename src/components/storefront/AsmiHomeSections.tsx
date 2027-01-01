/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AsmiProductCarousel } from '@/components/storefront/AsmiProductCarousel';

interface CategoryRow {
  category: any;
  products: any[];
}

interface AsmiHomeSectionsProps {
  flashSale: any[];
  featuredProducts: any[];
  newArrivals: any[];
  trending: any[];
  categoryRows: CategoryRow[];
  brands: any[];
  cardStyle?: string;
}

export function AsmiHomeSections({
  flashSale,
  featuredProducts,
  newArrivals,
  trending,
  categoryRows,
  brands,
  cardStyle = 'asmi',
}: AsmiHomeSectionsProps) {
  const [exploreTab, setExploreTab] = useState<'new' | 'trending' | 'popular'>('new');

  const exploreProducts =
    exploreTab === 'new'
      ? newArrivals
      : exploreTab === 'trending'
      ? trending
      : featuredProducts.length > 0
      ? featuredProducts
      : newArrivals;

  const bestSelling = trending.length > 0 ? trending : featuredProducts;

  return (
    <div className="w-full space-y-6 pb-4">
      {/* 1. Exclusive Deals */}
      {flashSale.length > 0 && (
        <section className="px-2.5 sm:px-5 py-3 bg-background">
          <div className="text-center mb-4">
            <h2 className="text-[22px] sm:text-[32px] font-medium leading-[1.2] text-foreground">
              Exclusive Deals
            </h2>
            <div className="mt-3 inline-flex items-center rounded-full bg-accent p-[5px]">
              <span className="px-5 py-2 rounded-full bg-primary text-primary-foreground text-[13px] sm:text-[15px] font-semibold uppercase tracking-wide shadow-md shadow-primary/30">
                EXCLUSIVE OFFER
              </span>
            </div>
          </div>

          <AsmiProductCarousel
            products={flashSale}
            cardStyle={cardStyle}
            isFlashSale={true}
            autoplayDelay={3500}
          />
        </section>
      )}

      {/* 2. Today's Featured Products */}
      {featuredProducts.length > 0 && (
        <section className="px-2.5 sm:px-5 py-3 bg-card">
          <div className="text-center mb-5">
            <h2 className="text-[22px] sm:text-[32px] font-medium leading-[1.2] text-foreground">
              Today&apos;s Featured Products
            </h2>
          </div>

          <AsmiProductCarousel
            products={featuredProducts}
            cardStyle={cardStyle}
            autoplayDelay={3800}
          />
        </section>
      )}

      {/* 3. Explore Our Products (3-Tab Pill Switcher: NEW ARRIVAL / TRENDING / POPULAR) */}
      {(newArrivals.length > 0 || trending.length > 0 || featuredProducts.length > 0) && (
        <section className="px-2.5 sm:px-5 py-3 bg-background">
          <div className="text-center mb-5">
            <h2 className="text-[22px] sm:text-[32px] font-medium leading-[1.2] text-foreground">
              Explore Our Products
            </h2>

            <div className="mt-3.5 inline-flex flex-wrap items-center justify-center rounded-full bg-accent p-[5px] gap-1">
              {[
                { key: 'new' as const, label: 'NEW ARRIVAL' },
                { key: 'trending' as const, label: 'TRENDING' },
                { key: 'popular' as const, label: 'POPULAR' },
              ].map((tab) => {
                const active = exploreTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setExploreTab(tab.key)}
                    className={`h-[38px] sm:h-[44px] px-4 sm:px-[22px] rounded-full text-[13px] sm:text-[15px] font-medium uppercase tracking-wide transition-all cursor-pointer ${
                      active
                        ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30'
                        : 'text-foreground hover:text-primary bg-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AsmiProductCarousel
            products={exploreProducts}
            cardStyle={cardStyle}
            autoplayDelay={4000}
          />
        </section>
      )}

      {/* 4. Category Product Rows (Centered Bold Title + Right-Aligned Pill View All + Sliding Carousel) */}
      {categoryRows.map(({ category, products }) => (
        <section key={category._id} className="px-2.5 sm:px-5 py-3 bg-card">
          <div className="relative flex items-center justify-between sm:justify-center mb-4 pb-1">
            <h2 className="text-[20px] sm:text-[30px] font-bold leading-[1.2] text-foreground">
              {category.name}
            </h2>
            <Link
              href={`/shop?category=${encodeURIComponent(category.slug)}`}
              className="sm:absolute sm:right-0 inline-flex items-center justify-center rounded-full border border-primary text-primary hover:bg-primary hover:text-primary-foreground px-4 py-[6px] text-[12px] sm:text-[13px] font-semibold transition-colors shrink-0"
            >
              View All
            </Link>
          </div>

          <AsmiProductCarousel
            products={products}
            cardStyle={cardStyle}
            autoplayDelay={4200}
          />
        </section>
      ))}

      {/* 5. Brand / Partner Strip */}
      {brands && brands.length > 0 && (
        <section className="px-2.5 sm:px-5 py-4 bg-background">
          <div className="text-center mb-4">
            <h2 className="text-[20px] sm:text-[26px] font-medium text-foreground">
              Our Brands
            </h2>
          </div>
          <div className="flex items-center justify-center flex-wrap gap-3 sm:gap-4">
            {brands.slice(0, 12).map((brand: any) => (
              <Link
                key={brand._id}
                href={`/shop?brand=${encodeURIComponent(brand.slug || brand._id)}`}
                className="h-16 w-28 sm:h-20 sm:w-36 rounded-xl bg-card border border-border hover:border-primary/60 shadow-2xs flex items-center justify-center p-2.5 transition-all"
              >
                {brand.logo ? (
                  <div className="relative w-full h-full">
                    <Image
                      src={brand.logo}
                      alt={brand.name}
                      fill
                      sizes="144px"
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-xs font-bold text-foreground truncate">
                    {brand.name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Best Selling Products */}
      {bestSelling.length > 0 && (
        <section className="px-2.5 sm:px-5 py-3 bg-card">
          <div className="text-center mb-5">
            <h2 className="text-[22px] sm:text-[32px] font-medium leading-[1.2] text-foreground">
              Best Selling Products
            </h2>
          </div>

          <AsmiProductCarousel
            products={bestSelling}
            cardStyle={cardStyle}
            autoplayDelay={3700}
          />
        </section>
      )}
    </div>
  );
}
