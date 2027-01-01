/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ProductDetailsAsmiClient from './ProductDetailsAsmiClient';
import { generateProductSchema, generateBreadcrumbSchema } from '@/lib/seo';
import { generateHtml } from '@/lib/server-html';

const sanitizeForScript = (json: any) => {
  return JSON.stringify(json).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
};

export default async function ProductDetailsAsmi({ product }: { product: any }) {
  if (!product) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold text-foreground">Product not found</h1>
        <Link href="/shop">
          <Button variant="link" className="mt-4">
            Back to Shop
          </Button>
        </Link>
      </div>
    );
  }

  const firstCategory =
    Array.isArray(product.categories) && product.categories.length > 0
      ? product.categories[0]
      : null;

  const productSchema = await generateProductSchema(product);
  const breadcrumbItems = [
    { name: 'Home', item: '/' },
    ...(firstCategory?.name
      ? [{ name: firstCategory.name, item: `/shop?category=${firstCategory.slug || ''}` }]
      : [{ name: 'Shop', item: '/shop' }]),
    { name: product.name || 'Product', item: `/product/${product.slug || 'item'}` },
  ];
  const breadcrumbSchema = generateBreadcrumbSchema(breadcrumbItems);
  const descriptionHtml = generateHtml(product.description);

  return (
    <div className="w-full px-2.5 sm:px-5 pt-2 pb-6">
      {productSchema && (
        <script
          id="product-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: sanitizeForScript(productSchema) }}
        />
      )}
      {breadcrumbSchema && (
        <script
          id="breadcrumb-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: sanitizeForScript(breadcrumbSchema) }}
        />
      )}

      {/* Asmi Breadcrumb Bar */}
      <nav
        aria-label="Breadcrumb"
        className="mb-4 bg-card rounded-[10px] px-3.5 py-2.5 text-[13px] sm:text-[13.5px] flex flex-wrap items-center gap-1.5 border border-border/60"
      >
        <Link href="/" className="text-primary hover:underline font-medium">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
        {firstCategory?.name ? (
          <>
            <Link
              href={`/shop?category=${encodeURIComponent(firstCategory.slug || '')}`}
              className="text-primary hover:underline font-medium"
            >
              {firstCategory.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
          </>
        ) : (
          <>
            <Link href="/shop" className="text-primary hover:underline font-medium">
              Shop
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
          </>
        )}
        <span className="text-foreground font-semibold line-clamp-1">
          {product.name}
        </span>
      </nav>

      <ProductDetailsAsmiClient
        product={product}
        descriptionHtml={descriptionHtml}
      />
    </div>
  );
}
