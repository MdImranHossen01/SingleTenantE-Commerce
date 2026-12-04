import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ILedgerAccount extends Document {
  name: string;
  code: string;
  category?: 'MFS' | 'Bank' | 'Cash' | 'Other';
  accountCategory?: 'MFS' | 'Bank' | 'Cash' | 'Other';
  mfsProvider?: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'mCash' | 'Other';
  mfsType?: 'Merchant' | 'Agent' | 'Personal';
  bankName?: string;
  branchName?: string;
  bankAccountType?: 'Savings' | 'Current';
  accountNumber?: string;
  accountNo?: string;
  description?: string;
  note?: string;
  openingBalance: number;
  currentBalance: number;
  type: 'asset' | 'liability' | 'expense' | 'revenue' | 'equity';
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const LedgerAccountSchema: Schema<ILedgerAccount> = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    category: { type: String, enum: ['MFS', 'Bank', 'Cash', 'Other'] },
    accountCategory: { type: String, enum: ['MFS', 'Bank', 'Cash', 'Other'] },
    mfsProvider: { type: String, enum: ['bKash', 'Nagad', 'Rocket', 'Upay', 'mCash', 'Other'] },
    mfsType: { type: String, enum: ['Merchant', 'Agent', 'Personal'] },
    bankName: { type: String },
    branchName: { type: String },
    bankAccountType: { type: String, enum: ['Savings', 'Current'] },
    accountNumber: { type: String },
    accountNo: { type: String },
    description: { type: String },
    note: { type: String },
    openingBalance: { type: Number, default: 0 },
    currentBalance: { type: Number, default: 0 },
    type: { type: String, enum: ['asset', 'liability', 'expense', 'revenue', 'equity'], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const LedgerAccount: Model<ILedgerAccount> =
  mongoose.models.LedgerAccount || mongoose.model<ILedgerAccount>('LedgerAccount', LedgerAccountSchema);

export default LedgerAccount;
