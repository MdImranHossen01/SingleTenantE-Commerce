import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import '@/models/Product';
import GlobalSettings from '@/models/GlobalSettings';
import { RedXProvider } from '@/lib/shipping/providers/redx';
import {
  resolveWarehouse,
  resolveRedxApiKey,
  hasAnyRedxConfig,
  getWarehousesForManager,
} from '@/lib/steadfastAccounts';

function computeOrderWeight(
  items: Array<{
    quantity?: number;
    color?: string;
    size?: string;
    product?: { weight?: number; variants?: Array<{ color?: string; size?: string; weight?: number }> } | unknown;
  }> = []
): number {
  let total = 0;
  let hasExplicitWeight = false;
  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const prod =
      item.product && typeof item.product === 'object'
        ? (item.product as { weight?: number; variants?: Array<{ color?: string; size?: string; weight?: number }> })
        : null;
    let unitWeight: number | undefined;
    if (prod && Array.isArray(prod.variants) && prod.variants.length > 0) {
      const matched = prod.variants.find(
        (v) =>
          (!item.color || String(v.color || '').trim().toLowerCase() === String(item.color).trim().toLowerCase()) &&
          (!item.size || String(v.size || '').trim().toLowerCase() === String(item.size).trim().toLowerCase())
      );
      if (matched && Number(matched.weight) > 0) {
        unitWeight = Number(matched.weight);
      }
    }
    if (unitWeight === undefined && prod && Number(prod.weight) > 0) {
      unitWeight = Number(prod.weight);
    }
    if (unitWeight !== undefined && unitWeight > 0) {
      hasExplicitWeight = true;
      total += unitWeight * qty;
    } else {
      total += 0.5 * qty;
    }
  }
  if (!hasExplicitWeight || total <= 0) return 0.5;
  return Math.round(total * 100) / 100;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as { role?: string })?.role;
    if (!session || !role || !['admin', 'super_admin', 'manager', 'store_manager'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    const redxConfig = settings?.courierConfig?.redx;
    const searchParams = req.nextUrl.searchParams;
    const warehouseIdParam = searchParams.get('warehouseId') || searchParams.get('accountId') || undefined;
    const resolvedApiKey = resolveRedxApiKey(settings?.courierConfig, warehouseIdParam);

    if (!resolvedApiKey) {
      return NextResponse.json(
        {
          message: 'RedX API key is not configured in Marketing & Courier Settings.',
        },
        { status: 400 }
      );
    }

    const provider = new RedXProvider({
      apiKey: resolvedApiKey,
      isSandbox: redxConfig?.isSandbox,
    });

    const type = searchParams.get('type') || searchParams.get('action') || 'areas';
    if (type === 'stores' || type === 'pickup_stores') {
      const stores = await provider.getPickupStores();
      return NextResponse.json({ stores: stores || [] });
    }

    const postCode =
      searchParams.get('post_code') || searchParams.get('postCode') || undefined;
    const district =
      searchParams.get('district') || searchParams.get('district_name') || undefined;
    const search = searchParams.get('search')?.toLowerCase()?.trim() || undefined;

    let areas = await provider.getAreas(postCode, district);

    if (search && Array.isArray(areas)) {
      areas = areas.filter(
        (a: {
          name?: string;
          post_code?: string | number;
          district_name?: string;
          zone_name?: string;
        }) =>
          (a.name && a.name.toLowerCase().includes(search)) ||
          (a.post_code && String(a.post_code).includes(search)) ||
          (a.district_name && a.district_name.toLowerCase().includes(search)) ||
          (a.zone_name && a.zone_name.toLowerCase().includes(search))
      );
    }

    return NextResponse.json({ areas: areas || [] });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Error communicating with RedX';
    return NextResponse.json({ message: errMsg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as { role?: string })?.role;
    if (!session || !role || !['admin', 'super_admin', 'manager', 'store_manager'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { orderIds, area_id, note, weight, courierAccountId, pickup_store_id } = body;

    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return NextResponse.json({ message: 'Order IDs are required' }, { status: 400 });
    }

    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    const redxConfig = settings?.courierConfig?.redx;

    if (!hasAnyRedxConfig(settings?.courierConfig)) {
      return NextResponse.json(
        {
          message: 'RedX API Key is not configured in Marketing & Courier Settings.',
        },
        { status: 400 }
      );
    }

    const isWarehouseManager = role === 'store_manager';
    const allowedWarehouseIds = isWarehouseManager
      ? new Set(getWarehousesForManager(settings?.courierConfig, session.user?.id).map((w) => w.id))
      : null;

    const results = [];

    for (const orderId of orderIds) {
      try {
        const order = await Order.findById(orderId).populate('items.product', 'weight variants courierAccountId');
        if (!order) {
          results.push({ id: orderId, success: false, message: 'Order not found' });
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
          results.push({
            id: orderId,
            success: false,
            message: 'Order already booked with courier',
          });
          continue;
        }

        const firstProductWh = (order.items || []).find((i: any) => i?.product?.courierAccountId)?.product
          ? ((order.items || []).find((i: any) => i?.product?.courierAccountId)?.product as any)?.courierAccountId
          : undefined;
        let targetWhId = courierAccountId || order.warehouseId || firstProductWh;
        if (isWarehouseManager && allowedWarehouseIds && (!targetWhId || !allowedWarehouseIds.has(targetWhId))) {
          targetWhId = order.warehouseId || Array.from(allowedWarehouseIds)[0];
        }
        const resolvedWarehouse = resolveWarehouse(settings?.courierConfig, targetWhId);
        const resolvedPickupStoreId = pickup_store_id || resolvedWarehouse?.redxPickupStoreId || undefined;
        const orderRedxApiKey = resolveRedxApiKey(settings?.courierConfig, resolvedWarehouse?.id || targetWhId);

        if (!orderRedxApiKey) {
          results.push({ id: orderId, success: false, message: 'RedX API Key not configured for this warehouse' });
          continue;
        }

        const provider = new RedXProvider({
          apiKey: orderRedxApiKey,
          isSandbox: redxConfig?.isSandbox,
        });

        const addr = order.shippingAddress || ({} as Record<string, string>);
        const addressParts = [addr.street, addr.city, addr.state, addr.zipCode].filter(Boolean);
        const itemsSummary = (order.items || [])
          .map((i: { name: string; quantity: number }) => `${i.name} (${i.quantity}x)`)
          .join(', ');

        const finalNote = (
          note ||
          `Order #${order.shortId || order._id.toString().slice(-8).toUpperCase()} - ${itemsSummary.slice(0, 80)}`
        ).slice(0, 160);

        const shippingData: any = {
          invoice: order.shortId || order._id.toString().slice(-8).toUpperCase(),
          recipient_name: addr.fullName || 'Customer',
          recipient_phone: addr.phone ? addr.phone.replace(/\D/g, '').slice(-11) : '',
          recipient_address: addressParts.join(', ') || 'Address not provided',
          cod_amount: order.paymentStatus === 'Paid' ? 0 : order.totalAmount || 0,
          note: finalNote,
          area_id: area_id || 1,
          ...(resolvedPickupStoreId ? { store_id: resolvedPickupStoreId, pickup_store_id: resolvedPickupStoreId } : {}),
          item_weight: Number(weight) > 0 ? Number(weight) : computeOrderWeight(order.items),
          item_quantity:
            (order.items || []).reduce(
              (acc: number, i: { quantity?: number }) => acc + (i.quantity || 1),
              0
            ) || 1,
          item_description: itemsSummary.slice(0, 100) || 'Parcel',
        };

        const response = await provider.createOrder(shippingData);

        if (response.success) {
          order.shippingDetails = {
            courierName: 'RedX',
            ...(resolvedWarehouse ? { courierAccountId: resolvedWarehouse.id, courierAccountName: resolvedWarehouse.name } : {}),
            consignmentId: response.consignment_id?.toString(),
            trackingId: response.tracking_code?.toString(),
            trackingUrl:
              response.tracking_url ||
              `https://redx.com.bd/track-parcel/?trackingId=${response.tracking_code}`,
            courierStatus: response.status || 'Pending',
            deliveryNote: finalNote,
          };

          if (!order.warehouseId && resolvedWarehouse) {
            order.warehouseId = resolvedWarehouse.id;
            order.warehouseName = resolvedWarehouse.name;
          }

          if (['Confirmed', 'Paid', 'Order Placed'].includes(order.status)) {
            order.status = 'Ready for Delivery';
          }

          await order.save();

          results.push({
            id: orderId,
            success: true,
            consignment_id: response.consignment_id,
            tracking_code: response.tracking_code,
          });
        } else {
          results.push({
            id: orderId,
            success: false,
            message: response.message || 'RedX booking rejected',
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'RedX booking failed';
        results.push({ id: orderId, success: false, message: msg });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.length - successCount;

    return NextResponse.json({
      message: `Processed ${results.length} order(s) via RedX. Success: ${successCount}, Failed: ${failCount}`,
      results,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ message: errMsg }, { status: 500 });
  }
}
