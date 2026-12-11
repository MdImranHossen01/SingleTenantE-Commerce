import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';

interface VercelChargeLine {
  BilledCost?: number;
  EffectiveCost?: number;
  BillingPeriodStart?: string;
  BillingPeriodEnd?: string;
  ChargePeriodStart?: string;
  ChargePeriodEnd?: string;
  ServiceName?: string;
  ChargeDescription?: string;
  ServiceCategory?: string;
  x_ServiceCategory?: string;
  ConsumedQuantity?: number;
  ConsumedUnit?: string;
  Tags?: {
    ProjectId?: string;
    ProjectName?: string;
  };
}

interface CacheEntry {
  expiresAt: number;
  data: any;
}

const usageCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (!session || !session.user || !['admin', 'super_admin', 'manager'].includes(role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();

    const showToAdmin = Boolean(settings?.vercelUsageConfig?.showToAdmin);
    const monthlyLimitUsd =
      typeof settings?.vercelUsageConfig?.monthlyLimitUsd === 'number' &&
      settings.vercelUsageConfig.monthlyLimitUsd > 0
        ? settings.vercelUsageConfig.monthlyLimitUsd
        : 20;

    if (role !== 'super_admin' && !showToAdmin) {
      return NextResponse.json(
        { error: 'Cloud usage dashboard is currently disabled by Super Admin.' },
        { status: 403 }
      );
    }

    const token = process.env.VERCEL_TOKEN?.trim();
    const teamId = process.env.VERCEL_ORG_ID?.trim();
    const projectId = process.env.VERCEL_PROJECT_ID?.trim();

    if (!token || !projectId) {
      return NextResponse.json(
        {
          error: 'Vercel credentials (VERCEL_TOKEN / VERCEL_PROJECT_ID) are not configured for this store.',
        },
        { status: 400 }
      );
    }

    const forceRefresh = req.nextUrl.searchParams.get('refresh') === 'true';
    const cacheKey = `${teamId || 'personal'}:${projectId}`;
    const cached = usageCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      const totalCostUsd = cached.data.summary.totalCostUsd;
      return NextResponse.json({
        ...cached.data,
        summary: {
          ...cached.data.summary,
          monthlyLimitUsd,
          remainingUsd: Math.max(0, Number((monthlyLimitUsd - totalCostUsd).toFixed(4))),
          usagePercent: Number(Math.min(100, (totalCostUsd / monthlyLimitUsd) * 100).toFixed(2)),
        },
        cached: true,
      });
    }

    const now = new Date();
    const fromDate = new Date(now.getTime() - 32 * 24 * 60 * 60 * 1000);
    const teamQuery = teamId ? `teamId=${encodeURIComponent(teamId)}&` : '';

    const chargesUrl = `https://api.vercel.com/v1/billing/charges?${teamQuery}from=${encodeURIComponent(
      fromDate.toISOString()
    )}&to=${encodeURIComponent(now.toISOString())}`;

    const projectUrl = `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}${
      teamId ? `?teamId=${encodeURIComponent(teamId)}` : ''
    }`;

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    const [chargesRes, projectRes] = await Promise.all([
      fetch(chargesUrl, { headers, cache: 'no-store' }),
      fetch(projectUrl, { headers, cache: 'no-store' }).catch(() => null),
    ]);

    if (!chargesRes.ok) {
      const errText = await chargesRes.text().catch(() => '');
      console.error('[Vercel Usage API] Billing charges fetch failed:', chargesRes.status, errText.slice(0, 300));
      return NextResponse.json(
        {
          error: `Unable to fetch usage from Vercel (HTTP ${chargesRes.status}).`,
        },
        { status: 502 }
      );
    }

    const rawNdjson = await chargesRes.text();
    const projectInfo = projectRes && projectRes.ok ? await projectRes.json().catch(() => null) : null;

    // Parse NDJSON and find active billing cycle + lines belonging ONLY to this projectId
    const allLines: VercelChargeLine[] = [];
    let latestPeriodStart: string | null = null;
    let latestPeriodEnd: string | null = null;
    let latestPeriodEndMs = 0;

    for (const rawLine of rawNdjson.split('\n')) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      try {
        const parsed: VercelChargeLine = JSON.parse(trimmed);
        if (parsed.BillingPeriodEnd) {
          const endMs = new Date(parsed.BillingPeriodEnd).getTime();
          if (endMs > latestPeriodEndMs) {
            latestPeriodEndMs = endMs;
            latestPeriodEnd = parsed.BillingPeriodEnd;
            latestPeriodStart = parsed.BillingPeriodStart || null;
          }
        }
        if (parsed.Tags?.ProjectId === projectId) {
          allLines.push(parsed);
        }
      } catch {
        // Ignore malformed NDJSON line
      }
    }

    // Filter to current billing period if available
    const periodLines = latestPeriodStart
      ? allLines.filter((l) => l.BillingPeriodStart === latestPeriodStart)
      : allLines;

    const serviceMap = new Map<
      string,
      { name: string; category: string; costUsd: number; quantity: number; unit: string }
    >();
    const categoryMap = new Map<string, number>();
    const dailyMap = new Map<string, number>();

    let totalCostUsd = 0;
    let projectName = projectInfo?.name || settings?.brandName || 'Store Project';

    for (const line of periodLines) {
      if (line.Tags?.ProjectName) {
        projectName = line.Tags.ProjectName;
      }
      const cost = Number(line.EffectiveCost ?? line.BilledCost ?? 0);
      const qty = Number(line.ConsumedQuantity ?? 0);
      const serviceName = line.ServiceName || line.ChargeDescription || 'Other Usage';
      const category = line.x_ServiceCategory || line.ServiceCategory || 'General';
      const unit = line.ConsumedUnit || '';

      totalCostUsd += cost;

      const existing = serviceMap.get(serviceName);
      if (existing) {
        existing.costUsd += cost;
        existing.quantity += qty;
      } else {
        serviceMap.set(serviceName, {
          name: serviceName,
          category,
          costUsd: cost,
          quantity: qty,
          unit,
        });
      }

      categoryMap.set(category, (categoryMap.get(category) || 0) + cost);

      if (line.ChargePeriodStart) {
        const dayKey = line.ChargePeriodStart.slice(0, 10);
        dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + cost);
      }
    }

    const services = Array.from(serviceMap.values())
      .map((s) => ({
        name: s.name,
        category: s.category,
        costUsd: Number(s.costUsd.toFixed(4)),
        quantity: Number(s.quantity.toFixed(2)),
        unit: s.unit,
        sharePercent: totalCostUsd > 0 ? Number(((s.costUsd / totalCostUsd) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.costUsd - a.costUsd);

    const categories = Array.from(categoryMap.entries())
      .map(([name, cost]) => ({
        name,
        costUsd: Number(cost.toFixed(4)),
        sharePercent: totalCostUsd > 0 ? Number(((cost / totalCostUsd) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.costUsd - a.costUsd);

    const dailyTrend = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, cost]) => {
        const d = new Date(`${date}T00:00:00Z`);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        return {
          date,
          label,
          costUsd: Number(cost.toFixed(4)),
        };
      });

    const periodEndDate = latestPeriodEnd ? new Date(latestPeriodEnd) : new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const periodStartDate = latestPeriodStart ? new Date(latestPeriodStart) : new Date(now.getFullYear(), now.getMonth(), 1);
    const daysLeft = Math.max(0, Math.ceil((periodEndDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));

    const roundedTotal = Number(totalCostUsd.toFixed(4));
    const responsePayload = {
      project: {
        id: projectId,
        name: projectName,
        framework: projectInfo?.framework || 'nextjs',
        updatedAt: projectInfo?.updatedAt || null,
      },
      billingPeriod: {
        start: periodStartDate.toISOString(),
        end: periodEndDate.toISOString(),
        daysLeft,
      },
      summary: {
        totalCostUsd: roundedTotal,
        monthlyLimitUsd,
        remainingUsd: Math.max(0, Number((monthlyLimitUsd - roundedTotal).toFixed(4))),
        usagePercent: Number(Math.min(100, (roundedTotal / monthlyLimitUsd) * 100).toFixed(2)),
        activeServicesCount: services.length,
        topService: services[0]?.name || 'None',
      },
      services,
      categories,
      dailyTrend,
      fetchedAt: now.toISOString(),
    };

    usageCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: responsePayload,
    });

    return NextResponse.json({ ...responsePayload, cached: false });
  } catch (error) {
    console.error('[Vercel Usage API] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
