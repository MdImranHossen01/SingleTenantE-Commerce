import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';
import Expense from '@/models/Expense';
import { recalculateLedgerBalanceByAccountId } from '@/lib/ledgerHelper';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (!session || !['admin', 'super_admin'].includes(userRole)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid Account ID' }, { status: 400 });
    }

    const body = await req.json();
    const {
      name,
      openingBalance,
      description,
      accountNumber,
      bankName,
      branchName,
      bankAccountType,
      mfsProvider,
      mfsType,
    } = body;

    await connectToDatabase();

    const account = await LedgerAccount.findById(id);
    if (!account) {
      return NextResponse.json({ message: 'Account not found' }, { status: 404 });
    }

    if (name !== undefined && typeof name === 'string' && name.trim()) {
      account.name = name.trim();
    }
    if (description !== undefined) {
      const desc = description?.trim() || '';
      account.description = desc;
      account.note = desc;
    }
    if (accountNumber !== undefined) {
      const accNum = accountNumber?.trim() || '';
      account.accountNumber = accNum;
      account.accountNo = accNum;
    }
    if (bankName !== undefined) account.bankName = bankName?.trim() || undefined;
    if (branchName !== undefined) account.branchName = branchName?.trim() || undefined;
    if (bankAccountType !== undefined && bankAccountType) account.bankAccountType = bankAccountType;
    if (mfsProvider !== undefined && mfsProvider) account.mfsProvider = mfsProvider.trim() as any;
    if (mfsType !== undefined && mfsType) account.mfsType = mfsType;

    if (openingBalance !== undefined) {
      const newOpening = Math.max(0, Number(openingBalance) || 0);
      account.openingBalance = newOpening;
    }

    await account.save();
    await recalculateLedgerBalanceByAccountId(account._id);

    const updatedAccount = await LedgerAccount.findById(account._id).lean();
    return NextResponse.json({ message: 'Account updated successfully', account: updatedAccount });
  } catch (error: any) {
    console.error('PUT /api/admin/accounts/[id] error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (!session || !['admin', 'super_admin'].includes(userRole)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid Account ID' }, { status: 400 });
    }

    await connectToDatabase();

    const account = await LedgerAccount.findById(id);
    if (!account) {
      return NextResponse.json({ message: 'Account not found' }, { status: 404 });
    }

    // Protect default core system accounts
    const isProtected =
      ['CASH', 'BANK', 'AP', 'AR', 'INTEREST_EXP'].includes(account.code?.toUpperCase()?.trim()) ||
      [
        'cash',
        'cash in hand',
        'bank',
        'bank account',
        'accounts payable',
        'accounts receivable',
        'interest expense',
      ].includes(account.name?.toLowerCase()?.trim());

    if (isProtected) {
      return NextResponse.json(
        { message: `Core system account (${account.name}) cannot be deleted as it is required for store operations.` },
        { status: 400 }
      );
    }

    // 1. Find any transfer transactions linked to this account so companion entries are also cleaned up
    const accountTransactions = await LedgerTransaction.find({ account: account._id })
      .select('transferId')
      .lean();
    const transferIds = Array.from(
      new Set(accountTransactions.map((tx: any) => tx.transferId).filter(Boolean))
    );

    let affectedAccountIds: string[] = [];
    if (transferIds.length > 0) {
      const companionTxs = await LedgerTransaction.find({
        transferId: { $in: transferIds },
        account: { $ne: account._id },
      })
        .select('account')
        .lean();

      affectedAccountIds = Array.from(
        new Set(companionTxs.map((tx: any) => String(tx.account)))
      );

      await LedgerTransaction.deleteMany({ transferId: { $in: transferIds } });
    }

    // 2. Delete all remaining ledger transactions belonging to this account
    await LedgerTransaction.deleteMany({ account: account._id });

    // 3. Delete expenses/incomes recorded under this accountCode
    await Expense.deleteMany({ accountCode: account.code });

    // 4. Delete the account itself
    await LedgerAccount.deleteOne({ _id: account._id });

    // 5. Recalculate any companion accounts affected by removed transfers
    for (const affectedId of affectedAccountIds) {
      await recalculateLedgerBalanceByAccountId(affectedId);
    }

    return NextResponse.json({
      message: `Account "${account.name}" and all related transactions and entries deleted successfully.`,
    });
  } catch (error: any) {
    console.error('DELETE /api/admin/accounts/[id] error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
