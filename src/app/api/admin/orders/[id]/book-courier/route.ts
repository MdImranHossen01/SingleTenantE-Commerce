import { NextRequest, NextResponse } from 'next/server';
import Order from '@/models/Order';
import '@/models/Product';
import GlobalSettings from '@/models/GlobalSettings';
import { SteadfastProvider } from '@/lib/shipping/providers/steadfast';
import { PathaoProvider } from '@/lib/shipping/providers/pathao';
import { RedXProvider } from '@/lib/shipping/providers/redx';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import {
  getSteadfastAccounts,
  resolveSteadfastAccount,
  resolveWarehouse,
  resolveRedxApiKey,
  hasAnyRedxConfig,
  getWarehousesForManager,
} from '@/lib/steadfastAccounts';

async function releaseBookingLock(id: string) {
  await Order.updateOne(
    { _id: id, 'shippingDetails.courierStatus': 'BOOKING_IN_PROGRESS' },
    { $unset: { 'shippingDetails.courierStatus': '' } }
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const session = await auth();
    const role = (session?.user as { role?: string })?.role;
    if (!session || !role || !['admin', 'super_admin', 'manager', 'store_manager'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    await connectToDatabase();

    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    if (!settings || !settings.courierConfig) {
      return NextResponse.json(
        { message: 'Courier service not configured in Settings.' },
        { status: 400 }
      );
    }

    const exists = await Order.findById(id).populate('items.product', 'courierAccountId');
    if (!exists) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    const isWarehouseManager = role === 'store_manager';
    const allowedWarehouseIds = isWarehouseManager
      ? new Set(getWarehousesForManager(settings.courierConfig, session.user?.id).map((w) => w.id))
      : null;

    if (isWarehouseManager) {
      const orderWhId = exists.warehouseId || exists.shippingDetails?.courierAccountId;
      if (!orderWhId || !allowedWarehouseIds?.has(orderWhId)) {
        return NextResponse.json(
          { message: 'Forbidden: Order belongs to another warehouse' },
          { status: 403 }
        );
      }
    }

    // Atomically claim the order to prevent concurrent booking requests
    const order = await Order.findOneAndUpdate(
      {
        _id: id,
        $and: [
          {
            $or: [
              { 'shippingDetails.trackingId': { $exists: false } },
              { 'shippingDetails.trackingId': null },
              { 'shippingDetails.trackingId': '' },
            ],
          },
          {
            $or: [
              { 'shippingDetails.consignmentId': { $exists: false } },
              { 'shippingDetails.consignmentId': null },
              { 'shippingDetails.consignmentId': '' },
            ],
          },
          {
            $or: [
              { 'shippingDetails.courierStatus': { $exists: false } },
              { 'shippingDetails.courierStatus': null },
              { 'shippingDetails.courierStatus': { $ne: 'BOOKING_IN_PROGRESS' } },
            ],
          },
        ],
      },
      {
        $set: {
          'shippingDetails.courierStatus': 'BOOKING_IN_PROGRESS',
        },
      },
      { new: true }
    ).populate('user');

    if (!order) {
      return NextResponse.json(
        { message: 'Courier already booked or booking in progress for this order' },
        { status: 409 }
      );
    }

    const { activeProvider, pathao, redx } = settings.courierConfig;
    const hasSteadfast = getSteadfastAccounts(settings.courierConfig).length > 0;
    const requestedProvider =
      body.provider ||
      body.courier ||
      (activeProvider && activeProvider !== 'none'
        ? activeProvider
        : hasSteadfast
          ? 'steadfast'
          : pathao?.apiToken
            ? 'pathao'
            : hasAnyRedxConfig(settings.courierConfig)
              ? 'redx'
              : 'none');

    const firstProductWh = (exists.items || []).find((i: any) => i?.product?.courierAccountId)?.product
      ? ((exists.items || []).find((i: any) => i?.product?.courierAccountId)?.product as any)?.courierAccountId
      : undefined;
    let targetWhId = body.courierAccountId || exists.warehouseId || firstProductWh;
    if (isWarehouseManager && allowedWarehouseIds && (!targetWhId || !allowedWarehouseIds.has(targetWhId))) {
      targetWhId = exists.warehouseId || Array.from(allowedWarehouseIds)[0];
    }

    const addr = order.shippingAddress || ({} as Record<string, string>);
    if (!addr.phone || addr.phone.trim() === '') {
      await releaseBookingLock(id);
      return NextResponse.json(
        { message: 'Recipient phone number is required for courier booking' },
        { status: 400 }
      );
    }

    const addressParts = [addr.street, addr.city, addr.state, addr.zipCode].filter(Boolean);
    if (addressParts.length === 0) {
      await releaseBookingLock(id);
      return NextResponse.json(
        { message: 'At least one address part (street, city, or zip) is required' },
        { status: 400 }
      );
    }

    const itemsSummary = (order.items || [])
      .map((i: { name: string; quantity: number }) => `${i.name} (${i.quantity}x)`)
      .join(', ');

    const finalNote = (
      body.note ||
      `Order #${order.shortId || order._id.toString().slice(-8).toUpperCase()} - ${order.paymentMethod || 'N/A'}`
    ).slice(0, 160);

    let resolvedWarehouse = resolveWarehouse(settings.courierConfig, targetWhId);

    const shippingData: any = {
      invoice: order.shortId || order._id.toString().slice(-8).toUpperCase(),
      recipient_name: addr.fullName || 'Customer',
      recipient_phone: addr.phone.replace(/\D/g, '').slice(-11),
      recipient_address: addressParts.join(', '),
      cod_amount: order.paymentStatus === 'Paid' ? 0 : order.totalAmount || 0,
      note: finalNote,
      store_id: body.store_id || resolvedWarehouse?.pathaoStoreId || pathao?.storeId,
      ...(body.city_id ? { city_id: body.city_id } : {}),
      ...(body.zone_id ? { zone_id: body.zone_id } : {}),
      ...(body.area_id ? { area_id: body.area_id } : {}),
      item_weight: Number(body.weight) || 0.5,
      item_quantity:
        (order.items || []).reduce(
          (acc: number, i: { quantity?: number }) => acc + (i.quantity || 1),
          0
        ) || 1,
      item_description: itemsSummary.slice(0, 100) || 'Parcel',
    };

    let provider = null;
    let courierName = '';

    if (requestedProvider === 'steadfast') {
      const sfAccount = resolveSteadfastAccount(settings.courierConfig, targetWhId);
      if (!sfAccount?.apiKey || !sfAccount?.secretKey) {
        await releaseBookingLock(id);
        return NextResponse.json(
          { message: 'Steadfast API credentials are missing in Marketing & Courier Settings.' },
          { status: 400 }
        );
      }
      resolvedWarehouse = sfAccount;
      provider = new SteadfastProvider(sfAccount.apiKey, sfAccount.secretKey);
      courierName = 'Steadfast';
    } else if (requestedProvider === 'pathao') {
      if (!pathao?.apiToken) {
        await releaseBookingLock(id);
        return NextResponse.json(
          { message: 'Pathao API V2.0 Token is missing in Marketing & Courier Settings.' },
          { status: 400 }
        );
      }
      const pathaoStoreId = body.store_id || resolvedWarehouse?.pathaoStoreId || pathao.storeId;
      shippingData.store_id = pathaoStoreId;
      provider = new PathaoProvider({
        apiToken: pathao.apiToken,
        storeId: pathaoStoreId,
        isSandbox: pathao.isSandbox,
      });
      courierName = 'Pathao';
    } else if (requestedProvider === 'redx') {
      const orderRedxKey = resolveRedxApiKey(settings.courierConfig, resolvedWarehouse?.id || targetWhId);
      if (!orderRedxKey) {
        await releaseBookingLock(id);
        return NextResponse.json(
          { message: 'RedX API Key is missing in Marketing & Courier Settings.' },
          { status: 400 }
        );
      }
      const redxPickupStoreId = body.pickup_store_id || resolvedWarehouse?.redxPickupStoreId || undefined;
      if (redxPickupStoreId) {
        shippingData.store_id = redxPickupStoreId;
        shippingData.pickup_store_id = redxPickupStoreId;
      }
      provider = new RedXProvider({
        apiKey: orderRedxKey,
        isSandbox: redx?.isSandbox,
      });
      courierName = 'RedX';
    } else {
      await releaseBookingLock(id);
      return NextResponse.json(
        { message: 'No valid courier provider selected or configured.' },
        { status: 400 }
      );
    }

    const result = await provider.createOrder(shippingData);

    if (result.success) {
      order.shippingDetails = {
        courierName,
        ...(resolvedWarehouse
          ? { courierAccountId: resolvedWarehouse.id, courierAccountName: resolvedWarehouse.name }
          : {}),
        trackingId: result.tracking_code,
        consignmentId: result.consignment_id,
        trackingUrl: result.tracking_url,
        courierStatus: result.status,
        deliveryNote: finalNote,
      };
      if (!order.warehouseId && resolvedWarehouse) {
        order.warehouseId = resolvedWarehouse.id;
        order.warehouseName = resolvedWarehouse.name;
      }
      order.status = 'Ready for Delivery';
      await order.save();

      return NextResponse.json({
        message: `${courierName} booked successfully`,
        trackingCode: result.tracking_code,
        consignmentId: result.consignment_id,
      });
    } else {
      await releaseBookingLock(id);
      return NextResponse.json(
        {
          message: result.message || 'Courier booking failed',
          details: result,
        },
        { status: 400 }
      );
    }
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('Courier Booking Exception:', error);
    try {
      await releaseBookingLock(id);
    } catch (e) {
      console.error('Failed to release booking claim:', e);
    }
    return NextResponse.json(
      {
        message: 'Internal server error during courier booking',
        debug: errMsg,
      },
      { status: 500 }
    );
  }
}
