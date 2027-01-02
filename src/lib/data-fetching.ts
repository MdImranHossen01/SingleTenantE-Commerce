import { unstable_cache } from 'next/cache';
import connectToDatabase from './db';
import Product from '@/models/Product';
import Category from '@/models/Category';
import Brand from '@/models/Brand';
import Banner from '@/models/Banner';
import Blog from '@/models/Blog';
import FAQ from '@/models/FAQ';
import GlobalSettings from '@/models/GlobalSettings';
import Coupon from '@/models/Coupon';
import Order from '@/models/Order';
import ComboOffer from '@/models/ComboOffer';
import { isProductAvailableForCombo, getProductRegularUnitPrice } from './combo-utils';

// Helper to serialize MongoDB data
const serialize = (data: any) => JSON.parse(JSON.stringify(data));

/**
 * CACHE_TAGS constants for consistency
 */
export const CACHE_TAGS = {
  products: 'products',
  categories: 'categories',
  brands: 'brands',
  banners: 'banners',
  blogs: 'blogs',
  faqs: 'faqs',
  settings: 'settings',
  coupons: 'coupons',
  combos: 'combos',
};

// Helper to sanitize variant prices so root products don't leak obsolete/invalid discounts
function sanitizeProductPrices(p: any) {
  if (!p) return p;
  if (p.variants && p.variants.length > 0) {
    const firstVariant = p.variants[0];
    if (firstVariant && firstVariant.price !== undefined && firstVariant.price !== null) {
      p.price = Number(firstVariant.price);
    }
    const varSale = firstVariant?.salePrice;
    if (varSale !== undefined && varSale !== null && Number(varSale) > 0 && Number(varSale) < Number(p.price)) {
      p.salePrice = Number(varSale);
      p.discountRate = Math.round((1 - Number(varSale) / Number(p.price)) * 100);
    } else {
      delete p.salePrice;
      delete p.discountRate;
    }
  } else {
    if (p.salePrice !== undefined && p.salePrice !== null) {
      if (Number(p.salePrice) <= 0 || (p.price && Number(p.salePrice) >= Number(p.price))) {
        delete p.salePrice;
        delete p.discountRate;
      }
    }
  }
  return p;
}

// --- PRODUCTS ---

export const getCachedProducts = (query = {}, limit = 10, sort: any = { createdAt: -1 }) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      if (!Brand) {}
      const products = await Product.find({ isPublished: { $ne: false }, ...query })
        .select('-embedding -description -batches -variants.batches -attributes')
        .populate('categories', 'name slug parentCategory isActive')
        .populate('brand', 'name slug image isActive')
        .sort(sort as any)
        .limit(limit)
        .lean();
      return serialize(products).map(sanitizeProductPrices);
    },
    ['products-list-v2', JSON.stringify(query), limit.toString(), JSON.stringify(sort)],
    { revalidate: 31536000, tags: [CACHE_TAGS.products] }
  )();
};

export const getCachedProductBySlug = (slug: string) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      if (!Brand) {}
      const decodedSlug = decodeURIComponent(slug);
      const isObjId = /^[0-9a-fA-F]{24}$/.test(decodedSlug);
      const slugCondition = isObjId
        ? { $or: [{ slug: decodedSlug }, { slug }, { _id: decodedSlug }] }
        : { $or: [{ slug: decodedSlug }, { slug }] };
      const product = await Product.findOne({
        $and: [
          slugCondition,
          { isPublished: { $ne: false } },
        ],
      })
        .select('-embedding')
        .populate('categories')
        .populate('brand')
        .lean();
      return sanitizeProductPrices(serialize(product));
    },
    ['product-detail-v2', slug],
    { revalidate: 31536000, tags: [CACHE_TAGS.products] }
  )();
};

export const getTrendingProducts = (limit = 10) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // 1. Get Top Selling products in last 30 days
      const topSellingItems = await Order.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo }, status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', totalSales: { $sum: '$items.quantity' } } },
        { $sort: { totalSales: -1 } },
        { $limit: limit }
      ]);

      const topSellingIds = topSellingItems.map(item => item._id);

      let trendingProducts = await Product.find({
        _id: { $in: topSellingIds },
        isPublished: { $ne: false },
      })
        .select('-embedding -description -batches -variants.batches -attributes')
        .populate('categories', 'name slug parentCategory isActive')
        .lean();

      // Ensure they are in the order of totalSales
      trendingProducts.sort((a: any, b: any) => {
        const aSales = topSellingItems.find(item => item._id.toString() === a._id.toString())?.totalSales || 0;
        const bSales = topSellingItems.find(item => item._id.toString() === b._id.toString())?.totalSales || 0;
        return bSales - aSales;
      });

      // 2. If not enough, fill with high ratings
      if (trendingProducts.length < limit) {
        const remaining = limit - trendingProducts.length;
        const topRated = await Product.find({
          _id: { $nin: trendingProducts.map(p => p._id) },
          isPublished: { $ne: false },
          ratings: { $gt: 0 }
        })
          .select('-embedding -description -batches -variants.batches -attributes')
          .populate('categories', 'name slug parentCategory isActive')
          .sort({ ratings: -1, numReviews: -1 } as any)
          .limit(remaining)
          .lean();
        trendingProducts = [...trendingProducts, ...topRated] as any;
      }

      // 3. If still not enough, fill with high views
      if (trendingProducts.length < limit) {
        const remaining = limit - trendingProducts.length;
        const topViewed = await Product.find({
          _id: { $nin: trendingProducts.map(p => p._id) },
          isPublished: { $ne: false },
          views: { $gt: 0 }
        })
          .select('-embedding -description -batches -variants.batches -attributes')
          .populate('categories', 'name slug parentCategory isActive')
          .sort({ views: -1 } as any)
          .limit(remaining)
          .lean();
        trendingProducts = [...trendingProducts, ...topViewed] as any;
      }

      // 4. Finally, fill with latest added
      if (trendingProducts.length < limit) {
        const remaining = limit - trendingProducts.length;
        const latest = await Product.find({
          _id: { $nin: trendingProducts.map(p => p._id) },
          isPublished: { $ne: false },
        })
          .select('-embedding -description -batches -variants.batches -attributes')
          .populate('categories', 'name slug parentCategory isActive')
          .sort({ createdAt: -1 } as any)
          .limit(remaining)
          .lean();
        trendingProducts = [...trendingProducts, ...latest] as any;
      }

      return serialize(trendingProducts).map(sanitizeProductPrices);
    },
    ['trending-products-v2', limit.toString()],
    { revalidate: 31536000, tags: [CACHE_TAGS.products] }
  )();
};

// --- CATEGORIES ---

export const getCachedCategories = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const categories = await Category.find({ isActive: true })
        .populate('parentCategory', 'name')
        .sort({ createdAt: -1 })
        .lean();
      return serialize(categories);
    },
    ['categories-list'],
    { revalidate: 31536000, tags: [CACHE_TAGS.categories] }
  )();
};

// --- BRANDS ---

export const getCachedBrands = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const brands = await Brand.find({ isActive: true })
        .sort({ name: 1 })
        .lean();
      return serialize(brands);
    },
    ['brands-list'],
    { revalidate: 31536000, tags: [CACHE_TAGS.brands] }
  )();
};

// --- BANNERS ---

export const getCachedBanners = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const banners = await Banner.find({ isActive: true })
        .sort({ order: 1 })
        .lean();
      return serialize(banners);
    },
    ['banners-list'],
    { revalidate: 31536000, tags: [CACHE_TAGS.banners] }
  )();
};

// --- BLOGS ---

export const getCachedBlogs = (limit = 10) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const blogs = await Blog.find({ isPublished: true })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      return serialize(blogs);
    },
    ['blogs-list', limit.toString()],
    { revalidate: 31536000, tags: [CACHE_TAGS.blogs] }
  )();
};

export const getCachedBlogBySlug = (slug: string) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const blog = await Blog.findOne({ slug, isPublished: true }).lean();
      return serialize(blog);
    },
    ['blog-detail', slug],
    { revalidate: 31536000, tags: [CACHE_TAGS.blogs] }
  )();
};

// --- FAQs ---

export const getCachedFAQs = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const faqs = await FAQ.find({ isActive: true }).sort({ order: 1 }).lean();
      return serialize(faqs);
    },
    ['faqs-list'],
    { revalidate: 31536000, tags: [CACHE_TAGS.faqs] }
  )();
};

// --- SETTINGS ---

/**
 * Strips all private/secret credentials before exposing settings to public storefront HTML.
 */
export const sanitizePublicSettings = (settings: any) => {
  if (!settings) return settings;
  const safe = { ...settings };
  const hasAiKey = Boolean(
    settings.aiConfig?.geminiApiKey ||
    settings.aiConfig?.openRouterApiKey ||
    process.env.GEMINI_API_KEY ||
    process.env.OPENROUTER_API_KEY
  );
  delete safe.aiConfig;
  safe.aiConfig = { enabled: Boolean(settings?.aiConfig?.enabled === true && hasAiKey) };
  delete safe.facebookAccessToken;
  delete safe.facebookTestEventCode;
  delete safe.tiktokAccessToken;
  delete safe.tiktokTestEventCode;
  delete safe.courierConfig;
  delete safe.superAdminNote;
  safe.googleAuthEnabled = Boolean(
    settings?.googleAuthConfig?.clientId?.trim() &&
    settings?.googleAuthConfig?.clientSecret?.trim()
  );
  delete safe.googleAuthConfig;

  if (safe.messagingConfig) {
    safe.messagingConfig = {
      enabled: Boolean(safe.messagingConfig.enabled),
      websiteLiveChat: Boolean(safe.messagingConfig.websiteLiveChat),
      welcomeMessage: safe.messagingConfig.welcomeMessage || '',
      pusherKey: safe.messagingConfig.pusherKey || '',
      pusherCluster: safe.messagingConfig.pusherCluster || 'ap2',
      supportOnline: safe.messagingConfig.supportOnline !== false,
    };
  }

  if (safe.paymentConfig) {
    safe.paymentConfig = {
      activeMethod: safe.paymentConfig.activeMethod,
      activeMethods: safe.paymentConfig.activeMethods,
      cashOnDelivery: safe.paymentConfig.cashOnDelivery,
      ...(safe.paymentConfig.sslcommerz
        ? {
            sslcommerz: {
              active: safe.paymentConfig.sslcommerz.active,
              isSandbox: safe.paymentConfig.sslcommerz.isSandbox,
            },
          }
        : {}),
      ...(safe.paymentConfig.stripe
        ? {
            stripe: {
              active: safe.paymentConfig.stripe.active,
              publishableKey: safe.paymentConfig.stripe.publishableKey || '',
            },
          }
        : {}),
      ...(safe.paymentConfig.bkash
        ? {
            bkash: {
              active: Boolean(safe.paymentConfig.bkash.active),
              isSandbox: safe.paymentConfig.bkash.isSandbox ?? true,
            },
          }
        : {}),
      ...(safe.paymentConfig.nagad
        ? {
            nagad: {
              active: Boolean(safe.paymentConfig.nagad.active),
              isSandbox: safe.paymentConfig.nagad.isSandbox ?? true,
            },
          }
        : {}),
    };
  }
  return safe;
};

/**
 * Fetches global settings for the storefront (sanitized — never leaks private API keys).
 */
export const getCachedSettings = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();

      // Find the latest available settings record
      const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();

      return sanitizePublicSettings(serialize(settings));
    },
    ['global-settings'],
    { tags: [CACHE_TAGS.settings], revalidate: 31536000 }
  )();
};

// --- COUPONS ---

export const getCachedActiveCoupon = () => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      const coupon = await Coupon.findOne({
        isActive: true,
        expiryDate: { $gt: new Date() }
      }).sort({ createdAt: -1 }).lean();
      return serialize(coupon);
    },
    ['active-coupon'],
    { revalidate: 31536000, tags: [CACHE_TAGS.coupons] }
  )();
};

// --- COMBO OFFERS ---

function formatPublicCombo(combo: any) {
  if (!combo) return null;
  const rawProducts = Array.isArray(combo.products) ? combo.products : [];
  // Auto-hide out-of-stock / unpublished products from public combo pages
  const inStockProducts = rawProducts
    .filter((p: any) => p && typeof p === 'object' && isProductAvailableForCombo(p))
    .map((p: any) => sanitizeProductPrices({ ...p }));

  // Estimate regular compare price if admin didn't explicitly set compareAtPrice
  let estimatedRegularPrice = Number(combo.compareAtPrice) || 0;
  if (estimatedRegularPrice <= 0 && inStockProducts.length > 0) {
    const prices = inStockProducts
      .map((p: any) => getProductRegularUnitPrice(p))
      .filter((n: number) => n > 0);
    if (prices.length > 0) {
      const avgPrice = prices.reduce((a: number, b: number) => a + b, 0) / prices.length;
      estimatedRegularPrice = Math.round(avgPrice * (Number(combo.requiredQuantity) || 1));
    }
  }

  const fallbackCardImage =
    combo.cardImage ||
    inStockProducts[0]?.images?.[0] ||
    rawProducts[0]?.images?.[0] ||
    '';

  return {
    ...combo,
    cardImage: fallbackCardImage,
    products: inStockProducts,
    inStockProductCount: inStockProducts.length,
    totalProductCount: rawProducts.length,
    estimatedRegularPrice,
  };
}

export const getCachedCombos = (limit = 50) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      if (!Product) {}
      const combos = await ComboOffer.find({ isActive: true })
        .populate({
          path: 'products',
          select: 'name slug price salePrice stock sku images variants isPublished',
        })
        .sort({ displayOrder: 1, createdAt: -1 })
        .limit(limit)
        .lean();

      return serialize(combos)
        .map(formatPublicCombo)
        .filter((c: any) => c && c.inStockProductCount > 0);
    },
    ['combos-list-v1', limit.toString()],
    { revalidate: 31536000, tags: [CACHE_TAGS.combos] }
  )();
};

export const getCachedComboBySlug = (slug: string) => {
  return unstable_cache(
    async () => {
      await connectToDatabase();
      if (!Product) {}
      const decodedSlug = decodeURIComponent(slug).trim().toLowerCase();
      const isObjId = /^[0-9a-fA-F]{24}$/.test(decodedSlug);
      const query = isObjId
        ? { $or: [{ slug: decodedSlug }, { _id: decodedSlug }] }
        : { $or: [{ slug: decodedSlug }, { slug }] };

      const combo = await ComboOffer.findOne({ ...query, isActive: true })
        .populate({
          path: 'products',
          select: 'name slug price salePrice stock sku images variants isPublished',
        })
        .lean();

      if (!combo) return null;
      return formatPublicCombo(serialize(combo));
    },
    ['combo-detail-v1', slug],
    { revalidate: 31536000, tags: [CACHE_TAGS.combos] }
  )();
};

