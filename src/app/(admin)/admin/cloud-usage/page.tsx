'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  CalendarClock,
  Cpu,
  Gauge,
  Layers,
  Lock,
  RefreshCw,
  Server,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

interface ServiceUsageItem {
  name: string;
  category: string;
  costUsd: number;
  quantity: number;
  unit: string;
  sharePercent: number;
}

interface CategoryUsageItem {
  name: string;
  costUsd: number;
  sharePercent: number;
}

interface DailyUsageItem {
  date: string;
  label: string;
  costUsd: number;
}

interface CloudUsageResponse {
  project?: {
    name?: string;
    updatedAt?: number | null;
  };
  billingPeriod: {
    start: string;
    end: string;
    daysLeft: number;
  };
  summary: {
    totalCostUsd: number;
    monthlyLimitUsd: number;
    remainingUsd: number;
    usagePercent: number;
    activeServicesCount: number;
    topService: string;
  };
  services: ServiceUsageItem[];
  categories: CategoryUsageItem[];
  dailyTrend: DailyUsageItem[];
  fetchedAt: string;
  cached?: boolean;
}

const CHART_COLORS = [
  'var(--primary)',
  'var(--chart-2, #0ea5e9)',
  'var(--chart-3, #f59e0b)',
  'var(--chart-4, #8b5cf6)',
  'var(--chart-5, #10b981)',
  'var(--accent-foreground)',
];

function formatUsd(val: number) {
  if (val > 0 && val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(2)}`;
}

function formatQty(qty: number, unit: string) {
  if (!qty) return '—';
  const formatted = qty >= 1000 ? qty.toLocaleString(undefined, { maximumFractionDigits: 1 }) : String(qty);
  return unit ? `${formatted} ${unit}` : formatted;
}

const CLIENT_CACHE_KEY = 'admin_cloud_usage_cache_v1';
const CLIENT_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export default function CloudUsagePage() {
  const [data, setData] = useState<CloudUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorState, setErrorState] = useState<{ status: number; message: string } | null>(null);

  const fetchUsage = useCallback(async (forceRefresh = false) => {
    try {
      if (!forceRefresh && typeof window !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(CLIENT_CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.data && parsed?.savedAt && Date.now() - parsed.savedAt < CLIENT_CACHE_TTL_MS) {
              setData(parsed.data);
              setLoading(false);
              return;
            }
          }
        } catch {
          // Ignore storage parse errors
        }
      }

      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorState(null);

      const res = await fetch(`/api/admin/vercel-usage${forceRefresh ? '?refresh=true' : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorState({
          status: res.status,
          message: json.error || 'Failed to load cloud usage metrics.',
        });
        if (forceRefresh) toast.error(json.error || 'Refresh failed');
        return;
      }

      setData(json);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(
            CLIENT_CACHE_KEY,
            JSON.stringify({ data: json, savedAt: Date.now() })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      if (forceRefresh) toast.success('Live cloud usage data refreshed');
    } catch {
      setErrorState({
        status: 500,
        message: 'Network error while fetching cloud usage data.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchUsage(false);
  }, [fetchUsage]);

  if (loading) {
    return (
      <div className="px-[2px] py-3 md:px-4 md:py-6 space-y-4 md:space-y-6 w-full">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-56 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (errorState) {
    const isForbidden = errorState.status === 403;
    return (
      <div className="px-[2px] py-3 md:px-4 md:py-6 max-w-2xl mx-auto mt-10">
        <Card className="border-border bg-card rounded-2xl text-center p-8 space-y-4">
          <div className="mx-auto size-14 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
            {isForbidden ? <Lock className="size-7" /> : <Server className="size-7" />}
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">
              {isForbidden ? 'Cloud Usage Hidden' : 'Unable to Load Cloud Usage'}
            </h2>
            <p className="text-sm text-muted-foreground">{errorState.message}</p>
          </div>
          {!isForbidden && (
            <Button onClick={() => fetchUsage(true)} className="rounded-xl">
              <RefreshCw className="size-4 mr-2" />
              Try Again
            </Button>
          )}
        </Card>
      </div>
    );
  }

  if (!data) return null;

  const { summary, billingPeriod, services, categories, dailyTrend } = data;
  const isNearLimit = summary.usagePercent >= 85;
  const isWarning = summary.usagePercent >= 65 && summary.usagePercent < 85;

  const periodStartStr = new Date(billingPeriod.start).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const periodEndStr = new Date(billingPeriod.end).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const topBarServices = services.slice(0, 8);

  return (
    <div className="px-[2px] py-3 md:px-4 md:py-6 space-y-4 md:space-y-6 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Cloud Usage &amp; Limits
            </h1>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
            <CalendarClock className="size-4 text-primary shrink-0" />
            <span>
              Billing Cycle: <strong className="text-foreground">{periodStartStr}</strong> –{' '}
              <strong className="text-foreground">{periodEndStr}</strong>
            </span>
            <span className="text-border">•</span>
            <span className="font-semibold text-primary">{billingPeriod.daysLeft} days left</span>
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => fetchUsage(true)}
          disabled={refreshing}
          className="rounded-xl self-start sm:self-auto"
        >
          <RefreshCw className={`size-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Data'}
        </Button>
      </div>

      {/* Main Limit Progress Card */}
      <Card className="border-border bg-card rounded-2xl overflow-hidden shadow-sm">
        <CardContent className="p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Current Cycle Cloud Usage
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl md:text-4xl font-black tracking-tight text-foreground">
                  {formatUsd(summary.totalCostUsd)}
                </span>
                <span className="text-sm md:text-base font-medium text-muted-foreground">
                  / {formatUsd(summary.monthlyLimitUsd)} limit
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={isNearLimit ? 'destructive' : 'secondary'}
                className="text-xs px-3 py-1 font-bold rounded-full"
              >
                {summary.usagePercent.toFixed(1)}% Used
              </Badge>
              <Badge variant="outline" className="text-xs px-3 py-1 rounded-full">
                {formatUsd(summary.remainingUsd)} Remaining
              </Badge>
            </div>
          </div>

          {/* Animated Progress Bar */}
          <div className="space-y-1.5">
            <div className="w-full h-3.5 bg-muted rounded-full overflow-hidden border border-border/60">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  isNearLimit
                    ? 'bg-destructive'
                    : isWarning
                    ? 'bg-primary/85'
                    : 'bg-primary'
                }`}
                style={{ width: `${Math.max(summary.usagePercent, summary.totalCostUsd > 0 ? 2 : 0)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>0%</span>
              <span>50%</span>
              <span>100% ({formatUsd(summary.monthlyLimitUsd)})</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Used This Cycle</p>
              <p className="text-xl md:text-2xl font-bold text-foreground truncate">
                {formatUsd(summary.totalCostUsd)}
              </p>
              <p className="text-[11px] text-muted-foreground">Live project metering</p>
            </div>
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Gauge className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Remaining Quota</p>
              <p className="text-xl md:text-2xl font-bold text-foreground truncate">
                {formatUsd(summary.remainingUsd)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {(100 - summary.usagePercent).toFixed(1)}% available
              </p>
            </div>
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Activity className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Active Resources</p>
              <p className="text-xl md:text-2xl font-bold text-foreground">
                {summary.activeServicesCount}
              </p>
              <p className="text-[11px] text-muted-foreground">Metered services</p>
            </div>
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Layers className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Top Resource</p>
              <p className="text-base md:text-lg font-bold text-foreground truncate" title={summary.topService}>
                {summary.topService}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {services[0] ? `${formatUsd(services[0].costUsd)} (${services[0].sharePercent}%)` : 'No usage yet'}
              </p>
            </div>
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Cpu className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row: Daily Trend AreaChart + Category Donut PieChart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-6">
        <Card className="lg:col-span-2 border-border bg-card rounded-2xl shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base md:text-lg flex items-center gap-2">
              <TrendingUp className="size-4 text-primary" />
              Daily Usage Trend
            </CardTitle>
            <CardDescription>Daily metered cloud consumption in the current billing cycle</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {dailyTrend.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No daily usage recorded yet for this cycle.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cloudUsageGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `$${Number(v).toFixed(2)}`}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--popover)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        color: 'var(--popover-foreground)',
                        fontSize: '12px',
                      }}
                      formatter={(value: any) => [formatUsd(Number(value || 0)), 'Daily Usage']}
                    />
                    <Area
                      type="monotone"
                      dataKey="costUsd"
                      stroke="var(--primary)"
                      strokeWidth={2.5}
                      fill="url(#cloudUsageGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base md:text-lg flex items-center gap-2">
              <Layers className="size-4 text-primary" />
              Usage by Category
            </CardTitle>
            <CardDescription>Distribution across compute, network &amp; build</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {categories.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No category data yet.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categories}
                        dataKey="costUsd"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {categories.map((entry, idx) => (
                          <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--popover)',
                          borderColor: 'var(--border)',
                          borderRadius: '12px',
                          color: 'var(--popover-foreground)',
                          fontSize: '12px',
                        }}
                        formatter={(value: any) => [formatUsd(Number(value || 0)), 'Usage']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {categories.map((cat, idx) => (
                    <div key={cat.name} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="text-foreground font-medium truncate">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-muted-foreground">{cat.sharePercent}%</span>
                        <span className="font-bold text-foreground">{formatUsd(cat.costUsd)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Resource Breakdown: Horizontal Bar Chart + Detailed List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base md:text-lg">Top Metered Resources</CardTitle>
            <CardDescription>Cost comparison across individual cloud metrics</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {topBarServices.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No metered resources recorded yet.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topBarServices}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `$${Number(v).toFixed(2)}`}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={145}
                      tick={{ fontSize: 11, fill: 'var(--foreground)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--popover)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        color: 'var(--popover-foreground)',
                        fontSize: '12px',
                      }}
                      formatter={(value: any) => [formatUsd(Number(value || 0)), 'Cost']}
                    />
                    <Bar dataKey="costUsd" fill="var(--primary)" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card rounded-2xl shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base md:text-lg">Detailed Usage Breakdown</CardTitle>
            <CardDescription>All metered services for this store in the current cycle</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {services.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No usage details yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {services.map((svc) => (
                  <div
                    key={svc.name}
                    className="p-3 rounded-xl border border-border/70 bg-muted/30 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs md:text-sm font-semibold text-foreground truncate">
                          {svc.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {svc.category} • {formatQty(svc.quantity, svc.unit)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs md:text-sm font-bold text-foreground">
                          {formatUsd(svc.costUsd)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{svc.sharePercent}% share</p>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.max(svc.sharePercent, svc.costUsd > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
