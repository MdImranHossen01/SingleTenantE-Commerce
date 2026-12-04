import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import LedgerAccount from '@/models/LedgerAccount';
import {
  seedLedgerAccounts,
  syncCreditOrdersToLedgerAR,
  recalculateLedgerBalanceByAccountId,
} from '@/lib/ledgerHelper';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (!session || !['admin', 'super_admin'].includes(userRole)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    await seedLedgerAccounts();

    const sync = req.nextUrl.searchParams.get('sync') === 'true';
    if (sync) {
      await syncCreditOrdersToLedgerAR();
      const allAccounts = await LedgerAccount.find({}).select('_id').lean();
      for (const acc of allAccounts) {
        await recalculateLedgerBalanceByAccountId(acc._id);
      }
    }

    const rawAccounts = await LedgerAccount.find({})
      .sort({ name: 1 })
      .lean();

    // Normalize fields so legacy SingleTenant accounts (accountCategory/accountNo/note)
    // and newly created accounts (category/accountNumber/description) render consistently
    const accounts = rawAccounts.map((acc: any) => ({
      ...acc,
      category:
        acc.category ||
        acc.accountCategory ||
        (acc.code === 'CASH' ? 'Cash' : acc.code === 'BANK' ? 'Bank' : 'Other'),
      accountNumber: acc.accountNumber || acc.accountNo || '',
      description: acc.description || acc.note || '',
    }));

    return NextResponse.json({ accounts });
  } catch (error: any) {
    console.error('GET /api/admin/accounts error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (!session || !['admin', 'super_admin'].includes(userRole)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      code,
      category,
      bankName,
      branchName,
      bankAccountType,
      accountNumber,
      mfsProvider,
      mfsType,
      openingBalance,
      description,
    } = body;

    if (!name?.trim() || !code?.trim()) {
      return NextResponse.json({ message: 'Account Name and Code are required' }, { status: 400 });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const normalizedCategory = ['Cash', 'Bank', 'MFS', 'Other'].includes(category) ? category : 'Bank';
    const initBalance = Math.max(0, Number(openingBalance) || 0);

    await connectToDatabase();

    const existing = await LedgerAccount.findOne({ code: normalizedCode }).lean();
    if (existing) {
      return NextResponse.json(
        { message: `An account with code "${normalizedCode}" already exists` },
        { status: 400 }
      );
    }

    const account = await LedgerAccount.create({
      name: name.trim(),
      code: normalizedCode,
      category: normalizedCategory,
      accountCategory: normalizedCategory,
      bankName: normalizedCategory === 'Bank' ? bankName?.trim() || undefined : undefined,
      branchName: normalizedCategory === 'Bank' ? branchName?.trim() || undefined : undefined,
      bankAccountType: normalizedCategory === 'Bank' ? bankAccountType || undefined : undefined,
      mfsProvider: normalizedCategory === 'MFS' ? mfsProvider?.trim() || undefined : undefined,
      mfsType: normalizedCategory === 'MFS' ? mfsType || undefined : undefined,
      accountNumber: accountNumber?.trim() || undefined,
      accountNo: accountNumber?.trim() || undefined,
      description: description?.trim() || undefined,
      note: description?.trim() || undefined,
      openingBalance: initBalance,
      currentBalance: initBalance,
      type: 'asset',
      createdBy: (session.user as any).id,
    });

    return NextResponse.json(
      { message: 'Account created successfully', account },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('POST /api/admin/accounts error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
