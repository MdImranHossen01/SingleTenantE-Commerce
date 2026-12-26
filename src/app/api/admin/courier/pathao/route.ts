import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import '@/models/Product';
import GlobalSettings from '@/models/GlobalSettings';
import { PathaoProvider } from '@/lib/shipping/providers/pathao';
import { resolveWarehouse, getWarehousesForManager } from '@/lib/steadfastAccounts';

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
    const pathaoConfig = settings?.courierConfig?.pathao;

    if (!pathaoConfig?.apiToken) {
      return NextResponse.json(
        {
          message:
            'Pathao API V2.0 Token is not configured in Marketing & Courier Settings.',
        },
        { status: 400 }
      );
    }

    const provider = new PathaoProvider({
      apiToken: pathaoConfig.apiToken,
      storeId: pathaoConfig.storeId,
      isSandbox: pathaoConfig.isSandbox,
    });

    const searchParams = req.nextUrl.searchParams;
    const type = searchParams.get('type') || searchParams.get('action') || 'stores';
    const cityId = searchParams.get('cityId') || searchParams.get('city_id');
    const zoneId = searchParams.get('zoneId') || searchParams.get('zone_id');

    if (type === 'stores') {
      const stores = await provider.getStores();
      return NextResponse.json({ stores });
    } else if (type === 'cities') {
      const cities = await provider.getCities();
      return NextResponse.json({ cities });
    } else if (type === 'zones' && cityId) {
      const zones = await provider.getZones(cityId);
      return NextResponse.json({ zones });
    } else if (type === 'areas' && zoneId) {
      const areas = await provider.getAreas(zoneId);
      return NextResponse.json({ areas });
    }

    return NextResponse.json({ message: 'Invalid query parameters' }, { status: 400 });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Error communicating with Pathao';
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
    const { orderIds, city_id, zone_id, area_id, store_id, note, weight, courierAccountId } = body;

    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return NextResponse.json({ message: 'Order IDs are required' }, { status: 400 });
    }

    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    const pathaoConfig = settings?.courierConfig?.pathao;

    if (!pathaoConfig?.apiToken) {
      return NextResponse.json(
        {
          message:
            'Pathao API V2.0 Token is not configured in Marketing & Courier Settings.',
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
        const resolvedStoreId = store_id || resolvedWarehouse?.pathaoStoreId || pathaoConfig.storeId;

        const provider = new PathaoProvider({
          apiToken: pathaoConfig.apiToken,
          storeId: resolvedStoreId,
          isSandbox: pathaoConfig.isSandbox,
        });

        const addr = order.shippingAddress || ({} as Record<string, string>);
        const addressParts = [addr.street, addr.city, addr.state, addr.zipCode].filter(Boolean);
        const itemsSummary = (order.items || [])
          .map((i: { name: string; quantity: number }) => `${i.name} (${i.quantity}x)`)
          .join(', ');

        const finalNote =
          note ||
          `Order #${order.shortId || order._id.toString().slice(-8).toUpperCase()} - ${itemsSummary.slice(0, 100)}`;

        const shippingData = {
          invoice: order.shortId || order._id.toString().slice(-8).toUpperCase(),
          recipient_name: addr.fullName || 'Customer',
          recipient_phone: addr.phone ? addr.phone.replace(/\D/g, '').slice(-11) : '',
          recipient_address: addressParts.join(', ') || 'Address not provided',
          cod_amount: order.paymentStatus === 'Paid' ? 0 : order.totalAmount || 0,
          note: finalNote,
          store_id: resolvedStoreId,
          ...(city_id ? { city_id } : {}),
          ...(zone_id ? { zone_id } : {}),
          ...(area_id ? { area_id } : {}),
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
            courierName: 'Pathao',
            ...(resolvedWarehouse ? { courierAccountId: resolvedWarehouse.id, courierAccountName: resolvedWarehouse.name } : {}),
            consignmentId: response.consignment_id?.toString(),
            trackingId: response.tracking_code?.toString(),
            trackingUrl: response.tracking_url,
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
            message: response.message || 'Pathao booking rejected',
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Pathao booking failed';
        results.push({ id: orderId, success: false, message: msg });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.length - successCount;

    return NextResponse.json({
      message: `Processed ${results.length} order(s) via Pathao. Success: ${successCount}, Failed: ${failCount}`,
      results,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ message: errMsg }, { status: 500 });
  }
}
