import mongoose, { Document, Model, Schema } from 'mongoose';

import './User';
import './Product';
export interface IOrderItem {
  product: mongoose.Types.ObjectId;
  name: string;
  quantity: number;
  price: number;
  purchasePrice?: number;
  image?: string;
  color?: string;
  size?: string;
  batchesUsed?: {
    batchNumber: string;
    quantity: number;
  }[];
}

export interface IOrder extends Document {
  user?: mongoose.Types.ObjectId;
  items: IOrderItem[];
  shortId: string;
  totalAmount: number;
  deliveryCharge: number;
  shippingAddress: {
    fullName: string;
    phone: string;
    email?: string;
    street: string;
    city: string;
    state: string;
    division?: string;
    zipCode: string;
    country: string;
  };
  paymentMethod: string;
  paymentStatus: 'Pending' | 'Paid' | 'Failed';
  status: 'Order Placed' | 'Confirmed' | 'Paid' | 'Hold' | 'Ready for Delivery' | 'Released for Delivery' | 'Cancelled' | 'Delivered';
  transactionId?: string;
  walletAmountUsed?: number;
  earnedRewardAmount?: number;
  couponCode?: string;
  couponDiscountAmount?: number;
  isComboOrder?: boolean;
  comboOfferId?: mongoose.Types.ObjectId;
  comboName?: string;
  comboDiscountAmount?: number;
  isRewarded?: boolean;
  warehouseId?: string;
  warehouseName?: string;
  shippingDetails?: {
    courierName?: string;
    courierAccountId?: string;
    courierAccountName?: string;
    trackingId?: string;
    consignmentId?: string;
    trackingUrl?: string;
    courierStatus?: string;
    deliveryNote?: string;
    trackingUpdates?: {
      message: string;
      status?: string;
      timestamp: Date;
    }[];
  };
  isSalesCounted?: boolean;
  manualPaymentDetails?: {
    methodName?: string;
    senderNumber?: string;
    transactionId?: string;
  };
  customerNote?: string;
  internalNote?: string;
  lastContactedAt?: Date;
  contactedToday?: boolean;
  isCreditOrder?: boolean;
  expectedPaymentDate?: Date;
  paidAmount?: number;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  clientUserAgent?: string;
  eventSourceUrl?: string;
  purchaseEventSent?: boolean;
  purchaseEventSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

const OrderSchema: Schema<IOrder> = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    shortId: { type: String, unique: true, sparse: true, index: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
        price: { type: Number, required: true, min: [0.01, 'Price must be at least 0.01'] },
        purchasePrice: { type: Number, min: [0, 'Purchase price cannot be negative'] },
        image: { type: String },
        color: { type: String },
        size: { type: String },
        batchesUsed: [
          {
            batchNumber: { type: String, required: true },
            quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
          }
        ],
      },
    ],
    totalAmount: { type: Number, required: true, min: [0, 'Total amount cannot be negative'] },
    deliveryCharge: { type: Number, required: true, default: 0, min: [0, 'Delivery charge cannot be negative'] },
    shippingAddress: {
      type: {
        fullName: { type: String, required: true },
        phone: { type: String, required: true },
        email: { type: String, required: false },
        street: { type: String, required: true },
        city: { type: String, required: false, default: '' },
        state: { type: String, required: false, default: '' },
        division: { type: String, required: false, default: '' },
        zipCode: { type: String, required: false, default: '' },
        country: { type: String, required: false, default: 'Bangladesh' },
      },
      required: [true, 'Shipping address is required'],
    },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed'], default: 'Pending' },
    status: {
      type: String,
      enum: ['Order Placed', 'Confirmed', 'Paid', 'Hold', 'Ready for Delivery', 'Released for Delivery', 'Cancelled', 'Delivered'],
      default: 'Order Placed',
    },
    transactionId: { type: String },
    walletAmountUsed: { type: Number, default: 0, min: 0 },
    earnedRewardAmount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String },
    couponDiscountAmount: { type: Number, default: 0, min: 0 },
    isComboOrder: { type: Boolean, default: false, index: true },
    comboOfferId: { type: Schema.Types.ObjectId, ref: 'ComboOffer' },
    comboName: { type: String, trim: true },
    comboDiscountAmount: { type: Number, default: 0, min: 0 },
    isRewarded: { type: Boolean, default: false },
    warehouseId: { type: String, trim: true, index: true },
    warehouseName: { type: String, trim: true },
    shippingDetails: {
      courierName: { type: String },
      courierAccountId: { type: String },
      courierAccountName: { type: String },
      trackingId: { type: String },
      consignmentId: { type: String },
      trackingUrl: { type: String },
      courierStatus: { type: String },
      deliveryNote: { type: String },
      trackingUpdates: [
        {
          message: { type: String },
          status: { type: String },
          timestamp: { type: Date, default: Date.now },
        },
      ],
    },
    isSalesCounted: { type: Boolean, default: false },
    manualPaymentDetails: {
      methodName: { type: String },
      senderNumber: { type: String },
      transactionId: { type: String },
    },
    customerNote: { type: String, default: '' },
    internalNote: { type: String, default: '' },
    lastContactedAt: { type: Date },
    contactedToday: { type: Boolean, default: false },
    isCreditOrder: { type: Boolean, default: false },
    expectedPaymentDate: { type: Date },
    paidAmount: { type: Number, default: 0 },
    fbp: { type: String, trim: true },
    fbc: { type: String, trim: true },
    clientIp: { type: String, trim: true },
    clientUserAgent: { type: String },
    eventSourceUrl: { type: String, trim: true },
    purchaseEventSent: { type: Boolean, default: false },
    purchaseEventSentAt: { type: Date },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Indexes for fast dashboard and report aggregation
OrderSchema.index({ status: 1, createdAt: -1, deletedAt: 1 });
OrderSchema.index({ paymentMethod: 1, paymentStatus: 1, status: 1, deletedAt: 1 });
OrderSchema.index({ user: 1, createdAt: -1, deletedAt: 1 });
OrderSchema.index({ createdAt: -1, deletedAt: 1 });

const Order: Model<IOrder> = mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);

export default Order;
