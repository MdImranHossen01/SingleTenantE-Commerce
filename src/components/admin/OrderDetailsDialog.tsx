'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Loader2, Mail, Phone, MapPin, CreditCard, Calendar, Truck, ExternalLink, Printer, Trash2, PlusCircle, Edit, X, Copy, Lock, Warehouse, RotateCcw, Clock } from 'lucide-react';
import { format, isValid } from 'date-fns';
import { toast } from 'sonner';
import { generateInvoicePDF } from '@/lib/invoice-generator';
import { printStickerInvoice } from '@/lib/sticker-generator';
import Swal from 'sweetalert2';
import { Button } from '@/components/ui/button';
import Image from 'next/image';

interface OrderDetailsDialogProps {
  orderId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
  initialSettings?: any;
}

let cachedAdminDialogSettings: any = null;
let cachedAdminDialogSettingsAt = 0;
const ADMIN_SETTINGS_CACHE_TTL_MS = 30 * 60 * 1000;

export default function OrderDetailsDialog({
  orderId,
  open,
  onOpenChange,
  onUpdate,
  initialSettings,
}: OrderDetailsDialogProps) {
  const [order, setOrder] = useState<any>(null);
  const [settings, setSettings] = useState<any>(initialSettings || null);
  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [fraudData, setFraudData] = useState<any>(null);
  const [fraudLoading, setFraudLoading] = useState(false);

  const fetchFraudData = async (phone: string) => {
    const firstPhone = String(phone || '')
      .split(',')
      .map((s) => s.trim())
      .find((s) => s && !s.startsWith('@') && s.replace(/\D/g, '').length >= 10);
    if (!firstPhone) return;
    setFraudLoading(true);
    try {
      const res = await fetch(`/api/admin/courier/fraud-check?phone=${encodeURIComponent(firstPhone)}`);
      if (res.ok) {
        const json = await res.json();
        setFraudData(json);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setFraudLoading(false);
    }
  };

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>(null);

  const handleLocalPrint = async (type: 'invoice' | 'sticker') => {
    if (type === 'invoice') {
      toast.info('Generating PDF invoice...');
      await generateInvoicePDF(order, settings, 'print');
    } else {
      toast.info('Preparing sticker invoice...');
      await printStickerInvoice(order, settings);
    }
  };

  // Selected Courier Tab & Multi-Warehouse
  const [selectedCourier, setSelectedCourier] = useState<'steadfast' | 'pathao' | 'redx'>('steadfast');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [deliveryNoteInput, setDeliveryNoteInput] = useState<string>('');
  const [returningOrder, setReturningOrder] = useState(false);

  const warehouses: { id: string; name: string; isDefault?: boolean; apiKey?: string; secretKey?: string; redxApiKey?: string }[] = Array.isArray(settings?.courierConfig?.steadfastAccounts)
    ? settings.courierConfig.steadfastAccounts.filter((w: any) => w?.id && w?.name)
    : [];

  const isSteadfastConfigured = Boolean(
    (settings?.courierConfig?.steadfast?.apiKey && settings?.courierConfig?.steadfast?.secretKey) ||
    warehouses.some((w) => Boolean(w.apiKey && w.secretKey))
  );
  const isPathaoConfigured = Boolean(settings?.courierConfig?.pathao?.apiToken);
  const isRedxConfigured = Boolean(
    settings?.courierConfig?.redx?.apiKey ||
    warehouses.some((w) => Boolean(w.redxApiKey))
  );
  const hasAnyCourier = isSteadfastConfigured || isPathaoConfigured || isRedxConfigured;

  useEffect(() => {
    if (warehouses.length > 0) {
      const preferred =
        order?.shippingDetails?.courierAccountId ||
        order?.warehouseId ||
        (warehouses.find((w) => w.isDefault) || warehouses[0]).id;
      setSelectedWarehouseId(preferred);
    } else {
      setSelectedWarehouseId('');
    }
  }, [order?._id, order?.warehouseId, order?.shippingDetails?.courierAccountId, settings]);

  // Auto-select first configured courier
  useEffect(() => {
    if (settings?.courierConfig) {
      if (isSteadfastConfigured && selectedCourier === 'steadfast') return;
      if (isPathaoConfigured && selectedCourier === 'pathao') return;
      if (isRedxConfigured && selectedCourier === 'redx') return;

      if (isSteadfastConfigured) setSelectedCourier('steadfast');
      else if (isPathaoConfigured) setSelectedCourier('pathao');
      else if (isRedxConfigured) setSelectedCourier('redx');
    }
  }, [settings, isSteadfastConfigured, isPathaoConfigured, isRedxConfigured]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      setLoading(true);
      try {
        const now = Date.now();
        const resolvedCachedSettings =
          initialSettings ||
          (cachedAdminDialogSettings && now - cachedAdminDialogSettingsAt < ADMIN_SETTINGS_CACHE_TTL_MS
            ? cachedAdminDialogSettings
            : null);
        const [orderRes, settingsRes] = await Promise.all([
          fetch(`/api/orders/${orderId}`, { signal: controller.signal }),
          resolvedCachedSettings ? Promise.resolve(null) : fetch(`/api/settings`, { signal: controller.signal })
        ]);

        if (!orderRes.ok) {
          const errData = await orderRes.json().catch(() => ({}));
          toast.error(errData.message || `Failed to load order: ${orderRes.statusText || orderRes.status}`);
          return;
        }

        if (settingsRes && !settingsRes.ok) {
          const errData = await settingsRes.json().catch(() => ({}));
          toast.error(errData.message || `Failed to load settings: ${settingsRes.statusText || settingsRes.status}`);
          return;
        }

        const orderData = await orderRes.json();
        const settingsData = resolvedCachedSettings
          ? resolvedCachedSettings
          : await settingsRes!.json();

        if (settingsData) {
          cachedAdminDialogSettings = settingsData;
          cachedAdminDialogSettingsAt = Date.now();
        }

        setOrder(orderData);
        if (orderData?.fraudCheck) {
          setFraudData(orderData.fraudCheck);
        }
        setSettings(settingsData);
        setEditForm({
          shippingAddress: {
            fullName: orderData.shippingAddress?.fullName || '',
            phone: orderData.shippingAddress?.phone || '',
            street: orderData.shippingAddress?.street || '',
            city: orderData.shippingAddress?.city || '',
            state: orderData.shippingAddress?.state || '',
            division: orderData.shippingAddress?.division || '',
            zipCode: orderData.shippingAddress?.zipCode || '',
            country: orderData.shippingAddress?.country || 'Bangladesh'
          },
          paymentMethod: orderData.paymentMethod || 'COD',
          paymentStatus: orderData.paymentStatus || 'Pending',
          transactionId: orderData.transactionId || '',
          deliveryCharge: orderData.deliveryCharge || 0,
          couponDiscountAmount: orderData.couponDiscountAmount || 0,
          walletAmountUsed: orderData.walletAmountUsed || 0,
          items: orderData.items ? orderData.items.map((item: any) => ({
            product: item.product?._id || item.product,
            name: item.name || '',
            price: item.price || 0,
            quantity: item.quantity || 1,
            color: item.color || '',
            size: item.size || '',
            image: item.image || '',
            purchasePrice: item.purchasePrice || 0
          })) : [],
          status: orderData.status || 'Order Placed',
          internalNote: orderData.internalNote || ''
        });
      } catch (error: any) {
        if (error.name !== 'AbortError') {
          console.error('Fetch error:', error);
          toast.error('Error loading data');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    let timer: NodeJS.Timeout;
    if (open && orderId) {
      fetchData();
    } else {
      timer = setTimeout(() => {
        setOrder(null);
        setSettings(null);
        setIsEditing(false);
        setEditForm(null);
        setFraudData(null);
        setFraudLoading(false);
      }, 0);
    }

    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [open, orderId]);

  const handleSaveChanges = async () => {
    if (!editForm || !editForm.shippingAddress) return;

    if (!editForm.shippingAddress.fullName || !editForm.shippingAddress.phone || !editForm.shippingAddress.street) {
      toast.error('Full name, phone number, and street address are required');
      return;
    }

    if (editForm.items.length === 0) {
      toast.error('At least one item is required in the order');
      return;
    }

    for (const item of editForm.items) {
      if (!item.product) {
        toast.error('Product ID is required for all items');
        return;
      }
      if (!item.name) {
        toast.error('Item name is required');
        return;
      }
      if (item.price <= 0) {
        toast.error('Item price must be greater than 0');
        return;
      }
      if (item.quantity <= 0) {
        toast.error('Item quantity must be at least 1');
        return;
      }
    }

    const confirmRes = await Swal.fire({
      title: 'Save Order Changes?',
      text: 'Are you sure you want to save the modified order details?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      confirmButtonText: 'Yes, save changes'
    });

    if (!confirmRes.isConfirmed) return;

    if ((editForm.status === 'Hold' || editForm.status === 'Cancelled') && !editForm.internalNote?.trim()) {
      toast.error(`Please provide an internal note explaining why this order is ${editForm.status === 'Hold' ? 'on hold' : 'cancelled'}`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });

      if (res.ok) {
        toast.success('Order details updated successfully');
        setIsEditing(false);
        onUpdate();
        const updatedRes = await fetch(`/api/orders/${orderId}`);
        if (updatedRes.ok) {
          const updatedData = await updatedRes.json();
          setOrder(updatedData);
          setEditForm({
            shippingAddress: {
              fullName: updatedData.shippingAddress?.fullName || '',
              phone: updatedData.shippingAddress?.phone || '',
              street: updatedData.shippingAddress?.street || '',
              city: updatedData.shippingAddress?.city || '',
              state: updatedData.shippingAddress?.state || '',
              division: updatedData.shippingAddress?.division || '',
              zipCode: updatedData.shippingAddress?.zipCode || '',
              country: updatedData.shippingAddress?.country || 'Bangladesh'
            },
            paymentMethod: updatedData.paymentMethod || 'COD',
            paymentStatus: updatedData.paymentStatus || 'Pending',
            transactionId: updatedData.transactionId || '',
            deliveryCharge: updatedData.deliveryCharge || 0,
            couponDiscountAmount: updatedData.couponDiscountAmount || 0,
            walletAmountUsed: updatedData.walletAmountUsed || 0,
            items: updatedData.items ? updatedData.items.map((item: any) => ({
              product: item.product?._id || item.product,
              name: item.name || '',
              price: item.price || 0,
              quantity: item.quantity || 1,
              color: item.color || '',
              size: item.size || '',
              image: item.image || '',
              purchasePrice: item.purchasePrice || 0
            })) : [],
            status: updatedData.status || 'Order Placed',
            internalNote: updatedData.internalNote || ''
          });
        }
      } else {
        const errorData = await res.json();
        toast.error(errorData.message || 'Failed to update order');
      }
    } catch (error) {
      console.error('Error updating order:', error);
      toast.error('Network error occurred while saving changes');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] sm:max-w-[700px] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
        <DialogHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pr-6">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 flex-wrap">
              <span>{isEditing ? 'Edit Order Details' : 'Order Details'}</span>
              {order?.isComboOrder && (
                <Badge className="bg-primary text-primary-foreground text-xs font-bold">
                  Combo Offer{order.comboName ? `: ${order.comboName}` : ''}
                </Badge>
              )}
            </DialogTitle>
            {order && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center gap-1 px-2.5 py-1"
                  title={isEditing ? "Cancel Edit" : "Edit Order"}
                >
                  {isEditing ? <X className="h-4 w-4" /> : <Edit className="h-4 w-4" />}
                  <span className="text-[10px] font-bold">{isEditing ? 'Cancel' : 'Edit'}</span>
                </button>
                <Badge variant={order.status === 'Delivered' ? 'default' : 'secondary'}>
                  {order.status}
                </Badge>
                <button
                  onClick={() => handleLocalPrint('invoice')}
                  className="p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                  title="Print A4 Invoice"
                >
                  <Printer className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleLocalPrint('sticker')}
                  className="p-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center gap-1 px-2.5 py-1"
                  title="Print Sticker Invoice"
                >
                  <Printer className="h-4 w-4" />
                  <span className="text-[10px] font-bold">Sticker</span>
                </button>
              </div>
            )}
          </div>
          <DialogDescription className="break-all">
            {order ? `Order ID: #${String(order._id ?? '').toUpperCase()}` : 'Loading order details...'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
          </div>
        ) : order ? (
          isEditing && editForm ? (
            <div className="space-y-6 pt-4 text-xs sm:text-sm min-w-0 w-full">
              {/* 1. Customer & Shipping Info */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase text-muted-foreground">Shipping Address</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Full Name</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.fullName}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, fullName: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Phone / WhatsApp @username</label>
                    <input
                      type="text"
                      placeholder="017..., @username (comma separated)"
                      value={editForm.shippingAddress.phone}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, phone: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="font-bold text-muted-foreground">Street Address</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.street}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, street: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">City</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.city}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, city: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">State / District</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.state}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, state: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Division</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.division || ''}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, division: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Zip Code</label>
                    <input
                      type="text"
                      value={editForm.shippingAddress.zipCode}
                      onChange={(e) => setEditForm({
                        ...editForm,
                        shippingAddress: { ...editForm.shippingAddress, zipCode: e.target.value }
                      })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* 2. Payment & Status Info */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase text-muted-foreground">Payment & Status</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Payment Method</label>
                    <select
                      value={editForm.paymentMethod}
                      onChange={(e) => setEditForm({ ...editForm, paymentMethod: e.target.value })}
                      className="w-full text-sm p-2 border rounded bg-white"
                    >
                      <option value="COD">Cash on Delivery (COD)</option>
                      <option value="Online">Online Payment</option>
                      <option value="Manual">Manual Verification</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Payment Status</label>
                    <select
                      value={editForm.paymentStatus}
                      onChange={(e) => setEditForm({ ...editForm, paymentStatus: e.target.value })}
                      className="w-full text-sm p-2 border rounded bg-white"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Order Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full text-sm p-2 border rounded bg-white"
                    >
                      {['Order Placed', 'Confirmed', 'Paid', 'Hold', 'Ready for Delivery', 'Released for Delivery', 'Cancelled', 'Delivered'].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Transaction ID</label>
                    <input
                      type="text"
                      value={editForm.transactionId}
                      onChange={(e) => setEditForm({ ...editForm, transactionId: e.target.value })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                </div>

                {(editForm.status === 'Hold' || editForm.status === 'Cancelled') && (
                  <div className="mt-2 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-lg space-y-1.5">
                    <label className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-amber-600" /> {editForm.status === 'Hold' ? 'Hold Reason' : 'Cancellation Reason'} (Internal Note): <span className="text-destructive font-bold">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.internalNote || ''}
                      onChange={(e) => setEditForm({ ...editForm, internalNote: e.target.value })}
                      placeholder={editForm.status === 'Hold'
                        ? 'Enter hold reason (e.g. Customer requested delayed delivery, awaiting stock)...'
                        : 'Enter cancellation reason (e.g. Customer unreachable, duplicate order)...'}
                      className="w-full text-sm p-2 border rounded-md bg-background border-amber-300 dark:border-amber-700 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <Separator />

              {/* 3. Pricing & Charges */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase text-muted-foreground">Charges & Discounts</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Delivery Charge</label>
                    <input
                      type="number"
                      value={editForm.deliveryCharge}
                      onChange={(e) => setEditForm({ ...editForm, deliveryCharge: Number(e.target.value) || 0 })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Coupon Discount</label>
                    <input
                      type="number"
                      value={editForm.couponDiscountAmount}
                      onChange={(e) => setEditForm({ ...editForm, couponDiscountAmount: Number(e.target.value) || 0 })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-muted-foreground">Wallet Amount Used</label>
                    <input
                      type="number"
                      value={editForm.walletAmountUsed}
                      onChange={(e) => setEditForm({ ...editForm, walletAmountUsed: Number(e.target.value) || 0 })}
                      className="w-full text-sm p-2 border rounded"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* 4. Items List */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold uppercase text-muted-foreground">Order Items</h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs font-bold flex items-center gap-1"
                    onClick={() => {
                      setEditForm({
                        ...editForm,
                        items: [
                          ...editForm.items,
                          { product: '', name: 'New Product', price: 100, quantity: 1, color: '', size: '', image: '', purchasePrice: 0 }
                        ]
                      });
                    }}
                  >
                    <PlusCircle className="h-4 w-4" /> Add Item
                  </Button>
                </div>

                <div className="space-y-3 max-h-[250px] overflow-y-auto border p-3 rounded bg-muted/20">
                  {editForm.items.map((item: any, index: number) => (
                    <div key={index} className="border-b pb-3 mb-3 last:border-b-0 last:pb-0 last:mb-0 space-y-2">
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-12 sm:col-span-6 space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Product ID (MongoDB ObjectId)</label>
                          <input
                            type="text"
                            placeholder="6a0324e0cec01780aa969ec0"
                            value={item.product || ''}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].product = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded"
                          />
                        </div>
                        <div className="col-span-12 sm:col-span-6 space-y-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Item Name</label>
                          <input
                            type="text"
                            placeholder="Product Name"
                            value={item.name}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].name = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded font-medium"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        <div className="space-y-1 col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Qty</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].quantity = Number(e.target.value) || 1;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded text-center"
                          />
                        </div>
                        <div className="space-y-1 col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Price</label>
                          <input
                            type="number"
                            value={item.price}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].price = Number(e.target.value) || 0;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded text-center"
                          />
                        </div>
                        <div className="space-y-1 col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Color</label>
                          <input
                            type="text"
                            placeholder="e.g. Red"
                            value={item.color || ''}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].color = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded text-center"
                          />
                        </div>
                        <div className="space-y-1 col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground">Size</label>
                          <input
                            type="text"
                            placeholder="Size"
                            value={item.size || ''}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[index].size = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-full text-xs p-1.5 border rounded text-center"
                          />
                        </div>
                        <div className="col-span-1 flex items-end justify-center pb-0.5">
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              const newItems = editForm.items.filter((_: any, idx: number) => idx !== index);
                              setEditForm({ ...editForm, items: newItems });
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Internal Note */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold uppercase text-muted-foreground">Internal Note (Admin/Manager)</h3>
                <textarea
                  value={editForm.internalNote || ''}
                  onChange={(e) => setEditForm({ ...editForm, internalNote: e.target.value })}
                  className="w-full text-sm p-2 border rounded h-20 resize-y"
                  placeholder="Enter customer specific internal notes here..."
                />
              </div>

              <Separator />

              {/* Form Footer Actions */}
              <div className="flex gap-3 pt-4 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                  className="px-6 rounded-xl font-bold h-11"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveChanges}
                  className="px-6 rounded-xl font-bold h-11 bg-primary text-white hover:bg-primary/95"
                >
                  Save Changes
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6 pt-4 min-w-0 w-full">
              {/* Customer Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3 min-w-0">
                  <h3 className="text-sm font-bold uppercase text-muted-foreground">Customer</h3>
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                      {order.user?.name?.[0] || 'G'}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium truncate">{order.user?.name || 'Guest User'}</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1 min-w-0">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{order.user?.email || 'No Email'}</span>
                      </span>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <h3 className="text-sm font-bold uppercase text-muted-foreground">Order Date</h3>
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {order.createdAt && isValid(new Date(order.createdAt))
                        ? format(new Date(order.createdAt), 'MMMM dd, yyyy p')
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Shipping & Payment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                    <MapPin className="h-4 w-4" /> Shipping Address
                  </h4>
                  <div className="text-sm leading-relaxed">
                    {(order.shippingAddress?.fullName || order.user?.name) && (
                      <p>{order.shippingAddress?.fullName || order.user?.name}</p>
                    )}
                    {order.shippingAddress?.street && <p>{order.shippingAddress?.street}</p>}
                    {(() => {
                      const city = order.shippingAddress?.city || '';
                      const state = order.shippingAddress?.state || '';
                      const zip = order.shippingAddress?.zipCode || '';
                      const country = order.shippingAddress?.country || '';

                      const isCityDefault = ['dhaka', 'outside dhaka'].includes(city.toLowerCase().trim());
                      const isStateDefault = ['dhaka', 'outside dhaka'].includes(state.toLowerCase().trim());
                      const isZipDefault = zip.trim() === '0000';
                      const isCountryDefault = ['bangladesh'].includes(country.toLowerCase().trim());

                      const cityStateParts = [];
                      if (!isCityDefault && city) cityStateParts.push(city);
                      if (!isStateDefault && state) cityStateParts.push(state);

                      return (
                        <>
                          {cityStateParts.length > 0 && (
                            <p>
                              {cityStateParts.join(', ')}
                              {!isZipDefault && zip ? ` ${zip}` : ''}
                            </p>
                          )}
                          {cityStateParts.length === 0 && !isZipDefault && zip && (
                            <p>{zip}</p>
                          )}
                          {!isCountryDefault && country && (
                            <p>{country}</p>
                          )}
                        </>
                      );
                    })()}
                    {order.shippingAddress?.phone && (
                      <div className="space-y-2 mt-1">
                        <p className="flex items-center gap-1 text-muted-foreground font-semibold">
                          <Phone className="h-3 w-3" /> {order.shippingAddress.phone}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                    <CreditCard className="h-4 w-4" /> Payment Details
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between font-medium">
                      <span>Method:</span>
                      <span>{order.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Status:</span>
                      <Badge variant={order.paymentStatus === 'Paid' ? 'default' : 'outline'} className={order.paymentStatus === 'Paid' ? 'bg-green-100 text-green-700' : ''}>
                        {order.paymentStatus}
                      </Badge>
                    </div>
                    {order.transactionId && (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Transaction ID:</span>
                        <code className="bg-muted px-2 py-1 rounded text-[10px] break-all">{order.transactionId}</code>
                      </div>
                    )}

                    {order.paymentMethod === 'Manual' && order.manualPaymentDetails && (
                      <div className="mt-3 p-3 bg-primary/5 rounded-xl border border-primary/20 space-y-2">
                        <p className="text-[10px] font-black uppercase text-primary tracking-widest">Manual Verification</p>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-muted-foreground block">Method:</span>
                            <span className="font-bold uppercase">{order.manualPaymentDetails.methodName}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Sender No:</span>
                            <span className="font-bold">{order.manualPaymentDetails.senderNumber}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-muted-foreground block">TrxID:</span>
                            <code className="font-bold text-primary bg-white px-1.5 py-0.5 rounded border">{order.manualPaymentDetails.transactionId}</code>
                          </div>
                        </div>
                      </div>
                    )}

                    {(order.isCreditOrder || order.paymentMethod === 'Credit') && (
                      <div className={`mt-3 p-3 rounded-xl border space-y-2 ${order.paymentStatus === 'Paid' ? 'bg-green-500/5 border-green-500/20' : 'bg-red-500/5 border-red-500/20'}`}>
                        <p className={`text-[10px] font-black uppercase tracking-widest ${order.paymentStatus === 'Paid' ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
                          {order.paymentStatus === 'Paid' ? 'Credit Order (Paid)' : 'Credit Order / Due'}
                        </p>
                        {order.expectedPaymentDate && (
                          <div className="text-[11px]">
                            <span className="text-muted-foreground block font-medium">Expected Payment Date:</span>
                            <span className={`font-bold ${order.paymentStatus === 'Paid' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                              {new Date(order.expectedPaymentDate).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* BD Courier Fraud Checker UI */}
              {order.shippingAddress?.phone && (
                <div className="mt-2 p-3 bg-muted/30 border rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">BD Courier Profile</span>
                    {fraudLoading && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                  </div>

                  {fraudData?.status === 'success' && fraudData?.data?.summary ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground text-[10px]">Success Rate:</span>
                          <span className={`font-black ${fraudData.data.summary.success_ratio >= 80 ? 'text-green-600' : fraudData.data.summary.success_ratio >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                            {fraudData.data.summary.success_ratio}%
                          </span>
                        </div>
                        <span className="text-muted-foreground/35">|</span>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground text-[10px]">Total Parcels:</span>
                          <span className="font-bold text-slate-800 dark:text-zinc-200">{fraudData.data.summary.total_parcel}</span>
                        </div>
                        <span className="text-muted-foreground/35">|</span>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground text-[10px]">Delivered:</span>
                          <span className="font-bold text-green-600">{fraudData.data.summary.success_parcel}</span>
                        </div>
                        <span className="text-muted-foreground/35">|</span>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground text-[10px]">Cancelled:</span>
                          <span className="font-bold text-red-600">{fraudData.data.summary.cancelled_parcel}</span>
                        </div>
                      </div>

                      {/* Reports List */}
                      {fraudData.reports && fraudData.reports.length > 0 && (
                        <div className="border-t pt-2 mt-1">
                          <span className="text-[10px] font-bold text-red-600 block mb-1">⚠️ Merchant Fraud Reports ({fraudData.reports.length})</span>
                          <div className="space-y-1.5 max-h-[80px] overflow-y-auto">
                            {fraudData.reports.map((report: any, idx: number) => (
                              <div key={idx} className="bg-red-50 dark:bg-red-950/20 p-1.5 rounded text-[10px] border border-red-100 dark:border-red-900/50">
                                <p className="font-semibold text-red-700 dark:text-red-400">{report.name || 'Anonymous'}: <span className="font-normal text-slate-700 dark:text-zinc-300">{report.details}</span></p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : !fraudLoading && (
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-muted-foreground">Click to fetch courier history</span>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-6 px-2 text-[10px]"
                        onClick={() => fetchFraudData(order.shippingAddress.phone)}
                      >
                        Verify Number
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <Separator />

              {/* Shipping Management (Admin Action) */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase text-muted-foreground flex items-center justify-between">
                  <span>Shipping Management</span>
                </h3>

                {(order.shippingDetails?.trackingId || order.shippingDetails?.consignmentId) ? (
                  <div className="bg-primary/5 border border-primary/10 rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Courier Service</p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <p className="font-bold text-sm">{order.shippingDetails.courierName || 'Courier'}</p>
                          {(order.shippingDetails.courierAccountName || order.warehouseName) && (
                            <Badge variant="secondary" className="text-[10px] gap-1 h-5">
                              <Warehouse className="h-3 w-3" />
                              {order.shippingDetails.courierAccountName || order.warehouseName}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <Badge variant="outline" className="bg-background shrink-0">
                        {order.shippingDetails.courierStatus || 'Processing'}
                      </Badge>
                    </div>
                    {order.shippingDetails.trackingId && (
                      <div className="flex justify-between items-center gap-2">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Tracking ID</p>
                          <div className="flex items-center gap-1.5">
                            <code className="text-sm font-mono font-bold break-all">{order.shippingDetails.trackingId}</code>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(order.shippingDetails.trackingId).then(
                                  () => toast.success('Tracking ID copied!'),
                                  () => toast.error('Failed to copy')
                                );
                              }}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-primary shrink-0"
                              title="Copy Tracking ID"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {order.shippingDetails.trackingUrl && (
                          <a
                            href={order.shippingDetails.trackingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-primary hover:underline flex items-center gap-1 shrink-0"
                          >
                            Track Status <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                    {order.shippingDetails.consignmentId && (
                      <div className="flex justify-between items-center gap-2 pt-2 border-t border-primary/10">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Consignment ID</p>
                          <div className="flex items-center gap-1.5">
                            <code className="text-sm font-mono font-bold break-all">{order.shippingDetails.consignmentId}</code>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(String(order.shippingDetails.consignmentId)).then(
                                  () => toast.success('Consignment ID copied!'),
                                  () => toast.error('Failed to copy')
                                );
                              }}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-primary shrink-0"
                              title="Copy Consignment ID"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {String(order.shippingDetails.courierName || '').toLowerCase().includes('steadfast') &&
                          order.status !== 'Delivered' &&
                          order.status !== 'Cancelled' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={returningOrder}
                              onClick={async () => {
                                const promptRes = await Swal.fire({
                                  title: 'Request Steadfast Return?',
                                  text: `Submit return request for Consignment #${order.shippingDetails.consignmentId}`,
                                  input: 'text',
                                  inputPlaceholder: 'Optional return reason...',
                                  icon: 'warning',
                                  showCancelButton: true,
                                  confirmButtonText: 'Submit Return',
                                });
                                if (!promptRes.isConfirmed) return;
                                setReturningOrder(true);
                                try {
                                  const res = await fetch('/api/admin/courier/steadfast/hub', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      action: 'create_return',
                                      orderId: order._id,
                                      accountId: order.shippingDetails?.courierAccountId || order.warehouseId || undefined,
                                      consignment_id: order.shippingDetails.consignmentId,
                                      reason: promptRes.value || undefined,
                                    }),
                                  });
                                  const data = await res.json();
                                  if (res.ok && data.success) {
                                    toast.success(data.message || 'Return request submitted!');
                                    onUpdate();
                                    const updateRes = await fetch(`/api/orders/${orderId}`);
                                    if (updateRes.ok) setOrder(await updateRes.json());
                                  } else {
                                    toast.error(data.message || 'Return request failed');
                                  }
                                } catch {
                                  toast.error('Network error submitting return');
                                } finally {
                                  setReturningOrder(false);
                                }
                              }}
                              className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
                            >
                              {returningOrder ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                              Return Parcel
                            </Button>
                          )}
                      </div>
                    )}
                    {order.shippingDetails.deliveryNote && (
                      <div className="pt-2 border-t border-primary/10 text-xs">
                        <p className="text-[11px] text-muted-foreground font-semibold">Delivery Note</p>
                        <p className="text-foreground break-words mt-0.5">{order.shippingDetails.deliveryNote}</p>
                      </div>
                    )}
                    {Array.isArray(order.shippingDetails.trackingUpdates) && order.shippingDetails.trackingUpdates.length > 0 && (
                      <div className="pt-2 border-t border-primary/10 space-y-1.5">
                        <p className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1">
                          <Clock className="h-3 w-3 text-primary" /> Courier Tracking Timeline
                        </p>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                          {[...order.shippingDetails.trackingUpdates].reverse().map((upd: any, uIdx: number) => (
                            <div key={uIdx} className="text-[11px] rounded-md bg-background border border-border/70 px-2.5 py-1.5 flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-foreground font-medium break-words">{upd.message}</p>
                                {upd.status && (
                                  <span className="text-[10px] text-primary font-semibold capitalize">{upd.status}</span>
                                )}
                              </div>
                              {upd.timestamp && (
                                <span className="text-[10px] text-muted-foreground shrink-0">
                                  {isValid(new Date(upd.timestamp)) ? format(new Date(upd.timestamp), 'MMM dd, p') : ''}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {!hasAnyCourier ? (
                      <div className="text-xs bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 p-3 rounded-lg border border-amber-200 dark:border-amber-900">
                        <strong>Note:</strong> No courier credentials configured yet. Please configure Steadfast, Pathao, or RedX credentials in <span className="font-bold">Settings &gt; Marketing Settings &gt; Courier</span> to enable automated booking.
                      </div>
                    ) : (
                      <>
                        {/* Courier Selection Tabs */}
                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/40 rounded-xl border border-border w-full">
                          <button
                            type="button"
                            onClick={() => setSelectedCourier('steadfast')}
                            className={`py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all flex flex-col sm:flex-row items-center justify-center gap-1 min-w-0 ${
                              selectedCourier === 'steadfast'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              <Truck className="h-3.5 w-3.5 shrink-0" />
                              Steadfast
                            </span>
                            {!isSteadfastConfigured && (
                              <span className="text-[8px] sm:text-[9px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full font-normal">Unconfigured</span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedCourier('pathao')}
                            className={`py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all flex flex-col sm:flex-row items-center justify-center gap-1 min-w-0 ${
                              selectedCourier === 'pathao'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              <Truck className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                              Pathao
                            </span>
                            {!isPathaoConfigured && (
                              <span className="text-[8px] sm:text-[9px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full font-normal">Unconfigured</span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedCourier('redx')}
                            className={`py-2 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all flex flex-col sm:flex-row items-center justify-center gap-1 min-w-0 ${
                              selectedCourier === 'redx'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              <Truck className="h-3.5 w-3.5 shrink-0 text-red-500" />
                              RedX
                            </span>
                            {!isRedxConfigured && (
                              <span className="text-[8px] sm:text-[9px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full font-normal">Unconfigured</span>
                            )}
                          </button>
                        </div>

                        {warehouses.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                                <Warehouse className="h-3 w-3 text-primary" /> Dispatch Warehouse / Store
                              </label>
                              <select
                                value={selectedWarehouseId}
                                onChange={(e) => setSelectedWarehouseId(e.target.value)}
                                className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                              >
                                {warehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.name}{w.isDefault ? ' (Default)' : ''}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-muted-foreground">Delivery Note (Optional)</label>
                              <input
                                type="text"
                                placeholder="e.g. Call before delivery, fragile..."
                                value={deliveryNoteInput}
                                onChange={(e) => setDeliveryNoteInput(e.target.value)}
                                className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary"
                              />
                            </div>
                          </div>
                        )}

                        <button
                          disabled={
                            bookingLoading ||
                            (selectedCourier === 'steadfast' && !isSteadfastConfigured) ||
                            (selectedCourier === 'pathao' && !isPathaoConfigured) ||
                            (selectedCourier === 'redx' && !isRedxConfigured)
                          }
                          onClick={async () => {
                            const courierNameUpper = selectedCourier.toUpperCase();

                            const result = await Swal.fire({
                              title: `Hand over to ${courierNameUpper}?`,
                              text: `Are you sure you want to book Order #${String(order._id).slice(-8).toUpperCase()} with ${courierNameUpper}?`,
                              icon: 'question',
                              showCancelButton: true,
                              confirmButtonColor: '#2563eb',
                              confirmButtonText: `Yes, send to ${courierNameUpper}!`
                            });

                            if (!result.isConfirmed) return;

                            setBookingLoading(true);
                            try {
                              const endpoint =
                                selectedCourier === 'steadfast'
                                  ? '/api/admin/courier/steadfast'
                                  : selectedCourier === 'pathao'
                                  ? '/api/admin/courier/pathao'
                                  : '/api/admin/courier/redx';

                              const res = await fetch(endpoint, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  orderIds: [order._id],
                                  ...(selectedWarehouseId ? { courierAccountId: selectedWarehouseId } : {}),
                                  ...(deliveryNoteInput.trim() ? { note: deliveryNoteInput.trim() } : {}),
                                })
                              });

                              const data = await res.json();
                              if (res.ok) {
                                const hasFailures = data.results && data.results.some((r: any) => !r.success);
                                if (hasFailures) {
                                  const firstFail = data.results.find((r: any) => !r.success);
                                  toast.error(`${data.message || 'Partial booking failure'}. Reason: ${firstFail?.message || 'Unknown error'}`);
                                } else {
                                  toast.success(data.message || `${courierNameUpper} booked successfully!`);
                                }
                                onUpdate();
                                const updateRes = await fetch(`/api/orders/${orderId}`);
                                if (updateRes.ok) setOrder(await updateRes.json());
                              } else {
                                toast.error(data.message || `${courierNameUpper} booking failed`);
                              }
                            } catch (e) {
                              toast.error('Network error during courier booking');
                            } finally {
                              setBookingLoading(false);
                            }
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {bookingLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                          Hand over to {selectedCourier.toUpperCase()}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Internal Note */}
              {order.internalNote && (
                <>
                  <Separator />
                  <div className="space-y-2 bg-yellow-50 dark:bg-yellow-950/20 p-3 rounded-lg border border-yellow-200/50">
                    <h4 className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300">Internal Note (Admin/Manager)</h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{order.internalNote}</p>
                  </div>
                </>
              )}

              <Separator />

              {/* Items */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold uppercase text-muted-foreground">Order Items</h4>
                <div className="space-y-3">
                  {(order.items || []).map((item: any, i: number) => (
                    <div key={item._id || item.id || i} className="flex items-center justify-between text-sm gap-3 min-w-0">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="h-12 w-12 rounded border overflow-hidden bg-muted flex-shrink-0">
                          {item.image ? (
                            <Image src={item.image} alt={item.name} width={48} height={48} className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">No Img</div>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="font-medium line-clamp-2 break-words">{item.name}</span>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5">
                            {item.color && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-muted/50">{item.color}</Badge>}
                            {item.size && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-muted/50">Size: {item.size}</Badge>}
                            <span className="text-xs text-muted-foreground ml-1">৳{Math.round(Number(item.price) || 0)} × {item.quantity}</span>
                            {item.batchesUsed && item.batchesUsed.length > 0 && (
                              <div className="flex flex-wrap gap-1 ml-2">
                                {item.batchesUsed.map((b: any, bIdx: number) => (
                                  <Badge key={bIdx} variant="secondary" className="text-[9px] py-0 h-4 px-1.5 bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                                    Batch {b.batchNumber}: {b.quantity}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="font-bold shrink-0">
                        ৳{Math.round(Number(item.price || 0) * (item.quantity || 0))}
                      </div>
                    </div>
                  ))}
                </div>

                {(() => {
                  const subtotal = (order.items || []).reduce(
                    (sum: number, item: any) =>
                      sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
                    0
                  );
                  const deliveryCharge = Number(order.deliveryCharge) || 0;
                  const totalAmount = Number(order.totalAmount) || 0;
                  const explicitDiscount =
                    (Number(order.couponDiscountAmount) || 0) +
                    (Number(order.walletAmountUsed) || 0) +
                    (Number(order.comboDiscountAmount) || 0);
                  const totalDiscount = Math.max(
                    0,
                    explicitDiscount,
                    Math.round(subtotal + deliveryCharge - totalAmount)
                  );
                  const paidAmount =
                    order.paymentStatus === 'Paid'
                      ? totalAmount
                      : Number(order.paidAmount) || 0;
                  const dueAmount = Math.max(0, totalAmount - paidAmount);

                  return (
                    <div className="pt-4 border-t border-border space-y-2">
                      <div className="rounded-xl bg-muted/30 border border-border/60 p-3.5 space-y-2 text-sm">
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>Total Price</span>
                          <span className="font-semibold text-foreground">
                            ৳{Math.round(subtotal).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>
                            Total Discount
                            {order.couponCode ? ` (${order.couponCode})` : ''}
                          </span>
                          <span className={totalDiscount > 0 ? 'font-semibold text-primary' : 'text-muted-foreground'}>
                            {totalDiscount > 0 ? `-৳${Math.round(totalDiscount).toLocaleString()}` : '৳0'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>Delivery Charge</span>
                          <span className="font-semibold text-foreground">
                            ৳{Math.round(deliveryCharge).toLocaleString()}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-border flex justify-between items-center text-lg">
                          <span className="font-bold text-foreground">Total Amount</span>
                          <span className="font-black text-primary">
                            ৳{Math.round(totalAmount).toLocaleString()}
                          </span>
                        </div>
                        {paidAmount > 0 && dueAmount > 0 && (
                          <div className="pt-1.5 border-t border-border/60 space-y-1 text-xs">
                            <div className="flex justify-between items-center text-muted-foreground">
                              <span>Paid Amount</span>
                              <span className="font-semibold text-foreground">৳{Math.round(paidAmount).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center font-bold text-destructive">
                              <span>Due Amount</span>
                              <span>৳{Math.round(dueAmount).toLocaleString()}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Quick Actions for Manual Payments */}
              {order.paymentMethod === 'Manual' && order.paymentStatus === 'Pending' && order.status !== 'Cancelled' && (
                <div className="mt-6 pt-4 border-t flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const result = await Swal.fire({
                        title: 'Cancel Order?',
                        text: "Are you sure you want to cancel this order?",
                        icon: 'question',
                        showCancelButton: true,
                        confirmButtonColor: '#d33',
                        cancelButtonColor: '#aaa',
                        confirmButtonText: 'Yes, cancel it!',
                      });
                      if (result.isConfirmed) {
                        try {
                          const res = await fetch(`/api/orders/${order._id}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'Cancelled' }),
                          });
                          if (res.ok) {
                            toast.success('Order cancelled successfully');
                            onUpdate();
                            onOpenChange(false);
                          } else {
                            toast.error('Failed to update order');
                          }
                        } catch (e) {
                          toast.error('Error updating order');
                        }
                      }
                    }}
                    className="rounded-xl h-11 flex-1 font-bold text-destructive hover:bg-destructive/5"
                  >
                    Reject & Cancel Order
                  </Button>
                  <Button
                    onClick={async () => {
                      const result = await Swal.fire({
                        title: 'Approve Payment & Order?',
                        text: `Confirm manual payment and mark order #${order._id.slice(-8).toUpperCase()} as Confirmed & Paid?`,
                        icon: 'question',
                        showCancelButton: true,
                        confirmButtonColor: '#00D1B2',
                        confirmButtonText: 'Yes, Approve!'
                      });
                      if (result.isConfirmed) {
                        try {
                          const res = await fetch(`/api/orders/${order._id}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'Confirmed', paymentStatus: 'Paid' }),
                          });
                          if (res.ok) {
                            toast.success('Order approved successfully');
                            onUpdate();
                            onOpenChange(false);
                          } else {
                            toast.error('Failed to approve order');
                          }
                        } catch (e) {
                          toast.error('Error approving order');
                        }
                      }
                    }}
                    className="rounded-xl h-11 flex-1 font-black uppercase tracking-wider text-xs shadow-md shadow-primary/10"
                  >
                    Approve Manual Payment
                  </Button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="py-10 text-center text-muted-foreground">
            No details found for this order.
          </div>
        )}
      </DialogContent>

    </Dialog>
  );
}
