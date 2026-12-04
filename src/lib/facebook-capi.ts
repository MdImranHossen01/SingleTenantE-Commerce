/* eslint-disable @typescript-eslint/no-explicit-any */
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';

async function hashData(data: string): Promise<string> {
  if (!data) return '';
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data.trim().toLowerCase());
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validates Meta's _fbc format: fb.<subdomainIndex>.<creationTime>.<fbclid>
 * Rejects modified/lowercased/truncated fbclid values so Meta Diagnostics does not flag them.
 */
export function sanitizeFbc(rawFbc?: string | null): string | undefined {
  if (!rawFbc || typeof rawFbc !== 'string') return undefined;
  const trimmed = rawFbc.trim();
  const match = /^fb\.\d+\.\d+\.([A-Za-z0-9_-]{10,})$/.exec(trimmed);
  if (!match) return undefined;

  const fbclid = match[1];
  // Real Meta fbclid values are mixed-case base64url strings; all-lowercase indicates external modification
  if (/[a-z]/.test(fbclid) && !/[A-Z]/.test(fbclid)) {
    return undefined;
  }
  return trimmed;
}

export function buildValidFbcFromUrl(urlStr?: string | null): string | undefined {
  if (!urlStr || typeof urlStr !== 'string') return undefined;
  try {
    const fbclid = new URL(urlStr).searchParams.get('fbclid');
    if (!fbclid) return undefined;
    return sanitizeFbc(`fb.1.${Date.now()}.${fbclid}`);
  } catch {
    return undefined;
  }
}

export interface FacebookCapiEventParams {
  eventName: string;
  eventId?: string;
  eventSourceUrl?: string;
  userData?: {
    email?: string;
    phone?: string;
    name?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
    fbp?: string;
    fbc?: string;
    clientIp?: string;
    clientUserAgent?: string;
  };
  customData?: Record<string, any>;
}

export interface FacebookCapiResult {
  sent: boolean;
  skipped?: boolean;
  eventId?: string;
  reason?: string;
  error?: string;
}

export async function sendFacebookCapiEvent(
  params: FacebookCapiEventParams
): Promise<FacebookCapiResult> {
  try {
    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const pixelId = settings?.metaPixelId?.trim();
    const accessToken = settings?.facebookAccessToken?.trim();

    if (!pixelId || !accessToken) {
      return {
        sent: false,
        skipped: true,
        reason: 'Facebook CAPI not configured',
      };
    }

    const userData = params.userData || {};
    const rawEmail = userData.email || '';
    const rawPhone = userData.phone || '';
    const rawName = userData.name ? String(userData.name).trim() : '';
    const rawFirstName = rawName ? rawName.split(/\s+/)[0] : '';
    const rawLastName =
      rawName && rawName.includes(' ')
        ? rawName.split(/\s+/).slice(1).join(' ')
        : '';

    const hashedEmail = rawEmail ? await hashData(rawEmail) : undefined;

    const phoneParts = rawPhone
      ? String(rawPhone)
          .split(/[,/\n;]+/)
          .map((p) => p.replace(/\D/g, ''))
          .filter(Boolean)
          .map((p) => (p.startsWith('88') ? p : `88${p}`))
      : [];
    const hashedPhones = await Promise.all(phoneParts.map((p) => hashData(p)));
    const hashedFirstName = rawFirstName ? await hashData(rawFirstName) : undefined;
    const hashedLastName = rawLastName ? await hashData(rawLastName) : undefined;
    const hashedCity = userData.city ? await hashData(userData.city) : undefined;
    const hashedState = userData.state ? await hashData(userData.state) : undefined;
    const hashedZip = userData.zipCode ? await hashData(userData.zipCode) : undefined;
    const hashedCountry = userData.country ? await hashData(userData.country) : await hashData('bd');

    const validFbc = sanitizeFbc(userData.fbc);

    const fbUserData: Record<string, any> = {
      ...(userData.clientIp && { client_ip_address: userData.clientIp }),
      ...(userData.clientUserAgent && { client_user_agent: userData.clientUserAgent }),
      ...(userData.fbp && { fbp: userData.fbp }),
      ...(validFbc && { fbc: validFbc }),
      ...(hashedEmail && { em: [hashedEmail] }),
      ...(hashedPhones.length > 0 && { ph: hashedPhones }),
      ...(hashedFirstName && { fn: [hashedFirstName] }),
      ...(hashedLastName && { ln: [hashedLastName] }),
      ...(hashedCity && { ct: [hashedCity] }),
      ...(hashedState && { st: [hashedState] }),
      ...(hashedZip && { zp: [hashedZip] }),
      ...(hashedCountry && { country: [hashedCountry] }),
    };

    const eventId = params.eventId || crypto.randomUUID();

    const payload: Record<string, any> = {
      data: [
        {
          event_name: params.eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: eventId,
          ...(params.eventSourceUrl && { event_source_url: params.eventSourceUrl }),
          action_source: 'website',
          user_data: fbUserData,
          custom_data: params.customData || {},
        },
      ],
    };

    if (settings?.facebookTestEventCode?.trim()) {
      payload.test_event_code = settings.facebookTestEventCode.trim();
    }

    const fbResponse = await fetch(
      `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${accessToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    const result = await fbResponse.json();

    if (!fbResponse.ok) {
      console.error('[FB CAPI] Error:', result);
      return {
        sent: false,
        error: result?.error?.message || 'Facebook CAPI request failed',
      };
    }

    return { sent: true, eventId };
  } catch (error) {
    console.error('[FB CAPI] Unexpected error:', error);
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Fires server-side Meta CAPI Purchase event for a manually Confirmed order.
 * Uses the customer's original checkout fbp/fbc/IP/User-Agent saved at order placement.
 */
export async function sendOrderPurchaseCapi(order: any): Promise<FacebookCapiResult> {
  const safeItems = Array.isArray(order?.items) ? order.items : [];
  const defaultSiteUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : undefined);

  const addr = order?.shippingAddress || {};

  return sendFacebookCapiEvent({
    eventName: 'Purchase',
    eventId: `purchase_${order._id.toString()}`,
    eventSourceUrl: order?.eventSourceUrl || defaultSiteUrl,
    userData: {
      email: addr.email,
      phone: addr.phone,
      name: addr.fullName,
      city: addr.city,
      state: addr.state,
      zipCode: addr.zipCode,
      country: 'bd',
      fbp: order?.fbp,
      fbc: order?.fbc,
      clientIp: order?.clientIp,
      clientUserAgent: order?.clientUserAgent,
    },
    customData: {
      currency: 'BDT',
      value: Math.max(0, (order?.totalAmount || 0) - (order?.couponDiscountAmount || 0)),
      content_type: 'product',
      content_ids: safeItems.map((i: any) => String(i.product?._id || i.product || '')).filter(Boolean),
      num_items: safeItems.reduce((sum: number, i: any) => sum + (Number(i.quantity) || 1), 0),
      contents: safeItems.map((i: any) => ({
        id: String(i.product?._id || i.product || ''),
        quantity: Number(i.quantity) || 1,
        item_price: Number(i.price) || 0,
      })),
      order_id: order?.shortId || order?._id?.toString(),
    },
  });
}
