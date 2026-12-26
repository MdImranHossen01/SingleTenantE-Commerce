import { ShippingOrderData, ShippingOrderResponse, ShippingProvider } from '../index';

export interface PathaoConfig {
  apiToken: string;
  storeId?: string;
  isSandbox?: boolean;
}

export class PathaoProvider implements ShippingProvider {
  private apiToken: string;
  private storeId: string;
  private baseUrl: string;

  constructor(config: PathaoConfig) {
    this.apiToken = (config.apiToken || '').trim();
    this.storeId = config.storeId || '';
    this.baseUrl = config.isSandbox
      ? 'https://courier-api-sandbox.pathao.com'
      : 'https://courier-api.pathao.com';
  }

  public async getAccessToken(): Promise<string> {
    if (!this.apiToken) {
      throw new Error('Pathao API V2.0 token is not configured.');
    }
    return this.apiToken;
  }

  async getStores(): Promise<any[]> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/stores`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.data?.data || data.data || [];
    } catch (e) {
      console.error('Error fetching Pathao stores:', e);
      return [];
    }
  }

  async getCities(): Promise<any[]> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/city-list`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.data?.data || data.data || [];
    } catch (e) {
      console.error('Error fetching Pathao cities:', e);
      return [];
    }
  }

  async getZones(cityId: number | string): Promise<any[]> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/cities/${cityId}/zone-list`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.data?.data || data.data || [];
    } catch (e) {
      console.error('Error fetching Pathao zones:', e);
      return [];
    }
  }

  async getAreas(zoneId: number | string): Promise<any[]> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/zones/${zoneId}/area-list`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.data?.data || data.data || [];
    } catch (e) {
      console.error('Error fetching Pathao areas:', e);
      return [];
    }
  }

  async createStore(storeData: {
    name: string;
    contact_name: string;
    contact_number: string;
    address: string;
    city_id: number;
    zone_id: number;
    area_id: number;
    secondary_contact?: string;
  }): Promise<{ success: boolean; message?: string; storeId?: number; raw?: any }> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch(`${this.baseUrl}/v2/stores`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          name: storeData.name,
          contact_name: storeData.contact_name,
          contact_number: storeData.contact_number,
          address: storeData.address,
          city_id: Number(storeData.city_id),
          zone_id: Number(storeData.zone_id),
          area_id: Number(storeData.area_id),
          secondary_contact: storeData.secondary_contact || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && (data.code === 200 || data.type === 'success')) {
        const storeId = data.data?.store_id || data.data?.id;
        return {
          success: true,
          message: data.message || 'Store created successfully',
          storeId: storeId ? Number(storeId) : undefined,
          raw: data,
        };
      }

      let errorMsg = data.message || 'Failed to create Pathao store';
      if (data.errors && typeof data.errors === 'object') {
        const details = Object.entries(data.errors)
          .map(([k, v]: [string, any]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join(' | ');
        if (details) {
          errorMsg = `${data.message ? data.message + ' - ' : ''}${details}`;
        }
      }

      return {
        success: false,
        message: errorMsg,
        raw: data,
      };
    } catch (e: any) {
      console.error('Error creating Pathao store:', e);
      return { success: false, message: e.message || 'Error creating Pathao store' };
    }
  }

  async createOrder(data: ShippingOrderData): Promise<ShippingOrderResponse> {
    try {
      const token = await this.getAccessToken();

      let storeId = Number(data.store_id || this.storeId || 0);
      if (!storeId || isNaN(storeId)) {
        try {
          const stores = await this.getStores();
          if (stores && stores.length > 0) {
            storeId = Number(stores[0].store_id || stores[0].id);
          }
        } catch (e) {
          console.warn('Could not auto-fetch Pathao stores:', e);
        }
      }

      const phone = data.recipient_phone ? data.recipient_phone.replace(/\D/g, '').slice(-11) : '';
      const safeWeight = Math.max(0.5, Math.min(10, Number(data.item_weight) || 0.5));

      const payload: Record<string, any> = {
        store_id: storeId,
        merchant_order_id: data.invoice,
        recipient_name: data.recipient_name,
        recipient_phone: phone,
        recipient_address: data.recipient_address,
        delivery_type: Number(data.delivery_type) || 48, // 48: Normal Delivery
        item_type: Number(data.item_type) || 2, // 2: Parcel
        special_instruction: data.note || '',
        item_quantity: Number(data.item_quantity) || 1,
        item_weight: safeWeight,
        amount_to_collect: Math.round(Number(data.cod_amount) || 0),
        item_description: data.item_description || data.note || 'Product Order',
      };

      // In Pathao API V2.0, recipient_city/zone/area are optional and auto-populated from recipient_address.
      if (data.city_id && Number(data.city_id) > 0) {
        payload.recipient_city = Number(data.city_id);
      }
      if (data.zone_id && Number(data.zone_id) > 0) {
        payload.recipient_zone = Number(data.zone_id);
      }
      if (data.area_id && Number(data.area_id) > 0) {
        payload.recipient_area = Number(data.area_id);
      }

      const response = await fetch(`${this.baseUrl}/v2/orders`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let result: any;
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(`Pathao response error (${response.status}): ${responseText.slice(0, 150)}`);
      }

      if (response.ok && (result.type === 'success' || result.data?.consignment_id)) {
        const consignmentId = result.data?.consignment_id || result.consignment_id;
        return {
          success: true,
          tracking_code: consignmentId,
          consignment_id: consignmentId,
          status: result.data?.order_status || result.data?.status || 'Pending',
          tracking_url: `https://merchant.pathao.com/tracking?consignment_id=${consignmentId}`,
          url: `https://merchant.pathao.com/tracking?consignment_id=${consignmentId}`,
        };
      }

      let errorMsg = result.message || 'Pathao order creation failed';
      if (result.errors && typeof result.errors === 'object') {
        const errorDetails = Object.entries(result.errors)
          .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
          .join('; ');
        if (errorDetails) {
          errorMsg = `${errorMsg} (${errorDetails})`;
        }
      }

      return {
        success: false,
        message: errorMsg,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Pathao Integration Error',
      };
    }
  }

  /**
   * Fetches the real-time order status and details of a Pathao consignment.
   */
  async getOrderStatus(consignmentId: string): Promise<any> {
    try {
      const token = await this.getAccessToken();
      const response = await fetch(`${this.baseUrl}/v2/orders/${encodeURIComponent(consignmentId)}/info`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMsg = `Pathao status request failed (${response.status})`;
        try {
          const parsed = JSON.parse(errorText);
          errorMsg = parsed.message || errorMsg;
        } catch {}
        throw new Error(errorMsg);
      }

      const result = await response.json();
      return result.data || result;
    } catch (error: any) {
      console.error(`Pathao getOrderStatus failed for consignment ${consignmentId}:`, error.message);
      throw error;
    }
  }

  async trackOrder(trackingId: string): Promise<any> {
    const trackingUrl = `https://merchant.pathao.com/tracking?consignment_id=${trackingId}`;
    try {
      const info = await this.getOrderStatus(trackingId);
      const courierStatus = info?.order_status || info?.order_status_slug || info?.status || 'In Transit';
      return {
        success: true,
        status: courierStatus,
        consignment_id: trackingId,
        tracking_code: trackingId,
        tracking_url: trackingUrl,
        url: trackingUrl,
        raw: info,
      };
    } catch {
      return {
        status: 'check_portal',
        tracking_url: trackingUrl,
        url: trackingUrl,
      };
    }
  }
}
