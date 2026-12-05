import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import GlobalSettings from '@/models/GlobalSettings';
import { auth } from '@/auth';
import { sendOrderPurchaseCapi } from '@/lib/facebook-capi';

const ALLOWED_ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Paid',
  'Ready for Delivery',
  'Released for Delivery',
  'Delivered',
  'Cancelled',
] as const;

function buildCorsHeaders(req: NextRequest): HeadersInit {
  const origin = req.headers.get('origin') || '';
  const allowOrigin =
    origin === 'https://web.whatsapp.com' ||
    origin.startsWith('chrome-extension://') ||
    origin.startsWith('http://localhost:')
      ? origin
      : 'https://web.whatsapp.com';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-sync-secret',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function normalizePhoneTail(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function buildPhoneRegex(tail10: string): RegExp {
  const pattern = tail10.split('').join('[\\s\\-]*');
  return new RegExp(pattern);
}

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const configuredSecret = process.env.WHATSAPP_SYNC_SECRET?.trim();
  const headerSecret = req.headers.get('x-sync-secret')?.trim();
  const querySecret = req.nextUrl.searchParams.get('secret')?.trim();

  if (configuredSecret && (headerSecret === configuredSecret || querySecret === configuredSecret)) {
    return true;
  }

  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    const email = session?.user?.email?.toLowerCase();
    if (
      role === 'admin' ||
      role === 'super_admin' ||
      role === 'manager' ||
      role === 'moderator' ||
      email === 'imranshuvo101@gmail.com'
    ) {
      return true;
    }
  } catch {
    // ignore
  }

  return false;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(req) });
}

/**
 * GET /api/admin/whatsapp-sync
 * - ?ping=1              -> Test connection & return store name
 * - ?phone=+88017...     -> Fetch customer's recent orders + risk stats (total, delivered, cancelled)
 */
export async function GET(req: NextRequest) {
  const corsHeaders = buildCorsHeaders(req);

  if (!(await isAuthorized(req))) {
    return NextResponse.json(
      { ok: false, message: 'Unauthorized. Log in as Admin on your store or set Sync Secret.' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    await connectToDatabase();
    const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 }).select('brandName').lean();
    const storeName = (settingsDoc as any)?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';

    if (req.nextUrl.searchParams.get('ping') === '1') {
      return NextResponse.json(
        { ok: true, storeName, allowedStatuses: ALLOWED_ORDER_STATUSES },
        { headers: corsHeaders }
      );
    }

    const phone = req.nextUrl.searchParams.get('phone')?.trim() || '';
    const tail = normalizePhoneTail(phone);
    if (tail.length < 8) {
      return NextResponse.json(
        { ok: false, matched: false, message: 'Invalid phone number' },
        { status: 400, headers: corsHeaders }
      );
    }

    const orders = await Order.find({
      'shippingAddress.phone': { $regex: buildPhoneRegex(tail) },
      deletedAt: null,
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select(
        '_id shortId status paymentStatus totalAmount deliveryCharge items shippingAddress shippingDetails purchaseEventSent createdAt updatedAt'
      )
      .lean();

    if (!orders || orders.length === 0) {
      return NextResponse.json(
        { ok: true, matched: false, storeName, latestOrder: null, orders: [], stats: null },
        { headers: corsHeaders }
      );
    }

    const deliveredCount = orders.filter((o: any) => o.status === 'Delivered').length;
    const cancelledCount = orders.filter((o: any) => o.status === 'Cancelled').length;
    const totalSpent = orders
      .filter((o: any) => o.status !== 'Cancelled')
      .reduce((sum: number, o: any) => sum + (Number(o.totalAmount) || 0), 0);

    return NextResponse.json(
      {
        ok: true,
        matched: true,
        storeName,
        latestOrder: orders[0],
        orders: orders.slice(0, 5),
        stats: {
          totalOrders: orders.length,
          deliveredCount,
          cancelledCount,
          totalSpent,
        },
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[Store WhatsApp Sync GET Error]:', error);
    return NextResponse.json(
      { ok: false, message: error?.message || 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * POST /api/admin/whatsapp-sync
 * Updates an order's status directly from WhatsApp Web Chrome Extension.
 * Body: { orderId: string, status: string }
 */
export async function POST(req: NextRequest) {
  const corsHeaders = buildCorsHeaders(req);

  if (!(await isAuthorized(req))) {
    return NextResponse.json(
      { ok: false, message: 'Unauthorized' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    await connectToDatabase();
    const body = await req.json();
    const orderId = String(body?.orderId || '').trim();
    const status = typeof body?.status === 'string' ? body.status.trim() : '';
    const markContacted = body?.markContacted === true;

    if (!orderId || (!status && !markContacted)) {
      return NextResponse.json(
        { ok: false, message: 'orderId and status (or markContacted) are required' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (status && !ALLOWED_ORDER_STATUSES.includes(status as any)) {
      return NextResponse.json(
        { ok: false, message: `Invalid order status "${status}"` },
        { status: 400, headers: corsHeaders }
      );
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json(
        { ok: false, message: 'Order not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    const prevStatus = order.status;
    if (status) {
      order.status = status as any;
      if (status === 'Paid' || status === 'Delivered') {
        order.paymentStatus = 'Paid';
      }
    }
    order.lastContactedAt = new Date();
    order.contactedToday = true;
    await order.save();

    // Fire Meta CAPI Purchase when manually confirmed (same rule as /api/orders/[slug])
    let purchaseCapiSent = false;
    if (status === 'Confirmed' && prevStatus !== 'Confirmed' && !order.purchaseEventSent) {
      try {
        const capiResult = await sendOrderPurchaseCapi(order);
        if (capiResult?.sent) {
          purchaseCapiSent = true;
        }
      } catch (capiErr) {
        console.error('[Store WhatsApp Sync CAPI Error]:', capiErr);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        purchaseCapiSent,
        order: {
          _id: order._id,
          shortId: order.shortId,
          status: order.status,
          paymentStatus: order.paymentStatus,
          totalAmount: order.totalAmount,
          shippingDetails: order.shippingDetails,
        },
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[Store WhatsApp Sync POST Error]:', error);
    return NextResponse.json(
      { ok: false, message: error?.message || 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
