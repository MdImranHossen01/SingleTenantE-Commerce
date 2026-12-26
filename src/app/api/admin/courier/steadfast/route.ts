import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import '@/models/Product';
import GlobalSettings from '@/models/GlobalSettings';
import { createSteadfastOrder } from '@/lib/steadfast';
import {
  getSteadfastAccounts,
  resolveSteadfastAccount,
  getWarehousesForManager,
} from '@/lib/steadfastAccounts';

/**
 * Admin API to send orders to Steadfast Courier (Multi-Warehouse)
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (!session || !session.user || !(['admin', 'super_admin', 'manager', 'store_manager'].includes(role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { orderIds, courierAccountId, note } = body;

    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return NextResponse.json({ message: 'Valid Order IDs are required' }, { status: 400 });
    }

    await connectToDatabase();

    const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    if (!settingsDoc) {
      return NextResponse.json({ message: 'Global settings not found.' }, { status: 404 });
    }
    const settings = settingsDoc.toObject({ getters: true });

    const allAccounts = getSteadfastAccounts(settings.courierConfig);
    if (allAccounts.length === 0) {
      return NextResponse.json({
        message: 'Steadfast API credentials are not configured in your settings.'
      }, { status: 400 });
    }

    const isWarehouseManager = role === 'store_manager';
    const allowedWarehouseIds = isWarehouseManager
      ? new Set(getWarehousesForManager(settings.courierConfig, session.user.id).map((w) => w.id))
      : null;

    const results = [];

    for (const orderId of orderIds) {
      try {
        const order = await Order.findOne({ _id: orderId }).populate('items.product', 'courierAccountId');

        if (!order) {
          results.push({ id: orderId, success: false, message: 'Order record not found' });
          continue;
        }

        if (isWarehouseManager) {
          const orderWhId = order.warehouseId || order.shippingDetails?.courierAccountId;
          if (!orderWhId || !allowedWarehouseIds?.has(orderWhId)) {
            results.push({ id: orderId, success: false, message: 'Access denied: Order belongs to another warehouse' });
            continue;
          }
        }

        if (order.shippingDetails?.consignmentId) {
          results.push({ id: orderId, success: false, message: 'This order has already been sent to Steadfast.' });
          continue;
        }

        const firstProductWh = (order.items || []).find((i: any) => i?.product?.courierAccountId)?.product
          ? ((order.items || []).find((i: any) => i?.product?.courierAccountId)?.product as any)?.courierAccountId
          : undefined;
        let targetWhId = courierAccountId || order.warehouseId || firstProductWh;
        if (isWarehouseManager && allowedWarehouseIds && (!targetWhId || !allowedWarehouseIds.has(targetWhId))) {
          targetWhId = order.warehouseId || Array.from(allowedWarehouseIds)[0];
        }

        const account = resolveSteadfastAccount(settings.courierConfig, targetWhId);
        if (!account?.apiKey || !account?.secretKey) {
          results.push({ id: orderId, success: false, message: 'Steadfast API credentials not configured for this warehouse.' });
          continue;
        }

        const itemsNote = order.items.map((i: any) => {
          const variantDesc = [i.color, i.size].filter(Boolean).join('/');
          return `${i.name}${variantDesc ? `(${variantDesc})` : ''}`;
        }).join(', ');

        const defaultNote = `Order #${order.shortId || order._id.toString().slice(-8).toUpperCase()} - ${itemsNote.slice(0, 100)}${itemsNote.length > 100 ? '...' : ''}`;
        const finalNote = (note && String(note).trim()) ? String(note).trim() : defaultNote;

        const payload = {
          invoice: order.shortId || order._id.toString().slice(-8).toUpperCase(),
          recipient_name: order.shippingAddress.fullName,
          recipient_phone: order.shippingAddress.phone,
          recipient_address: [order.shippingAddress.street, order.shippingAddress.city, order.shippingAddress.state].filter(Boolean).join(', '),
          cod_amount: order.paymentStatus === 'Paid' ? 0 : order.totalAmount,
          note: finalNote,
        };

        const response = await createSteadfastOrder(payload, {
          apiKey: account.apiKey,
          secretKey: account.secretKey,
        });

        order.shippingDetails = {
          courierName: 'Steadfast',
          courierAccountId: account.id,
          courierAccountName: account.name,
          consignmentId: response.consignment_id?.toString(),
          trackingId: response.tracking_code?.toString(),
          trackingUrl: response.tracking_code ? `https://steadfast.com.bd/t/${response.tracking_code}` : undefined,
          courierStatus: response.status,
          deliveryNote: finalNote,
        };

        if (!order.warehouseId) {
          order.warehouseId = account.id;
          order.warehouseName = account.name;
        }

        if (order.status === 'Confirmed' || order.status === 'Paid' || order.status === 'Order Placed') {
          order.status = 'Ready for Delivery';
        }

        await order.save();

        results.push({
          id: orderId,
          success: true,
          consignment_id: response.consignment_id,
          tracking_code: response.tracking_code,
          warehouseName: account.name,
        });
      } catch (err: any) {
        console.error(`Steadfast Processing Error for order ${orderId}:`, err.message);
        results.push({ id: orderId, success: false, message: err.message });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.length - successCount;

    return NextResponse.json({
      message: `Processed ${results.length} orders. Success: ${successCount}, Failed: ${failCount}`,
      results
    });

  } catch (error: any) {
    console.error('CRITICAL: Steadfast Route Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
