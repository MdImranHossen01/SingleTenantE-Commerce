import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag, revalidatePath } from 'next/cache';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db';
import '@/models/Category';
import '@/models/Brand';
import Product from '@/models/Product';
import { auth } from '@/auth';
import { slugify } from '@/lib/slugify';
import { generateUniqueSlug } from '@/lib/slugify-server';
import { purgeProductCache } from '@/lib/cloudflareCache';

// GET all products
export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const searchParams = req.nextUrl.searchParams;
    const ids = searchParams.get('ids');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    // TODO: Consider requiring admin auth for limits > 100 or implementing a separate bulk endpoint
    const limit = Math.min(1000, Math.max(1, parseInt(searchParams.get('limit') || '40')));
    const skip = (page - 1) * limit;

    const query: any = {};

    if (ids) {
      query._id = { $in: ids.split(',') };
    }

    const search = searchParams.get('search');
    if (search) {
      const sanitizedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
      query.$or = [
        { name: { $regex: sanitizedSearch, $options: 'i' } },
        { description: { $regex: sanitizedSearch, $options: 'i' } },
        { sku: { $regex: sanitizedSearch, $options: 'i' } }
      ];
    }

    const category = searchParams.get('category');
    if (category) {
      query.categories = { $in: category.split(',') };
    }

    const warehouseId = searchParams.get('warehouseId');
    if (warehouseId && warehouseId !== 'all') {
      if (warehouseId === 'unassigned') {
        query.$and = [
          ...(query.$and || []),
          { $or: [{ courierAccountId: { $exists: false } }, { courierAccountId: null }, { courierAccountId: '' }] },
        ];
      } else {
        query.courierAccountId = warehouseId;
      }
    }

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('categories')
        .populate('brand')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Product.countDocuments(query)
    ]);

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

// POST create a new product (Admin only)
export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session || !session.user || !(['admin', 'super_admin', 'manager'].includes((session.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    let body;
    try {
      body = await req.json();
    } catch (parseError) {
      return NextResponse.json({ message: 'Invalid JSON request body' }, { status: 400 });
    }

    const { name, slug, metaTitle, metaDescription, videoUrl, description, sku, barcode, categories, tags, images, attributes, variants, isFeatured, isNewArrival, isFlashSale, isPublished, isFreeDelivery, discountRate, purchasePrice, brand, batches, weight, courierAccountId } = body;
    let { price, salePrice, stock } = body;

    // Numeric validation and coercion
    const rawWeight = parseFloat(weight);
    const parsedWeight = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : undefined;
    const rawPrice = parseFloat(price);
    const parsedPrice = Number.isFinite(rawPrice) ? rawPrice : 0;

    const rawSalePrice = parseFloat(salePrice);
    const parsedSalePrice = Number.isFinite(rawSalePrice) ? rawSalePrice : undefined;

    const rawStock = parseInt(stock, 10);
    const parsedStock = Number.isFinite(rawStock) ? rawStock : 0;

    const rawDiscountRate = parseFloat(discountRate);
    const parsedDiscountRate = Number.isFinite(rawDiscountRate) ? rawDiscountRate : undefined;

    // Validate required fields and price
    if (!name || !slug || !description || !sku || isNaN(parsedPrice) || parsedPrice <= 0) {
      return NextResponse.json({
        message: 'Invalid or missing required fields. Price must be a positive number.'
      }, { status: 400 });
    }

    // Validate salePrice logic
    if (parsedSalePrice !== undefined) {
      if (isNaN(parsedSalePrice) || parsedSalePrice < 0 || parsedSalePrice > parsedPrice) {
        return NextResponse.json({
          message: 'Sale price must be a non-negative number and less than or equal to the regular price.'
        }, { status: 400 });
      }
    }

    // Coerce variant numeric fields and whitelist properties
    const coercedVariants = (variants || []).map((v: any) => ({
      _id: v._id || v.id,
      color: v.color,
      size: v.size,
      sku: v.sku,
      barcode: v.barcode?.trim() || undefined,
      image: v.image,
      images: Array.isArray(v.images) ? v.images : (v.image ? [v.image] : []),
      price: Number.isFinite(parseFloat(v.price)) ? parseFloat(v.price) : 0,
      purchasePrice: Number.isFinite(parseFloat(v.purchasePrice)) ? parseFloat(v.purchasePrice) : undefined,
      salePrice: Number.isFinite(parseFloat(v.salePrice)) ? parseFloat(v.salePrice) : undefined,
      stock: Number.isFinite(parseInt(v.stock, 10)) ? parseInt(v.stock, 10) : 0,
      weight: Number.isFinite(parseFloat(v.weight)) && parseFloat(v.weight) > 0 ? parseFloat(v.weight) : undefined,
      discountRate: Number.isFinite(parseFloat(v.discountRate)) ? parseFloat(v.discountRate) : undefined,
    }));

    // Coerce batch fields
    const coercedBatches = (batches || [])
      .filter((b: any) => b && (String(b.batchNumber || '').trim() || b.expiryDate))
      .map((b: any) => ({
        batchNumber: String(b.batchNumber || '').trim() || 'DEFAULT',
        expiryDate: b.expiryDate ? new Date(b.expiryDate) : undefined,
        stock: Number.isFinite(parseInt(b.stock, 10)) ? parseInt(b.stock, 10) : 0,
      }));

    await connectToDatabase();

    const maxRetries = 3;
    let attempt = 0;
    let lastError;

    while (attempt < maxRetries) {
      attempt++;
      const currentSlug = attempt === 1 ? slug : `${slug}-${attempt - 1}`;
      const uniqueSlug = await generateUniqueSlug(Product, currentSlug);

      try {
        const newProduct = await Product.create({
          name,
          slug: uniqueSlug,
          metaTitle: metaTitle ? String(metaTitle).slice(0, 70) : undefined,
          metaDescription: metaDescription ? String(metaDescription).slice(0, 160) : undefined,
          videoUrl: videoUrl ? String(videoUrl).trim() : undefined,
          brand: brand || undefined,
          description,
          price: parsedPrice,
          salePrice: parsedSalePrice,
          purchasePrice: Number.isFinite(parseFloat(purchasePrice)) ? parseFloat(purchasePrice) : undefined,
          discountRate: parsedDiscountRate,
          sku,
          barcode: barcode?.trim() || undefined,
          stock: parsedStock,
          weight: parsedWeight,
          categories: categories || [],
          tags: tags || [],
          images: images || [],
          attributes: attributes || [],
          variants: coercedVariants,
          batches: coercedBatches,
          isFeatured: isFeatured !== undefined ? isFeatured : false,
          isNewArrival: isNewArrival !== undefined ? isNewArrival : false,
          isFlashSale: isFlashSale !== undefined ? isFlashSale : false,
          isPublished: isPublished !== undefined ? isPublished : true,
          isFreeDelivery: Boolean(isFreeDelivery),
          courierAccountId: courierAccountId ? String(courierAccountId).trim() : undefined,
        });

        revalidateTag('products', 'max');
        revalidatePath('/', 'layout');
        revalidatePath('/shop', 'page');
        await purgeProductCache({ productId: newProduct?._id?.toString(), slug: newProduct?.slug }).catch(() => {});
        return NextResponse.json(newProduct, { status: 201 });
      } catch (error: any) {
        lastError = error;
        if (error.code === 11000 && error.keyPattern?.slug) {
          // If slug conflict, retry with incremented slug
          continue;
        }

        // If other duplicate error (e.g. SKU), or other DB error, return 400
        if (error.code === 11000) {
          const field = Object.keys(error.keyPattern || {})[0] || 'slug/SKU';
          return NextResponse.json({
            message: `Product with this ${field} already exists.`
          }, { status: 400 });
        }
        throw error;
      }
    }

    // If we exhausted retries
    return NextResponse.json({
      message: 'Failed to generate a unique slug after several attempts. Please try a different name or slug.',
      error: lastError?.message
    }, { status: 400 });
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE bulk products (Admin only)
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();

    if (!session || !session.user || !(['admin', 'super_admin', 'manager'].includes((session.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: 'Invalid JSON request body' }, { status: 400 });
    }

    const rawIds = Array.isArray(body?.ids) ? body.ids : [];
    const validIds = rawIds.filter((id: any) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id));

    if (validIds.length === 0) {
      return NextResponse.json({ message: 'No valid product IDs provided' }, { status: 400 });
    }

    await connectToDatabase();

    const productsToDelete = await Product.find({ _id: { $in: validIds } }).lean();
    if (productsToDelete.length === 0) {
      return NextResponse.json({ message: 'No matching products found' }, { status: 404 });
    }

    const result = await Product.deleteMany({ _id: { $in: validIds } });

    // Clean up product images from Cloudflare R2
    try {
      const { deleteMultipleFromR2 } = await import('@/lib/r2');
      const imagesToDelete: string[] = [];
      productsToDelete.forEach((p: any) => {
        if (Array.isArray(p.images)) {
          imagesToDelete.push(...p.images);
        }
        if (p.image) {
          imagesToDelete.push(p.image);
        }
        if (Array.isArray(p.variants)) {
          p.variants.forEach((v: any) => {
            if (v?.image) imagesToDelete.push(v.image);
            if (Array.isArray(v?.images)) imagesToDelete.push(...v.images);
          });
        }
      });
      if (imagesToDelete.length > 0) {
        await deleteMultipleFromR2(imagesToDelete);
      }
    } catch (r2CleanErr) {
      console.error('Failed to clean up bulk deleted product images from Cloudflare R2:', r2CleanErr);
    }

    try {
      revalidateTag('products', 'max');
      revalidatePath('/', 'layout');
      revalidatePath('/shop', 'page');
      await purgeProductCache({}).catch(() => {});
    } catch (revalidateError) {
      console.error('Failed to revalidate product tags:', revalidateError);
    }

    return NextResponse.json({
      message: `${result.deletedCount} product(s) deleted successfully`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error('Error bulk deleting products:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

