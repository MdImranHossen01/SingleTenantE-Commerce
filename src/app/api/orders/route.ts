/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse, after } from 'next/server';
import connectToDatabase from '@/lib/db';
import { attachFraudCheckToOrders, ensureFraudCheckCached } from '@/lib/fraudCheck';
import Order, { IOrderItem } from '@/models/Order';
import Product from '@/models/Product';
import User from '@/models/User';
import GlobalSettings from '@/models/GlobalSettings';
import WalletTransaction from '@/models/WalletTransaction';
import Coupon from '@/models/Coupon';
import ComboOffer from '@/models/ComboOffer';
import { computeComboDeliveryCharge } from '@/lib/combo-utils';
import { auth } from '@/auth';
import { normalizePhoneNumber } from '@/lib/utils';

import { z } from 'zod';
import mongoose from 'mongoose';
import crypto from 'crypto';

import { CACHE_TAGS } from '@/lib/data-fetching';
import { sanitizeFbc, buildValidFbcFromUrl } from '@/lib/facebook-capi';
import { resolveWarehouse, getWarehousesForManager } from '@/lib/steadfastAccounts';

class StockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StockError';
  }
}


const orderItemSchema = z.object({
  product: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid product ID'),
  name: z.string().min(1, 'Product name is required'),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  price: z.number().positive(), // We will re-validate this on the server
  image: z.string().nullish().or(z.literal('')),
  color: z.string().optional(),
  size: z.string().optional(),
});

const orderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
  shippingAddress: z.object({
    fullName: z.string().min(2, 'Full name is required'),
    phone: z.string().transform((val) => normalizePhoneNumber(val)).refine((val) => val.length === 11, 'Invalid phone number'),
    email: z.string().email('Invalid email address').or(z.literal('')).optional(),
    street: z.string().min(1, 'Street is required'),
    city: z.string().optional().default(''),
    state: z.string().optional().default(''),
    division: z.string().optional().default(''),
    zipCode: z.string().optional().default(''),
    country: z.string().optional().default('Bangladesh'),
  }),
  paymentMethod: z.preprocess((val) => {
    if (typeof val === 'string') {
      const normalized = val.trim().toLowerCase();
      if (normalized === 'cash on delivery' || normalized === 'cod') {
        return 'COD';
      }
    }
    return val;
  }, z.enum(['COD', 'Online', 'Manual', 'Credit'])),
  deliveryCharge: z.number().min(0).nullish(),
  useWallet: z.boolean().nullish().default(false),
  couponCode: z.string().nullish(),
  manualPaymentDetails: z.object({
    methodName: z.string().optional(),
    senderNumber: z.string().optional(),
    transactionId: z.string().optional(),
  }).optional(),
  isCreditOrder: z.boolean().nullish().default(false),
  expectedPaymentDate: z.string().nullish(),
  eventSourceUrl: z.string().nullish(),
  comboId: z.string().regex(/^[0-9a-fA-F]{24}$/).nullish(),
  customerNote: z.string().nullish(),
  internalNote: z.string().nullish(),
  notes: z.string().nullish(),
});

export async function POST(req: NextRequest) {
  let session: mongoose.ClientSession | null = null;
  const successfulDeductions: { productId: string, quantity: number, variantId?: string }[] = [];
  try {
    const sessionUser = await auth();
    const body = await req.json();

    // 1. Validate Input Schema
    const validation = orderSchema.safeParse(body);
    if (!validation.success) {
      console.error('Order Validation Error:', validation.error.flatten().fieldErrors);
      return NextResponse.json({
        message: 'Validation failed',
        errors: validation.error.flatten().fieldErrors
      }, { status: 400 });
    }

    const { items, shippingAddress, paymentMethod, useWallet, couponCode, manualPaymentDetails, isCreditOrder, expectedPaymentDate, eventSourceUrl, comboId, customerNote, internalNote, notes } = validation.data;
    const resolvedCustomerNote = (customerNote || notes || '').trim() || undefined;
    const resolvedInternalNote = (internalNote || '').trim() || undefined;
    const clientProvidedDeliveryCharge = validation.data.deliveryCharge;

    // Capture Meta attribution identifiers at checkout so server-side Purchase CAPI fires accurately when admin confirms
    const resolvedEventSourceUrl =
      (typeof eventSourceUrl === 'string' && eventSourceUrl.trim()) ||
      req.headers.get('referer') ||
      '';
    const fbp = req.cookies.get('_fbp')?.value || '';
    const fbc =
      sanitizeFbc(req.cookies.get('_fbc')?.value) ||
      buildValidFbcFromUrl(resolvedEventSourceUrl) ||
      '';
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      '';
    const clientUserAgent = req.headers.get('user-agent') || '';

    await connectToDatabase();

    // Check for pending/unconfirmed orders ('Order Placed')
    const queryConditions: any[] = [];
    if (sessionUser?.user?.id) {
      queryConditions.push({ user: sessionUser.user.id });
    }
    if (shippingAddress.phone) {
      queryConditions.push({ 'shippingAddress.phone': shippingAddress.phone });
    }

    if (queryConditions.length > 0) {
      const existingPendingOrder = await Order.findOne({
        $or: queryConditions,
        status: 'Order Placed',
        deletedAt: null
      });

      if (existingPendingOrder) {
        return NextResponse.json({
          message: 'You already have a pending order. Please wait for it to be confirmed before placing another order.'
        }, { status: 400 });
      }
    }

    const conn = await connectToDatabase();

    // Fetch Settings
    const settings = await GlobalSettings.findOne();
    const subConfig = {
      activationThreshold: settings?.subscriptionConfig?.activationThreshold ?? 0,
      rewardPercentage: settings?.subscriptionConfig?.rewardPercentage ?? 0
    };

    session = await conn.startSession();
    if (!session) {
      throw new Error('Failed to start database session');
    }
    session.startTransaction();

    let user = null;
    if (sessionUser?.user?.id) {
      user = await User.findOne({ _id: sessionUser.user.id }).session(session);
    } else {
      // Guest Checkout: Find or Create User by Email (or fallback to dynamic client guest email domain)
      const providedEmail = shippingAddress.email?.trim().toLowerCase();
      const rawRootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '')
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('/')[0]
        .trim();
      const guestDomain = (
        process.env.NEXT_PUBLIC_GUEST_EMAIL_DOMAIN ||
        (rawRootDomain ? `guest.${rawRootDomain}` : 'guest.local')
      ).trim();
      const guestEmail = providedEmail || `${shippingAddress.phone}@${guestDomain}`;
      user = await User.findOne(
        providedEmail
          ? { email: providedEmail }
          : { $or: [{ email: guestEmail }, { phone: shippingAddress.phone }] }
      ).session(session);

      if (user) {
        // If user exists but lacks phone or address, update it
        let needsUpdate = false;
        if (!user.phone && shippingAddress.phone) {
          user.phone = shippingAddress.phone;
          needsUpdate = true;
        }
        if ((!user.addresses || user.addresses.length === 0) && shippingAddress.street) {
          user.addresses = [{
            street: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state,
            division: shippingAddress.division,
            country: shippingAddress.country,
            isDefault: true
          }];
          needsUpdate = true;
        }
        if (needsUpdate) {
          await user.save({ session });
        }
      } else {
        // Create a new user for this guest
        const [newUser] = await User.create([{
          name: shippingAddress.fullName,
          email: guestEmail,
          phone: shippingAddress.phone,
          role: 'user',
          addresses: [{
            street: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state,
            division: shippingAddress.division,
            country: shippingAddress.country,
            isDefault: true
          }]
        }], { session });
        user = newUser;
      }
    }

    // Validate Combo Offer if comboId is provided
    let activeCombo: any = null;
    if (comboId) {
      activeCombo = await ComboOffer.findOne({ _id: comboId, isActive: true }).session(session);
      if (!activeCombo) {
        if (session) await session.abortTransaction();
        return NextResponse.json({ message: 'This combo offer is no longer active.' }, { status: 400 });
      }
      const totalRequestedQty = items.reduce((sum, it) => sum + it.quantity, 0);
      if (totalRequestedQty !== activeCombo.requiredQuantity) {
        if (session) await session.abortTransaction();
        return NextResponse.json({
          message: `Combo offer requires exactly ${activeCombo.requiredQuantity} items (received ${totalRequestedQty}).`
        }, { status: 400 });
      }
      const allowedProductIds = new Set((activeCombo.products || []).map((id: any) => String(id)));
      for (const it of items) {
        if (!allowedProductIds.has(String(it.product))) {
          if (session) await session.abortTransaction();
          return NextResponse.json({
            message: `Product "${it.name}" is not part of this combo offer.`
          }, { status: 400 });
        }
      }
    }

    let serverComputedTotal = 0;
    let comboDiscountAmount = 0;
    let allItemsFreeDelivery = false;
    let detectedWarehouseId: string | undefined;
    const validatedItems: IOrderItem[] = [];

    try {
      // 2a. Group items by product/variant to avoid duplicate checks failing during deduction
      const groupedItems: Record<string, any> = {};
      for (const item of items) {
        const key = `${item.product}-${String(item.color || '').trim()}-${String(item.size || '').trim()}`;
        if (groupedItems[key]) {
          groupedItems[key].quantity += item.quantity;
        } else {
          groupedItems[key] = { ...item };
        }
      }

      const uniqueItems = Object.values(groupedItems);
      allItemsFreeDelivery = uniqueItems.length > 0;

      // 2b. Pre-check loop (ensure all items exist and have combined stock before any deductions)
      for (const item of uniqueItems) {
        const product = await Product.findOne({ _id: item.product, isPublished: true }).session(session);
        if (!product) {
          throw new StockError(`Product not found: ${item.name}`);
        }
        if (!product.isFreeDelivery) {
          allItemsFreeDelivery = false;
        }

        if (item.color || item.size) {
          const variant = product.variants?.find((v: any) =>
            String(v.color || '').trim() === String(item.color || '').trim() &&
            String(v.size || '').trim() === String(item.size || '').trim()
          );
          if (!variant || (variant.stock || 0) < item.quantity) {
            const variantDesc = [item.color, item.size].filter(Boolean).join(' / ');
            throw new StockError(`Insufficient stock for ${product.name}${variantDesc ? ` (${variantDesc})` : ''}. Available: ${variant?.stock || 0}`);
          }
        } else {
          if ((product.stock || 0) < item.quantity) {
            throw new StockError(`Insufficient stock for ${product.name}. Available: ${product.stock || 0}`);
          }
        }
      }

      // 2c. Atomic Stock Deduction and Price Verification
      // We process the ORIGINAL items list for order record, but use uniqueItems for stock logic
      // Actually, it's safer to deduct from uniqueItems to ensure atomicity for the group
      for (const item of uniqueItems) {
        let product;
        const hasVariant = !!(item.color || item.size);

        product = await Product.findOne({ _id: item.product, isPublished: true }).session(session);
        if (!product) {
          throw new StockError(`Product not found: ${item.name}`);
        }

        const batchesUsed: { batchNumber: string; quantity: number; }[] = [];
        let remainingQty = item.quantity;

        if (hasVariant) {
          const variant = product.variants?.find((v: any) =>
            String(v.color || '').trim() === String(item.color || '').trim() &&
            String(v.size || '').trim() === String(item.size || '').trim()
          );

          if (!variant || (variant.stock || 0) < item.quantity) {
            throw new StockError(`Stock deduction failed unexpectedly for ${item.name}.`);
          }

          variant.stock -= item.quantity;

          if (variant.batches && variant.batches.length > 0) {
            const sortedBatches = [...variant.batches].sort((a, b) => {
              if (!a.expiryDate) return 1;
              if (!b.expiryDate) return -1;
              return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
            });

            for (const batch of sortedBatches) {
              if (remainingQty <= 0) break;
              if (batch.stock > 0) {
                const qtyToTake = Math.min(batch.stock, remainingQty);
                batchesUsed.push({ batchNumber: batch.batchNumber, quantity: qtyToTake });
                remainingQty -= qtyToTake;
                const originalBatch = variant.batches.find((b: any) => b.batchNumber === batch.batchNumber);
                if (originalBatch) originalBatch.stock -= qtyToTake;
              }
            }
          }

          successfulDeductions.push({
            productId: product._id.toString(),
            quantity: item.quantity,
            variantId: (variant as any)?._id?.toString(),
            batchesUsed
          } as any);

        } else {
          if ((product.stock || 0) < item.quantity) {
            throw new StockError(`Stock deduction failed unexpectedly for ${item.name}.`);
          }

          product.stock -= item.quantity;

          if (product.batches && product.batches.length > 0) {
            const sortedBatches = [...product.batches].sort((a, b) => {
              if (!a.expiryDate) return 1;
              if (!b.expiryDate) return -1;
              return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
            });

            for (const batch of sortedBatches) {
              if (remainingQty <= 0) break;
              if (batch.stock > 0) {
                const qtyToTake = Math.min(batch.stock, remainingQty);
                batchesUsed.push({ batchNumber: batch.batchNumber, quantity: qtyToTake });
                remainingQty -= qtyToTake;
                const originalBatch = product.batches.find((b: any) => b.batchNumber === batch.batchNumber);
                if (originalBatch) originalBatch.stock -= qtyToTake;
              }
            }
          }

          successfulDeductions.push({
            productId: product._id.toString(),
            quantity: item.quantity,
            batchesUsed
          } as any);
        }

        await product.save({ session });
      }

      // 2d. Price Verification and Validated Items List (using ORIGINAL items for order structure)
      for (const item of items) {
        const product = await Product.findOne({ _id: item.product }).session(session);
        if (!product) throw new Error('Product not found during price verification');

        if (!detectedWarehouseId && (product as any).courierAccountId) {
          detectedWarehouseId = String((product as any).courierAccountId).trim();
        }

        const hasVariant = !!(item.color || item.size);
        let itemPrice = product.salePrice ?? product.price;
        let itemPurchasePrice = product.purchasePrice ?? 0;

        if (hasVariant) {
          const variant = product.variants?.find((v: any) =>
            String(v.color || '').trim() === String(item.color || '').trim() &&
            String(v.size || '').trim() === String(item.size || '').trim()
          );
          if (variant) {
            itemPrice = (variant.salePrice ?? variant.price) ?? (product.salePrice ?? product.price);
            itemPurchasePrice = variant.purchasePrice ?? product.purchasePrice ?? 0;
          }
        }

        serverComputedTotal += itemPrice * item.quantity;

        // Find the matched deduction to get batchesUsed
        const matchedDeduction = successfulDeductions.find(d => 
          d.productId === product._id.toString() && 
          (!hasVariant || d.variantId === (product.variants?.find((v: any) =>
            String(v.color || '').trim() === String(item.color || '').trim() &&
            String(v.size || '').trim() === String(item.size || '').trim()
          ) as any)?._id?.toString())
        );
        const batchesUsed = (matchedDeduction as any)?.batchesUsed || [];

        validatedItems.push({
          product: product._id,
          name: product.name,
          quantity: item.quantity,
          price: itemPrice,
          purchasePrice: itemPurchasePrice,
          image: item.image || product.images?.[0] || '',
          color: item.color,
          size: item.size,
          batchesUsed: batchesUsed.length > 0 ? batchesUsed : undefined,
        });
      }
    } catch (err: any) {
      throw err;
    }

    // Apply Combo Offer fixed pricing if this is a combo order
    if (activeCombo) {
      const regularTotal = serverComputedTotal;
      serverComputedTotal = Math.max(0, Number(activeCombo.comboPrice) || 0);
      comboDiscountAmount = Math.max(0, Math.round(regularTotal - serverComputedTotal));
    }

    // 3. Calculate Delivery Charge
    const city = shippingAddress.city.toLowerCase();
    const state = shippingAddress.state.toLowerCase();
    const division = shippingAddress.division.toLowerCase();

    const isDhaka =
      (city.includes('dhaka') || state.includes('dhaka') || division.includes('dhaka')) &&
      !city.includes('outside'); // Explicitly exclude "Outside Dhaka"

    let serverComputedDeliveryCharge = 0;
    if (activeCombo) {
      // Strictly use Combo Offer delivery rules; ignore system delivery rates
      serverComputedDeliveryCharge = computeComboDeliveryCharge(activeCombo, isDhaka);
    } else {
      const freeDeliveryThreshold = settings?.freeDeliveryThreshold || 0;
      const isFreeDelivery =
        allItemsFreeDelivery ||
        (freeDeliveryThreshold > 0 && serverComputedTotal >= freeDeliveryThreshold);

      const chargeInsideDhaka = settings?.deliveryChargeInsideDhaka ?? 60;
      const chargeOutsideDhaka = settings?.deliveryChargeOutsideDhaka ?? 120;

      serverComputedDeliveryCharge = isFreeDelivery ? 0 : (isDhaka ? chargeInsideDhaka : chargeOutsideDhaka);
    }

    // 4. Verify Delivery Charge (if provided by client)
    if (clientProvidedDeliveryCharge !== undefined && clientProvidedDeliveryCharge !== null && clientProvidedDeliveryCharge !== serverComputedDeliveryCharge) {
      console.warn('Delivery Charge Mismatch:', {
        client: clientProvidedDeliveryCharge,
        server: serverComputedDeliveryCharge,
        city: shippingAddress.city,
        state: shippingAddress.state
      });
      if (session) await session.abortTransaction();
      return NextResponse.json({
        message: 'Delivery charge mismatch. Please refresh your cart.',
        serverCharge: serverComputedDeliveryCharge
      }, { status: 400 });
    }

    // 5. Discount & Loyalty Logic
    let couponDiscountAmount = 0;
    let walletAmountUsed = 0;
    let earnedRewardAmount = 0;
    let walletTxId: string | null = null;

    const baseTotal = serverComputedTotal + serverComputedDeliveryCharge;

    // --- A. Coupon Logic ---
    if (couponCode) {
      const coupon = await Coupon.findOneAndUpdate(
        {
          code: couponCode.toUpperCase(),
          isActive: true,
          expiryDate: { $gt: new Date() },
          minPurchase: { $lte: baseTotal },
          $or: [
            { usageLimit: { $exists: false } },
            { usageLimit: { $gt: 0 }, $expr: { $lt: ["$usedCount", "$usageLimit"] } }
          ]
        },
        { $inc: { usedCount: 1 } },
        { session, returnDocument: 'after' }
      );

      if (!coupon) {
        console.warn('Invalid or Expired Coupon:', { couponCode, baseTotal });
        if (session) await session.abortTransaction();
        return NextResponse.json({
          message: 'Invalid, expired, or minimum purchase not met for this coupon code.'
        }, { status: 400 });
      }

      if (coupon.discountType === 'fixed') {
        couponDiscountAmount = coupon.discountValue;
      } else {
        couponDiscountAmount = Math.floor(serverComputedTotal * (coupon.discountValue / 100));
      }
      // Ensure discount doesn't exceed total
      couponDiscountAmount = Math.min(couponDiscountAmount, serverComputedTotal);
    }

    const totalAfterCoupon = baseTotal - couponDiscountAmount;

    // --- B. Wallet & Loyalty Logic ---
    if (user) {
      // Wallet Deduction (Apply on amount after coupon)
      if (useWallet && user.walletBalance > 0) {
        walletAmountUsed = Math.min(user.walletBalance, totalAfterCoupon);
        user.walletBalance -= walletAmountUsed;
        await user.save({ session });

        // Log Wallet Transaction (Spent)
        const [walletTx] = await WalletTransaction.create([{
          userId: user._id,
          amount: walletAmountUsed,
          type: 'spent',
          status: 'completed',
          description: `Used tokens for order payment`,
        }], { session });

        walletTxId = walletTx._id.toString();
      }

      // Calculate potential rewards (only if loyalty program is enabled and already active or this order hits threshold)
      const isLoyaltyEnabled = subConfig.activationThreshold > 0 && subConfig.rewardPercentage > 0;
      const isAlreadyActive = user.isSubscriptionActive;
      const willBeActive = isLoyaltyEnabled && (isAlreadyActive || (totalAfterCoupon >= subConfig.activationThreshold));

      if (willBeActive) {
        // If not already active, activate it now (atomic update)
        if (!isAlreadyActive) {
          user.isSubscriptionActive = true;
          await user.save({ session });
        }

        // Calculate reward on the remaining amount paid
        const payableAmount = totalAfterCoupon - walletAmountUsed;
        earnedRewardAmount = Math.floor(payableAmount * (subConfig.rewardPercentage / 100));
      }
    }

    // 6. Create the order
    const assignedWarehouse = resolveWarehouse(settings?.courierConfig, detectedWarehouseId);
    const [newOrder] = (await Order.create(
      [
        {
          user: user?._id,
          items: validatedItems,
          warehouseId: assignedWarehouse?.id || undefined,
          warehouseName: assignedWarehouse?.name || undefined,
          deliveryCharge: serverComputedDeliveryCharge,
          totalAmount: baseTotal,
          walletAmountUsed,
          couponCode: couponDiscountAmount > 0 ? couponCode?.toUpperCase() : undefined,
          couponDiscountAmount,
          isComboOrder: Boolean(activeCombo),
          comboOfferId: activeCombo ? activeCombo._id : undefined,
          comboName: activeCombo ? activeCombo.name : undefined,
          comboDiscountAmount,
          earnedRewardAmount,
          shippingAddress,
          paymentMethod,
          paymentStatus: 'Pending',
          status: 'Order Placed',
          transactionId: paymentMethod === 'Online' ? `ORDER-${crypto.randomUUID().replace(/-/g, '').toUpperCase().slice(0, 16)}` : undefined,
          shortId: crypto.randomBytes(4).toString('hex').toUpperCase(),
          manualPaymentDetails,
          customerNote: resolvedCustomerNote,
          internalNote: resolvedInternalNote,
          isCreditOrder: !!isCreditOrder,
          expectedPaymentDate: expectedPaymentDate ? new Date(expectedPaymentDate) : undefined,
          fbp: fbp || undefined,
          fbc: fbc || undefined,
          clientIp: clientIp || undefined,
          clientUserAgent: clientUserAgent || undefined,
          eventSourceUrl: resolvedEventSourceUrl || undefined,
          purchaseEventSent: false,
        },
      ],
      { session }
    )) as any;

    // Link transaction to order ID if we had one
    if (walletTxId) {
      await WalletTransaction.findOneAndUpdate(
        { _id: walletTxId },
        { orderId: newOrder._id },
        { session }
      );
    }

    await session.commitTransaction();

    // Delete matching abandoned cart on successful purchase
    try {
      const cleanPhone = shippingAddress.phone.replace(/\s+/g, '').trim();
      const AbandonedCart = (await import('@/models/AbandonedCart')).default;
      await AbandonedCart.findOneAndDelete({ phone: cleanPhone });
    } catch (e) {
      console.error('Failed to delete matching abandoned cart:', e);
    }

    // Surgically revalidate & purge Cloudflare ONLY for ordered products whose stock just hit 0
    try {
      const orderedProductIds = Array.from(new Set(validatedItems.map((it: any) => it.product)));
      const checkedProducts = await Product.find({ _id: { $in: orderedProductIds } })
        .select('slug stock variants.stock')
        .lean();
      const outOfStockSlugs = checkedProducts
        .filter((p: any) => {
          const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
          return (p.stock ?? 0) <= 0 || (hasVariants && p.variants.every((v: any) => (v.stock ?? 0) <= 0));
        })
        .map((p: any) => p.slug)
        .filter(Boolean);

      if (outOfStockSlugs.length > 0) {
        const { revalidatePath, revalidateTag } = await import('next/cache');
        const { purgeOutOfStockProductUrls, purgePathsForOrigins, getMotherOrigins } = await import('@/lib/cloudflareCache');
        for (const slug of outOfStockSlugs) {
          revalidatePath(`/product/${slug}`);
        }
        await purgeOutOfStockProductUrls(outOfStockSlugs);

        // Surgically revalidate & purge ONLY combos containing newly out-of-stock products
        const outOfStockIds = checkedProducts
          .filter((p: any) => {
            const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
            return hasVariants
              ? p.variants.every((v: any) => (v.stock ?? 0) <= 0)
              : (p.stock ?? 0) <= 0;
          })
          .map((p: any) => p._id);

        if (outOfStockIds.length > 0) {
          const affectedCombos = await ComboOffer.find({
            products: { $in: outOfStockIds },
            isActive: true,
          })
            .select('slug')
            .lean();

          if (affectedCombos.length > 0) {
            revalidateTag('combos', 'max');
            const comboPaths = Array.from(
              new Set(['/', '/combo-offer', ...affectedCombos.map((cb: any) => `/combo/${cb.slug}`)])
            );
            for (const cp of comboPaths) revalidatePath(cp, 'page');
            await purgePathsForOrigins(getMotherOrigins(), comboPaths).catch(() => {});
          }
        }
      }
    } catch (e) {
      console.error('Failed to purge out-of-stock product cache:', e);
    }

    // Dispatch Admin Notification & Desktop/Mobile Web Push
    try {
      const { createAdminNotification } = await import('@/lib/notifications');
      const totalItemCount = validatedItems.reduce((sum, item) => sum + item.quantity, 0);
      await createAdminNotification({
        title: `🎉 নতুন অর্ডার এসেছে! (#${newOrder.shortId})`,
        message: `${shippingAddress.fullName} (${shippingAddress.phone}) — ৳${baseTotal.toLocaleString()} (${totalItemCount}টি আইটেম, ${paymentMethod})`,
        type: 'order',
        link: '/admin/orders',
        sendPush: true,
      });
    } catch (notifErr) {
      console.error('Failed to dispatch order notification:', notifErr);
    }

    // Auto-fetch & save BD Courier fraud score once on order placement (guaranteed to complete on Vercel Serverless)
    after(async () => {
      await ensureFraudCheckCached(shippingAddress?.phone);
    });

    return NextResponse.json(newOrder, { status: 201 });

  } catch (error: any) {
    if (session) {
      await session.abortTransaction();
    }

    // Manual Rollback Fallback (Crucial for non-replica set MongoDB)
    if (successfulDeductions.length > 0) {
      console.log('Attempting manual stock restoration for failed order...');
      for (const ded of successfulDeductions) {
        try {
          if (ded.variantId) {
            await Product.updateOne(
              { _id: ded.productId, "variants._id": ded.variantId },
              { $inc: { "variants.$.stock": ded.quantity } }
            );
          } else {
            await Product.updateOne(
              { _id: ded.productId },
              { $inc: { stock: ded.quantity } }
            );
          }
        } catch (rollbackErr) {
          console.error('Critical: Manual rollback failed for product:', ded.productId, rollbackErr);
        }
      }
    }

    console.error('Error creating order (Combo Discount):', error);
    const isClientError = error instanceof StockError;
    return NextResponse.json({
      message: isClientError ? error.message : 'Internal Server Error'
    }, { status: isClientError ? 400 : 500 });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

// GET orders
// If current user is Admin and ?all=true, returns ALL orders
// Otherwise returns only orders for the current user
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session || !session.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const fetchAll = searchParams.get('all') === 'true';
    const userRole = (session.user as any)?.role;
    const isAdmin = ['admin', 'super_admin', 'manager', 'store_manager'].includes(userRole);
    const isStoreManager = userRole === 'store_manager';

    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.max(1, parseInt(searchParams.get('limit') || '20'));
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const fromDate = searchParams.get('from') || '';
    const toDate = searchParams.get('to') || '';
    const filterLastContacted = searchParams.get('filterLastContacted') || '';
    const warehouseIdParam = searchParams.get('warehouseId') || '';

    await connectToDatabase();

    let query: any = { deletedAt: null };
    if (fetchAll && isAdmin) {
      if (isStoreManager) {
        const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 }).select('courierConfig').lean() as any;
        const myWarehouses = getWarehousesForManager(settingsDoc?.courierConfig, (session.user as any)?.id);
        const myWhIds = myWarehouses.map((w) => w.id);
        if (myWhIds.length === 0) {
          return NextResponse.json({
            orders: [],
            totalCount: 0,
            page,
            totalPages: 0,
            counts: { all: 0, placed: 0, confirmed: 0, paid: 0, hold: 0, ready: 0, released: 0, delivered: 0, cancelled: 0, credit: 0, due: 0 },
          });
        }
        const allowedFilterIds =
          warehouseIdParam && warehouseIdParam !== 'all' && myWhIds.includes(warehouseIdParam)
            ? [warehouseIdParam]
            : myWhIds;
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { warehouseId: { $in: allowedFilterIds } },
            { 'shippingDetails.courierAccountId': { $in: allowedFilterIds } },
          ],
        });
      } else if (warehouseIdParam && warehouseIdParam !== 'all') {
        query.$and = query.$and || [];
        if (warehouseIdParam === 'unassigned') {
          query.$and.push({
            $and: [
              { $or: [{ warehouseId: { $exists: false } }, { warehouseId: null }, { warehouseId: '' }] },
              { $or: [{ 'shippingDetails.courierAccountId': { $exists: false } }, { 'shippingDetails.courierAccountId': null }, { 'shippingDetails.courierAccountId': '' }] },
            ],
          });
        } else {
          query.$and.push({
            $or: [
              { warehouseId: warehouseIdParam },
              { 'shippingDetails.courierAccountId': warehouseIdParam },
            ],
          });
        }
      }
      if (status && status !== 'All') {
        if (status === 'Credit') {
          query.$and = query.$and || [];
          query.$and.push({
            $or: [{ paymentMethod: 'Credit' }, { isCreditOrder: true }]
          });
        } else if (status === 'Due') {
          query.$and = query.$and || [];
          query.$and.push({
            $or: [{ paymentMethod: 'Credit' }, { isCreditOrder: true }],
            paymentStatus: { $ne: 'Paid' }
          });
        } else {
          query.status = status;
        }
      }
      if (fromDate || toDate) {
        query.createdAt = {};
        if (fromDate) query.createdAt.$gte = new Date(fromDate);
        if (toDate) {
          const end = new Date(toDate);
          end.setHours(23, 59, 59, 999);
          query.createdAt.$lte = end;
        }
      }
      if (filterLastContacted && filterLastContacted !== 'all') {
        query.$and = query.$and || [];
        if (filterLastContacted === 'never') {
          query.$and.push({
            $or: [{ lastContactedAt: { $exists: false } }, { lastContactedAt: null }],
          });
        } else {
          const days = parseInt(filterLastContacted, 10);
          if (!isNaN(days)) {
            const limitDate = new Date();
            limitDate.setDate(limitDate.getDate() - days);
            query.$and.push({
              $or: [
                { lastContactedAt: { $lt: limitDate } },
                { lastContactedAt: { $exists: false } },
                { lastContactedAt: null },
              ],
            });
          }
        }
      }
      if (search) {
        const userIds = await User.find({
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
          ]
        }).select('_id');
        
        const searchConditions: any[] = [
          { "shippingAddress.fullName": { $regex: search, $options: 'i' } },
          { "shippingAddress.phone": { $regex: search, $options: 'i' } }
        ];

        if (mongoose.Types.ObjectId.isValid(search)) {
          searchConditions.push({ _id: search });
        } else if (search.length >= 8) {
          searchConditions.push({ shortId: { $regex: search, $options: 'i' } });
        }

        if (userIds.length > 0) {
          searchConditions.push({ user: { $in: userIds.map(u => u._id) } });
        }

        query.$and = query.$and || [];
        query.$and.push({ $or: searchConditions });
      }
    } else {
      const userId = (session.user as any).id;
      if (!userId) {
        return NextResponse.json({ message: 'User ID missing from session' }, { status: 400 });
      }
      query = { user: userId, deletedAt: null };
    }

    const totalCount = await Order.countDocuments(query);
    
    // Get counts for each status to display in tabs
    let counts = {
      all: 0,
      placed: 0,
      confirmed: 0,
      paid: 0,
      hold: 0,
      ready: 0,
      released: 0,
      delivered: 0,
      cancelled: 0,
      credit: 0,
      due: 0
    };

    if (fetchAll && isAdmin) {
      const countQuery = { ...query };
      delete countQuery.status; // Remove status filter to count all
      // If status was Credit or Due, also remove the condition added to $and
      if (countQuery.$and) {
        countQuery.$and = countQuery.$and.filter((cond: any) => {
          if (cond.$or && cond.$or.some((o: any) => o.paymentMethod === 'Credit' || o.isCreditOrder === true)) {
            return false;
          }
          return true;
        });
        if (countQuery.$and.length === 0) {
          delete countQuery.$and;
        }
      }

      const statusCounts = await Order.aggregate([
        { $match: countQuery },
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]);

      const totalAll = await Order.countDocuments(countQuery);
      counts.all = totalAll;

      statusCounts.forEach((sc: any) => {
        if (sc._id === 'Order Placed') counts.placed = sc.count;
        else if (sc._id === 'Confirmed') counts.confirmed = sc.count;
        else if (sc._id === 'Paid') counts.paid = sc.count;
        else if (sc._id === 'Hold') counts.hold = sc.count;
        else if (sc._id === 'Ready for Delivery') counts.ready = sc.count;
        else if (sc._id === 'Released for Delivery') counts.released = sc.count;
        else if (sc._id === 'Delivered') counts.delivered = sc.count;
        else if (sc._id === 'Cancelled') counts.cancelled = sc.count;
      });

      // Count Credit orders
      const creditQuery = {
        ...countQuery,
        $and: [
          ...(countQuery.$and || []),
          { $or: [{ paymentMethod: 'Credit' }, { isCreditOrder: true }] }
        ]
      };
      counts.credit = await Order.countDocuments(creditQuery);

      // Count Due orders
      const dueQuery = {
        ...countQuery,
        $and: [
          ...(countQuery.$and || []),
          { $or: [{ paymentMethod: 'Credit' }, { isCreditOrder: true }], paymentStatus: { $ne: 'Paid' } }
        ]
      };
      counts.due = await Order.countDocuments(dueQuery);
    }
    
    let ordersQuery = Order.find(query).sort({ createdAt: -1 });

    if (fetchAll && isAdmin) {
      ordersQuery = ordersQuery.skip((page - 1) * limit).limit(limit);
    }

    const orders = await ordersQuery.populate('user', 'name email');

    let processedOrders = orders;
    if (fetchAll && isAdmin) {
      processedOrders = await Promise.all(orders.map(async (order: any) => {
        const phone = order.shippingAddress?.phone;
        if (!phone) return { ...order.toObject(), isRepeat: false, isDuplicate: false };

        const otherOrders = await Order.find({
          "shippingAddress.phone": phone,
          _id: { $ne: order._id },
          deletedAt: null
        }).select('items');

        if (otherOrders.length === 0) {
          return { ...order.toObject(), isRepeat: false, isDuplicate: false };
        }

        const isDuplicate = otherOrders.some(other => {
          if (other.items.length !== order.items.length) return false;
          return order.items.every((item: any) => {
            return other.items.some((otherItem: any) => {
              return String(otherItem.product) === String(item.product) &&
                     String(otherItem.color || '') === String(item.color || '') &&
                     String(otherItem.size || '') === String(item.size || '') &&
                     otherItem.quantity === item.quantity;
            });
          });
        });

        return {
          ...order.toObject(),
          isRepeat: true,
          isDuplicate
        };
      })) as any[];
    }

    if (fetchAll && isAdmin) {
      // Attach productSlug to each order item so admin order list can link to product pages
      const productIdSet = new Set<string>();
      for (const ord of processedOrders as any[]) {
        for (const it of ord.items || []) {
          const pid = String(it?.product?._id || it?.product || '');
          if (mongoose.Types.ObjectId.isValid(pid)) productIdSet.add(pid);
        }
      }
      if (productIdSet.size > 0) {
        const products = await Product.find({ _id: { $in: Array.from(productIdSet) } })
          .select('slug')
          .lean();
        const slugMap = new Map<string, string>();
        for (const p of products as any[]) {
          if (p?._id && p?.slug) slugMap.set(String(p._id), String(p.slug));
        }
        processedOrders = (processedOrders as any[]).map((ord: any) => ({
          ...ord,
          items: (ord.items || []).map((it: any) => {
            const pid = String(it?.product?._id || it?.product || '');
            const slug = slugMap.get(pid);
            return slug ? { ...it, productSlug: slug } : it;
          }),
        }));
      }

      processedOrders = await attachFraudCheckToOrders(processedOrders);
      return NextResponse.json({
        orders: processedOrders,
        totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit),
        counts
      });
    }

    return NextResponse.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

