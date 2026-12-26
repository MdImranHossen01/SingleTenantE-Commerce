'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Truck, CreditCard, Globe, X, BarChart3, Settings2, Landmark, Send, Plus, Star, Trash2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ImageUpload } from '@/components/ui/image-upload';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from '@/contexts/LanguageContext';

const marketingSettingsSchema = z.object({
  subscriptionConfig: z.object({
    activationThreshold: z.coerce.number().min(0, 'Threshold cannot be negative'),
    rewardPercentage: z.coerce.number().min(0, 'Percentage cannot be negative').max(100, 'Cannot exceed 100%'),
  }).optional(),
  deliveryChargeInsideDhaka: z.coerce.number().min(0, 'Charge cannot be negative').optional(),
  deliveryChargeOutsideDhaka: z.coerce.number().min(0, 'Charge cannot be negative').optional(),
  paymentConfig: z.object({
    activeMethod: z.string().default('none'),
    sslcommerz: z.object({
      storeId: z.string().nullish().transform(val => val ?? ''),
      storePassword: z.string().nullish().transform(val => val ?? ''),
      isSandbox: z.boolean().default(true),
    }).nullable().optional(),
    bkash: z.object({
      active: z.boolean().default(false),
      appKey: z.string().nullish().transform(val => val ?? ''),
      appSecret: z.string().nullish().transform(val => val ?? ''),
      username: z.string().nullish().transform(val => val ?? ''),
      password: z.string().nullish().transform(val => val ?? ''),
      isSandbox: z.boolean().default(true),
    }).nullable().optional(),
    nagad: z.object({
      active: z.boolean().default(false),
      merchantId: z.string().nullish().transform(val => val ?? ''),
      merchantNumber: z.string().nullish().transform(val => val ?? ''),
      publicKey: z.string().nullish().transform(val => val ?? ''),
      privateKey: z.string().nullish().transform(val => val ?? ''),
      isSandbox: z.boolean().default(true),
    }).nullable().optional(),
  }).optional(),
  manualPaymentConfig: z.object({
    bkash: z.object({
      number: z.string().default(''),
      qrCode: z.string().nullish().transform(val => val ?? ''),
      active: z.boolean().default(false),
    }).nullable().optional(),
    nagad: z.object({
      number: z.string().default(''),
      qrCode: z.string().nullish().transform(val => val ?? ''),
      active: z.boolean().default(false),
    }).nullable().optional(),
    rocket: z.object({
      number: z.string().default(''),
      qrCode: z.string().nullish().transform(val => val ?? ''),
      active: z.boolean().default(false),
    }).nullable().optional(),
    banglaQr: z.object({
      qrCode: z.string().nullish().transform(val => val ?? ''),
      active: z.boolean().default(false),
    }).nullable().optional(),
    bank: z.object({
      bankName: z.string().default(''),
      accountNumber: z.string().default(''),
      routingNumber: z.string().default(''),
      branchName: z.string().default(''),
      active: z.boolean().default(false),
    }).nullable().optional(),
    instructions: z.string().nullish().transform(val => val ?? ''),
  }).optional(),
  courierConfig: z.object({
    activeProvider: z.string().default('none'),
    steadfast: z.object({
      apiKey: z.string().nullish().transform(val => val ?? ''),
      secretKey: z.string().nullish().transform(val => val ?? ''),
    }).nullable().optional(),
    steadfastAccounts: z.array(
      z.object({
        id: z.string().nullish().transform(val => val ?? ''),
        name: z.string().nullish().transform(val => val ?? ''),
        apiKey: z.string().nullish().transform(val => val ?? ''),
        secretKey: z.string().nullish().transform(val => val ?? ''),
        isDefault: z.boolean().nullish().transform(val => Boolean(val)),
        managerUserId: z.string().nullish().transform(val => val ?? ''),
        managerName: z.string().nullish().transform(val => val ?? ''),
        pathaoStoreId: z.string().nullish().transform(val => val ?? ''),
        redxPickupStoreId: z.string().nullish().transform(val => val ?? ''),
        redxApiKey: z.string().nullish().transform(val => val ?? ''),
      })
    ).nullish().transform(val => val ?? []),
    pathao: z.object({
      apiToken: z.string().nullish().transform(val => val ?? ''),
      storeId: z.string().nullish().transform(val => val ?? ''),
      isSandbox: z.boolean().nullish().transform(val => Boolean(val)),
    }).nullable().optional(),
    redx: z.object({
      apiKey: z.string().nullish().transform(val => val ?? ''),
      isSandbox: z.boolean().nullish().transform(val => Boolean(val)),
    }).nullable().optional(),
    bdCourier: z.object({
      apiKey: z.string().nullish().transform(val => val ?? ''),
    }).nullable().optional(),
  }).optional(),
  facebookDomainVerification: z.string().nullish().transform(val => val ?? ''),
  metaPixelId: z.string().nullish().transform(val => val ?? ''),
  facebookAccessToken: z.string().nullish().transform(val => val ?? ''),
  facebookTestEventCode: z.string().nullish().transform(val => val ?? ''),
  googleTagManagerId: z.string().nullish().transform(val => val ?? ''),
  tiktokPixelId: z.string().nullish().transform(val => val ?? ''),
  tiktokAccessToken: z.string().nullish().transform(val => val ?? ''),
  tiktokDomainVerification: z.string().nullish().transform(val => val ?? ''),
  tiktokTestEventCode: z.string().nullish().transform(val => val ?? ''),
});

type MarketingSettingsFormValues = z.infer<typeof marketingSettingsSchema>;

export default function MarketingSettingsPage() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [testingTiktok, setTestingTiktok] = useState(false);
  const [warehouseManagers, setWarehouseManagers] = useState<{ _id: string; name: string; email?: string; phone?: string; role?: string }[]>([]);
  const [pathaoStores, setPathaoStores] = useState<{ store_id: string; store_name: string }[]>([]);
  const [redxStores, setRedxStores] = useState<{ id: string; name: string }[]>([]);
  const [loadingCourierStores, setLoadingCourierStores] = useState<'pathao' | 'redx' | null>(null);

  const handleLoadCourierStores = async (provider: 'pathao' | 'redx') => {
    setLoadingCourierStores(provider);
    try {
      const url = provider === 'pathao' ? '/api/admin/courier/pathao?type=stores' : '/api/admin/courier/redx?type=stores';
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || `Failed to load ${provider.toUpperCase()} stores. Save API token first.`);
        return;
      }
      const list = Array.isArray(data.stores) ? data.stores : [];
      if (provider === 'pathao') {
        setPathaoStores(
          list.map((s: any) => ({
            store_id: String(s.store_id ?? s.id ?? ''),
            store_name: String(s.store_name ?? s.name ?? 'Store'),
          })).filter((s: any) => s.store_id)
        );
      } else {
        setRedxStores(
          list.map((s: any) => ({
            id: String(s.id ?? s.store_id ?? ''),
            name: String(s.name ?? s.store_name ?? 'Pickup Store'),
          })).filter((s: any) => s.id)
        );
      }
      toast.success(`Loaded ${list.length} ${provider.toUpperCase()} store(s)`);
    } catch {
      toast.error(`Error fetching ${provider.toUpperCase()} stores`);
    } finally {
      setLoadingCourierStores(null);
    }
  };

  const handleTestTiktokEvent = async () => {
    setTestingTiktok(true);
    try {
      const res = await fetch('/api/tiktok/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventName: 'ViewContent',
          eventUrl: window.location.href,
          userAgent: navigator.userAgent,
          customData: {
            currency: 'BDT',
            value: 100,
            content_type: 'product',
            content_id: 'TEST-PRODUCT-01',
            content_name: 'TikTok CAPI Test Event',
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`TikTok Server Event sent! Event ID: ${data.eventId}`);
      } else if (data.skipped) {
        toast.error(data.reason || data.details?.message || 'TikTok event skipped. Save Pixel ID & Access Token first.');
      } else {
        toast.error(data.error || 'Failed to send TikTok test event');
      }
    } catch {
      toast.error('Network error while testing TikTok Events API');
    } finally {
      setTestingTiktok(false);
    }
  };

  const form = useForm<MarketingSettingsFormValues>({
    resolver: zodResolver(marketingSettingsSchema) as any,
    defaultValues: {
      subscriptionConfig: {
        activationThreshold: 0,
        rewardPercentage: 0,
      },
      deliveryChargeInsideDhaka: 60,
      deliveryChargeOutsideDhaka: 120,
      paymentConfig: {
        activeMethod: 'none',
        sslcommerz: {
          storeId: '',
          storePassword: '',
          isSandbox: true,
        },
        bkash: {
          active: false,
          appKey: '',
          appSecret: '',
          username: '',
          password: '',
          isSandbox: true,
        },
        nagad: {
          active: false,
          merchantId: '',
          merchantNumber: '',
          publicKey: '',
          privateKey: '',
          isSandbox: true,
        },
      },
      manualPaymentConfig: {
        bkash: { number: '', qrCode: '', active: false },
        nagad: { number: '', qrCode: '', active: false },
        rocket: { number: '', qrCode: '', active: false },
        banglaQr: { qrCode: '', active: false },
        bank: { bankName: '', accountNumber: '', routingNumber: '', branchName: '', active: false },
        instructions: '',
      },
      courierConfig: {
        activeProvider: 'none',
        steadfast: { apiKey: '', secretKey: '' },
        steadfastAccounts: [],
        pathao: { apiToken: '', storeId: '', isSandbox: false },
        redx: { apiKey: '', isSandbox: false },
        bdCourier: { apiKey: '' },
      },
      facebookDomainVerification: '',
      metaPixelId: '',
      facebookAccessToken: '',
      facebookTestEventCode: '',
      googleTagManagerId: '',
      tiktokPixelId: '',
      tiktokAccessToken: '',
      tiktokDomainVerification: '',
      tiktokTestEventCode: '',
    },
  });

  useEffect(() => {
    const controller = new AbortController();

    async function fetchSettings() {
      try {
        const res = await fetch('/api/settings', { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();

          const result = marketingSettingsSchema.safeParse(data);
          if (result.success) {
            if (!controller.signal.aborted) {
              const sanitizedData: MarketingSettingsFormValues = {
                subscriptionConfig: {
                  activationThreshold: result.data.subscriptionConfig?.activationThreshold ?? 0,
                  rewardPercentage: result.data.subscriptionConfig?.rewardPercentage ?? 0,
                },
                deliveryChargeInsideDhaka: result.data.deliveryChargeInsideDhaka ?? 60,
                deliveryChargeOutsideDhaka: result.data.deliveryChargeOutsideDhaka ?? 120,
                paymentConfig: {
                  activeMethod: result.data.paymentConfig?.activeMethod || 'none',
                  sslcommerz: {
                    storeId: result.data.paymentConfig?.sslcommerz?.storeId || '',
                    storePassword: result.data.paymentConfig?.sslcommerz?.storePassword || '',
                    isSandbox: result.data.paymentConfig?.sslcommerz?.isSandbox ?? true,
                  },
                  bkash: {
                    active: result.data.paymentConfig?.bkash?.active ?? false,
                    appKey: result.data.paymentConfig?.bkash?.appKey || '',
                    appSecret: result.data.paymentConfig?.bkash?.appSecret || '',
                    username: result.data.paymentConfig?.bkash?.username || '',
                    password: result.data.paymentConfig?.bkash?.password || '',
                    isSandbox: result.data.paymentConfig?.bkash?.isSandbox ?? true,
                  },
                  nagad: {
                    active: result.data.paymentConfig?.nagad?.active ?? false,
                    merchantId: result.data.paymentConfig?.nagad?.merchantId || '',
                    merchantNumber: result.data.paymentConfig?.nagad?.merchantNumber || '',
                    publicKey: result.data.paymentConfig?.nagad?.publicKey || '',
                    privateKey: result.data.paymentConfig?.nagad?.privateKey || '',
                    isSandbox: result.data.paymentConfig?.nagad?.isSandbox ?? true,
                  },
                },
                manualPaymentConfig: {
                  bkash: {
                    number: result.data.manualPaymentConfig?.bkash?.number || '',
                    qrCode: result.data.manualPaymentConfig?.bkash?.qrCode || '',
                    active: result.data.manualPaymentConfig?.bkash?.active ?? false,
                  },
                  nagad: {
                    number: result.data.manualPaymentConfig?.nagad?.number || '',
                    qrCode: result.data.manualPaymentConfig?.nagad?.qrCode || '',
                    active: result.data.manualPaymentConfig?.nagad?.active ?? false,
                  },
                  rocket: {
                    number: result.data.manualPaymentConfig?.rocket?.number || '',
                    qrCode: result.data.manualPaymentConfig?.rocket?.qrCode || '',
                    active: result.data.manualPaymentConfig?.rocket?.active ?? false,
                  },
                  banglaQr: {
                    qrCode: result.data.manualPaymentConfig?.banglaQr?.qrCode || '',
                    active: result.data.manualPaymentConfig?.banglaQr?.active ?? false,
                  },
                  bank: {
                    bankName: result.data.manualPaymentConfig?.bank?.bankName || '',
                    accountNumber: result.data.manualPaymentConfig?.bank?.accountNumber || '',
                    routingNumber: result.data.manualPaymentConfig?.bank?.routingNumber || '',
                    branchName: result.data.manualPaymentConfig?.bank?.branchName || '',
                    active: result.data.manualPaymentConfig?.bank?.active ?? false,
                  },
                  instructions: result.data.manualPaymentConfig?.instructions || '',
                },
                courierConfig: {
                  activeProvider: result.data.courierConfig?.activeProvider || 'none',
                  steadfast: {
                    apiKey: result.data.courierConfig?.steadfast?.apiKey || '',
                    secretKey: result.data.courierConfig?.steadfast?.secretKey || '',
                  },
                  steadfastAccounts: (() => {
                    const list = result.data.courierConfig?.steadfastAccounts || [];
                    if (list.length > 0) return list;
                    const legKey = result.data.courierConfig?.steadfast?.apiKey || '';
                    const legSec = result.data.courierConfig?.steadfast?.secretKey || '';
                    if (legKey || legSec) {
                      return [{
                        id: 'default',
                        name: 'Main Warehouse',
                        apiKey: legKey,
                        secretKey: legSec,
                        isDefault: true,
                        managerUserId: '',
                        managerName: '',
                        pathaoStoreId: result.data.courierConfig?.pathao?.storeId || '',
                        redxPickupStoreId: '',
                        redxApiKey: '',
                      }];
                    }
                    return [];
                  })(),
                  pathao: {
                    apiToken: result.data.courierConfig?.pathao?.apiToken || '',
                    storeId: result.data.courierConfig?.pathao?.storeId || '',
                    isSandbox: Boolean(result.data.courierConfig?.pathao?.isSandbox),
                  },
                  redx: {
                    apiKey: result.data.courierConfig?.redx?.apiKey || '',
                    isSandbox: Boolean(result.data.courierConfig?.redx?.isSandbox),
                  },
                  bdCourier: {
                    apiKey: result.data.courierConfig?.bdCourier?.apiKey || '',
                  },
                },
                facebookDomainVerification: result.data.facebookDomainVerification || '',
                metaPixelId: result.data.metaPixelId || '',
                facebookAccessToken: result.data.facebookAccessToken || '',
                facebookTestEventCode: result.data.facebookTestEventCode || '',
                googleTagManagerId: result.data.googleTagManagerId || '',
                tiktokPixelId: result.data.tiktokPixelId || '',
                tiktokAccessToken: result.data.tiktokAccessToken || '',
                tiktokDomainVerification: result.data.tiktokDomainVerification || '',
                tiktokTestEventCode: result.data.tiktokTestEventCode || '',
              };
              form.reset(sanitizedData);
            }
          } else {
            console.error('Settings validation failed:', result.error);
            toast.error(t("marketing.invalid_settings") as string);
          }
        } else {
          if (!controller.signal.aborted) {
            toast.error(`${t("marketing.failed_load")}: ${res.status} ${res.statusText}`);
          }
        }
      } catch (error: any) {
        if (error.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          toast.error(t("marketing.failed_load") as string);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchSettings();
    fetch('/api/admin/users?eligibleWarehouseManagers=true', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!controller.signal.aborted && Array.isArray(d?.users)) {
          setWarehouseManagers(d.users);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [form]);

  const onSubmit = async (values: MarketingSettingsFormValues) => {
    setSubmitting(true);
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      if (response.ok) {
        toast.success(t("marketing.settings_updated") as string);
      } else {
        toast.error(t("marketing.failed_update") as string);
      }
    } catch (error) {
      toast.error(t("marketing.error_updating") as string);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-4 px-[1px] pt-[1px] pb-4 md:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 w-full px-[1px] md:px-0 mb-[1px] md:mb-0">
        <h1 className="hidden md:block text-2xl font-bold tracking-tight">{t("marketing.title")}</h1>
        <Button type="submit" form="marketing-settings-form" disabled={submitting} className="w-full md:w-auto">
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("marketing.save_changes")}
        </Button>
      </div>

      <Form {...form}>
        <form id="marketing-settings-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Tabs defaultValue="loyalty" className="w-full">
            <TabsList className="grid w-full grid-cols-4 lg:w-[480px]">
              <TabsTrigger value="loyalty">{t("marketing.tab_loyalty")}</TabsTrigger>
              <TabsTrigger value="payment">{t("marketing.tab_payment")}</TabsTrigger>
              <TabsTrigger value="courier">{t("marketing.tab_courier")}</TabsTrigger>
              <TabsTrigger value="marketing">{t("marketing.tab_marketing")}</TabsTrigger>
            </TabsList>

            {/* 1. Loyalty Tab */}
            <TabsContent value="loyalty" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{t("marketing.loyalty_title")}</CardTitle>
                  <CardDescription>{t("marketing.loyalty_desc")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="subscriptionConfig.activationThreshold"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("marketing.activation_threshold")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="5000"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormDescription>{t("marketing.activation_desc")}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="subscriptionConfig.rewardPercentage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("marketing.reward_percentage")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="5"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormDescription>{t("marketing.reward_desc")}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="rounded-lg border p-4 bg-primary/5">
                    <h4 className="text-sm font-bold mb-2">{t("marketing.how_it_works")}</h4>
                    <ul className="text-sm space-y-1 list-disc list-inside text-muted-foreground">
                      <li>{t("marketing.loyalty_rule_1")}</li>
                      <li>{t("marketing.loyalty_rule_2")}<strong>{t("marketing.active")}</strong>{t("marketing.loyalty_rule_2_after")}{form.watch('subscriptionConfig.activationThreshold')}{t("marketing.tk")}</li>
                      <li>{t("marketing.loyalty_rule_3")}<strong>{form.watch('subscriptionConfig.rewardPercentage')}</strong>{t("marketing.loyalty_rule_3_after")}</li>
                      <li>{t("marketing.loyalty_rule_4")}</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 2. Payment Tab */}
            <TabsContent value="payment" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" /> {t("marketing.payment_sslcommerz_title")}
                  </CardTitle>
                  <CardDescription>{t("marketing.payment_sslcommerz_desc")}</CardDescription>
                </CardHeader>
                <CardContent className="px-0 py-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-1 space-y-4">
                    <FormField
                      control={form.control}
                      name="paymentConfig.activeMethod"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold">{t("marketing.active_payment_method")}</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-12 rounded-xl">
                                <SelectValue placeholder={t("marketing.select_active_method") as string} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">{t("marketing.none_cod")}</SelectItem>
                              <SelectItem value="sslcommerz">{t("marketing.sslcommerz")}</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="paymentConfig.sslcommerz.isSandbox"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2 pt-4 space-y-0">
                          <FormControl>
                            <input
                              type="checkbox"
                              checked={field.value ?? true}
                              onChange={(e) => field.onChange(e.target.checked)}
                              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                          </FormControl>
                          <FormLabel className="font-bold text-sm cursor-pointer">{t("marketing.enable_sandbox")}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/20 p-4 rounded-2xl border">
                    <div className="md:col-span-2 font-black text-xs uppercase opacity-50 mb-2">{t("marketing.sslcommerz_credentials")}</div>
                    <FormField
                      control={form.control}
                      name="paymentConfig.sslcommerz.storeId"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold text-xs">{t("marketing.store_id")}</FormLabel>
                          <FormControl>
                            <Input placeholder={t("marketing.store_id") as string} {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="paymentConfig.sslcommerz.storePassword"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold text-xs">{t("marketing.store_password")}</FormLabel>
                          <FormControl>
                            <Input type="text" placeholder={t("marketing.store_password") as string} {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* bKash Merchant API */}
                  <div className="md:col-span-3 border-t pt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-1 space-y-4">
                      <div className="font-bold text-sm text-foreground">bKash Merchant Gateway</div>
                      <p className="text-xs text-muted-foreground">Official bKash Tokenized Checkout (PGW) API.</p>
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.active"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? false}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-4 w-4 rounded border-border"
                              />
                            </FormControl>
                            <FormLabel className="font-bold text-sm cursor-pointer">Enable bKash Gateway</FormLabel>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.isSandbox"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? true}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-4 w-4 rounded border-border"
                              />
                            </FormControl>
                            <FormLabel className="font-bold text-sm cursor-pointer">Sandbox Mode</FormLabel>
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/20 p-4 rounded-2xl border">
                      <div className="md:col-span-2 font-black text-xs uppercase opacity-50">bKash Merchant Credentials</div>
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.appKey"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">App Key</FormLabel>
                            <FormControl><Input placeholder="bKash App Key" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.appSecret"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">App Secret</FormLabel>
                            <FormControl><Input type="password" placeholder="bKash App Secret" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.username"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Username</FormLabel>
                            <FormControl><Input placeholder="Merchant Username" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.bkash.password"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Password</FormLabel>
                            <FormControl><Input type="password" placeholder="Merchant Password" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* Nagad Merchant API */}
                  <div className="md:col-span-3 border-t pt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-1 space-y-4">
                      <div className="font-bold text-sm text-foreground">Nagad Merchant Gateway</div>
                      <p className="text-xs text-muted-foreground">Official Nagad Online Payment Gateway (PGW) API.</p>
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.active"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? false}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-4 w-4 rounded border-border"
                              />
                            </FormControl>
                            <FormLabel className="font-bold text-sm cursor-pointer">Enable Nagad Gateway</FormLabel>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.isSandbox"
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? true}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-4 w-4 rounded border-border"
                              />
                            </FormControl>
                            <FormLabel className="font-bold text-sm cursor-pointer">Sandbox Mode</FormLabel>
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/20 p-4 rounded-2xl border">
                      <div className="md:col-span-2 font-black text-xs uppercase opacity-50">Nagad Merchant Credentials</div>
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.merchantId"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Merchant ID</FormLabel>
                            <FormControl><Input placeholder="e.g. 683002007104225" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.merchantNumber"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Merchant Account Number</FormLabel>
                            <FormControl><Input placeholder="01XXXXXXXXX" {...field} className="h-10 rounded-lg border px-3 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.publicKey"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Nagad PGW Public Key</FormLabel>
                            <FormControl>
                              <textarea
                                rows={3}
                                {...field}
                                placeholder="Paste Nagad PGW Public Key (PEM or Base64)"
                                className="w-full rounded-lg border bg-background p-2.5 text-xs font-mono"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="paymentConfig.nagad.privateKey"
                        render={({ field }) => (
                          <FormItem className="space-y-1.5">
                            <FormLabel className="font-bold text-xs">Merchant Private Key</FormLabel>
                            <FormControl>
                              <textarea
                                rows={3}
                                {...field}
                                placeholder="Paste Merchant Private Key (PEM or Base64)"
                                className="w-full rounded-lg border bg-background p-2.5 text-xs font-mono"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" /> {t("marketing.manual_payment_title")}
                  </CardTitle>
                  <CardDescription>{t("marketing.manual_payment_desc")}</CardDescription>
                </CardHeader>
                <CardContent className="px-0 py-4 md:p-6 space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {(['bkash', 'nagad', 'rocket'] as const).map((method) => (
                      <div key={method} className="space-y-4 p-4 rounded-2xl border bg-muted/10">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <Image src={`/assets/${method}logo.webp`} alt={method} width={24} height={24} className="h-6 w-6 object-contain" />
                            <span className="font-bold capitalize">{method}</span>
                          </div>
                          <FormField
                            control={form.control}
                            name={`manualPaymentConfig.${method}.active`}
                            render={({ field }) => (
                              <FormItem className="space-y-0">
                                <FormControl>
                                  <input
                                    type="checkbox"
                                    checked={field.value ?? false}
                                    onChange={(e) => field.onChange(e.target.checked)}
                                    className="h-4 w-4"
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={form.control}
                          name={`manualPaymentConfig.${method}.number`}
                          render={({ field }) => (
                            <FormItem className="space-y-2">
                              <FormLabel className="text-[10px] uppercase opacity-60">{t("marketing.number")}</FormLabel>
                              <FormControl>
                                <Input placeholder="017XXXXXXXX" {...field} className="h-10 rounded-lg border px-3 text-sm" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Bangla QR (Universal Pay) */}
                  <div className="p-6 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <Globe className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-foreground">Bangla QR (Universal Pay)</h4>
                          <p className="text-xs text-muted-foreground">Accept payment from any bank app via Bangla QR</p>
                        </div>
                      </div>
                      <FormField
                        control={form.control}
                        name="manualPaymentConfig.banglaQr.active"
                        render={({ field }) => (
                          <FormItem className="space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? false}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-5 w-5 rounded-md border-primary text-primary focus:ring-primary"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                      <FormField
                        control={form.control}
                        name="manualPaymentConfig.banglaQr.qrCode"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="text-xs font-semibold text-foreground">Upload Bangla QR</FormLabel>
                            <FormControl>
                              <div className="space-y-2">
                                <ImageUpload
                                  value={field.value || ''}
                                  onUpload={(url) => field.onChange(url)}
                                  folder="payment-qr"
                                  aspect="square"
                                />
                                {field.value && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => field.onChange('')}
                                    className="text-xs text-destructive hover:text-destructive h-7 px-2"
                                  >
                                    <X className="h-3.5 w-3.5 mr-1" />
                                    Remove QR Code
                                  </Button>
                                )}
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="p-4 rounded-xl bg-card border border-border/70 text-xs text-muted-foreground leading-relaxed">
                        <strong className="text-foreground">Tip:</strong> You can download your Bangla QR image from your bank or MFS merchant app and upload it here. Customers will see it during checkout when enabled.
                      </div>
                    </div>
                  </div>

                  {/* Bank Transfer Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t pt-8 mt-8">
                    <div className="md:col-span-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Landmark className="h-5 w-5 text-primary" />
                        <div>
                          <h4 className="font-bold text-sm text-foreground">{t("marketing.bank_transfer_details")}</h4>
                          <p className="text-xs text-muted-foreground">{t("marketing.bank_transfer_desc")}</p>
                        </div>
                      </div>
                      <FormField
                        control={form.control}
                        name="manualPaymentConfig.bank.active"
                        render={({ field }) => (
                          <FormItem className="space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={field.value ?? false}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-5 w-5 rounded-md border-primary text-primary focus:ring-primary"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="manualPaymentConfig.bank.bankName"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-xs font-semibold text-gray-700">{t("marketing.bank_name")}</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Islami Bank Bangladesh PLC" {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="manualPaymentConfig.bank.accountNumber"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-xs font-semibold text-gray-700">{t("marketing.account_number")}</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. 20501234567890123" {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="manualPaymentConfig.bank.routingNumber"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-xs font-semibold text-gray-700">{t("marketing.routing_number")}</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. 125271429" {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="manualPaymentConfig.bank.branchName"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="text-xs font-semibold text-gray-700">{t("marketing.branch_name")}</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Motijheel Branch" {...field} className="h-10 rounded-lg border px-3 text-xs" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Payment Instructions */}
                  <div className="border-t pt-8 mt-8 space-y-4">
                    <FormField
                      control={form.control}
                      name="manualPaymentConfig.instructions"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold text-sm">{t("marketing.payment_instructions")}</FormLabel>
                          <FormControl>
                            <textarea
                              {...field}
                              rows={4}
                              placeholder={t("marketing.describe_instructions") as string}
                              className="w-full rounded-lg border p-3 text-xs bg-transparent border-input"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                </CardContent>
              </Card>
            </TabsContent>

            {/* 3. Courier Tab */}
            <TabsContent value="courier" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Truck className="h-5 w-5 text-primary" /> {t("marketing.courier_title")}
                  </CardTitle>
                  <CardDescription>{t("marketing.courier_desc")}</CardDescription>
                </CardHeader>
                <CardContent className="px-0 py-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-1 space-y-4">
                    <div className="rounded-xl border bg-muted/30 p-3.5 text-xs text-muted-foreground leading-relaxed">
                      <span className="font-bold text-foreground block mb-1">Multi-Courier Auto-Active</span>
                      Configure API credentials for Steadfast, Pathao, or RedX. Any courier with API credentials saved is automatically active and can be chosen during order booking.
                    </div>
                    <FormField
                      control={form.control}
                      name="deliveryChargeInsideDhaka"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold">{t("marketing.inside_dhaka")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                              className="h-12 rounded-xl"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deliveryChargeOutsideDhaka"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold">{t("marketing.outside_dhaka")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                              className="h-12 rounded-xl"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="md:col-span-2 space-y-5">
                    {/* Multi-Warehouse & Steadfast Accounts */}
                    <div className="p-4 rounded-2xl border bg-muted/20 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground">Warehouses &amp; Steadfast Accounts</span>
                          <span className="text-[10px] bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full">
                            {(form.watch('courierConfig.steadfastAccounts') || []).length} Warehouse(s)
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {form.watch('courierConfig.pathao.apiToken') && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={loadingCourierStores === 'pathao'}
                              className="h-8 text-[11px] gap-1"
                              onClick={() => handleLoadCourierStores('pathao')}
                            >
                              {loadingCourierStores === 'pathao' && <Loader2 className="h-3 w-3 animate-spin" />}
                              Load Pathao Stores
                            </Button>
                          )}
                          {(form.watch('courierConfig.redx.apiKey') || (form.watch('courierConfig.steadfastAccounts') || []).some((a) => Boolean(a.redxApiKey))) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={loadingCourierStores === 'redx'}
                              className="h-8 text-[11px] gap-1"
                              onClick={() => handleLoadCourierStores('redx')}
                            >
                              {loadingCourierStores === 'redx' && <Loader2 className="h-3 w-3 animate-spin" />}
                              Load RedX Stores
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            onClick={() => {
                              const current = form.getValues('courierConfig.steadfastAccounts') || [];
                              const next = [
                                ...current,
                                {
                                  id: `sf-${Date.now()}`,
                                  name: current.length === 0 ? 'Main Warehouse' : `Warehouse ${current.length + 1}`,
                                  apiKey: '',
                                  secretKey: '',
                                  isDefault: current.length === 0,
                                  managerUserId: '',
                                  managerName: '',
                                  pathaoStoreId: '',
                                  redxPickupStoreId: '',
                                  redxApiKey: '',
                                },
                              ];
                              form.setValue('courierConfig.steadfastAccounts', next, { shouldDirty: true });
                            }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Warehouse / Merchant
                          </Button>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Configure multiple warehouses (e.g. Dhaka Warehouse, Branch Warehouse). Steadfast uses per-warehouse API keys, while Pathao &amp; RedX reuse the API below and route by each warehouse&apos;s Store ID (or optional per-warehouse RedX Token).
                      </p>

                      {(() => {
                        const accounts = form.watch('courierConfig.steadfastAccounts') || [];
                        if (accounts.length === 0) {
                          return (
                            <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                              No warehouses added yet. Click <strong>Add Warehouse / Merchant</strong> above to configure your first account.
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-3">
                            {accounts.map((acc, idx) => (
                              <div
                                key={acc.id || idx}
                                className={`p-3.5 rounded-xl border bg-background space-y-3 ${
                                  acc.isDefault ? 'border-primary/40 ring-1 ring-primary/15' : 'border-border'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-foreground">
                                      #{idx + 1} {acc.name || `Warehouse ${idx + 1}`}
                                    </span>
                                    {acc.isDefault && (
                                      <Badge variant="secondary" className="text-[10px] h-5 px-2 bg-primary/10 text-primary border-primary/20">
                                        Default
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {!acc.isDefault && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 text-[11px] px-2 text-muted-foreground hover:text-primary gap-1"
                                        onClick={() => {
                                          const updated = accounts.map((a, i) => ({
                                            ...a,
                                            isDefault: i === idx,
                                          }));
                                          form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        }}
                                      >
                                        <Star className="h-3 w-3" />
                                        Set Default
                                      </Button>
                                    )}
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                      title="Remove account"
                                      onClick={() => {
                                        const filtered = accounts.filter((_, i) => i !== idx);
                                        if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
                                          filtered[0] = { ...filtered[0], isDefault: true };
                                        }
                                        form.setValue('courierConfig.steadfastAccounts', filtered, { shouldDirty: true });
                                        if (filtered.length === 0) {
                                          form.setValue('courierConfig.steadfast.apiKey', '');
                                          form.setValue('courierConfig.steadfast.secretKey', '');
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">Warehouse / Merchant Name</Label>
                                    <Input
                                      type="text"
                                      placeholder="e.g. Dhaka Main Warehouse"
                                      value={acc.name || ''}
                                      onChange={(e) => {
                                        const updated = accounts.map((a, i) =>
                                          i === idx ? { ...a, name: e.target.value } : a
                                        );
                                        form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                      }}
                                      className="h-10 rounded-lg text-xs"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">Store Manager</Label>
                                    <select
                                      value={acc.managerUserId || ''}
                                      onChange={(e) => {
                                        const selectedId = e.target.value;
                                        const mgr = warehouseManagers.find((m) => m._id === selectedId);
                                        const updated = accounts.map((a, i) =>
                                          i === idx
                                            ? {
                                                ...a,
                                                managerUserId: selectedId,
                                                managerName: mgr ? mgr.name : '',
                                              }
                                            : a
                                        );
                                        form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                      }}
                                      className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                                    >
                                      <option value="">-- No Manager Assigned --</option>
                                      {warehouseManagers.map((m) => (
                                        <option key={m._id} value={m._id}>
                                          {m.name}{m.role ? ` [${m.role}]` : ''} ({m.phone || m.email})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">{t("marketing.steadfast_api_key")}</Label>
                                    <Input
                                      type="text"
                                      placeholder="Steadfast API Key"
                                      value={acc.apiKey || ''}
                                      onChange={(e) => {
                                        const updated = accounts.map((a, i) =>
                                          i === idx ? { ...a, apiKey: e.target.value } : a
                                        );
                                        form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        if (acc.isDefault) {
                                          form.setValue('courierConfig.steadfast.apiKey', e.target.value);
                                        }
                                      }}
                                      className="h-10 rounded-lg text-xs font-mono"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">{t("marketing.steadfast_secret_key")}</Label>
                                    <Input
                                      type="text"
                                      placeholder="Steadfast Secret Key"
                                      value={acc.secretKey || ''}
                                      onChange={(e) => {
                                        const updated = accounts.map((a, i) =>
                                          i === idx ? { ...a, secretKey: e.target.value } : a
                                        );
                                        form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        if (acc.isDefault) {
                                          form.setValue('courierConfig.steadfast.secretKey', e.target.value);
                                        }
                                      }}
                                      className="h-10 rounded-lg text-xs font-mono"
                                    />
                                  </div>
                                </div>

                                {/* Optional Pathao & RedX Store / API Mapping */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-border/60">
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">Pathao Store ID (Optional)</Label>
                                    {pathaoStores.length > 0 ? (
                                      <select
                                        value={acc.pathaoStoreId || ''}
                                        onChange={(e) => {
                                          const updated = accounts.map((a, i) =>
                                            i === idx ? { ...a, pathaoStoreId: e.target.value } : a
                                          );
                                          form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        }}
                                        className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                                      >
                                        <option value="">-- Use Default Pathao Store --</option>
                                        {pathaoStores.map((s) => (
                                          <option key={s.store_id} value={s.store_id}>
                                            {s.store_name} (ID: {s.store_id})
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <Input
                                        type="text"
                                        placeholder="e.g. 12345"
                                        value={acc.pathaoStoreId || ''}
                                        onChange={(e) => {
                                          const updated = accounts.map((a, i) =>
                                            i === idx ? { ...a, pathaoStoreId: e.target.value } : a
                                          );
                                          form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        }}
                                        className="h-10 rounded-lg text-xs font-mono"
                                      />
                                    )}
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">RedX Pickup Store ID (Optional)</Label>
                                    {redxStores.length > 0 ? (
                                      <select
                                        value={acc.redxPickupStoreId || ''}
                                        onChange={(e) => {
                                          const updated = accounts.map((a, i) =>
                                            i === idx ? { ...a, redxPickupStoreId: e.target.value } : a
                                          );
                                          form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        }}
                                        className="w-full h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                                      >
                                        <option value="">-- Use Default RedX Store --</option>
                                        {redxStores.map((s) => (
                                          <option key={s.id} value={s.id}>
                                            {s.name} (ID: {s.id})
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <Input
                                        type="text"
                                        placeholder="e.g. 67890"
                                        value={acc.redxPickupStoreId || ''}
                                        onChange={(e) => {
                                          const updated = accounts.map((a, i) =>
                                            i === idx ? { ...a, redxPickupStoreId: e.target.value } : a
                                          );
                                          form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                        }}
                                        className="h-10 rounded-lg text-xs font-mono"
                                      />
                                    )}
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="font-bold text-xs">RedX API Token (Optional)</Label>
                                    <Input
                                      type="password"
                                      placeholder="Leave blank to use default RedX key"
                                      value={acc.redxApiKey || ''}
                                      onChange={(e) => {
                                        const updated = accounts.map((a, i) =>
                                          i === idx ? { ...a, redxApiKey: e.target.value } : a
                                        );
                                        form.setValue('courierConfig.steadfastAccounts', updated, { shouldDirty: true });
                                      }}
                                      className="h-10 rounded-lg text-xs font-mono"
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Pathao API V2.0 Credentials */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/20 p-4 rounded-2xl border">
                      <div className="md:col-span-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-xs uppercase opacity-70">Pathao Courier Credentials</span>
                          <span className="text-[10px] bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full">
                            API V2.0
                          </span>
                        </div>
                        <FormField
                          control={form.control}
                          name="courierConfig.pathao.isSandbox"
                          render={({ field }) => (
                            <FormItem className="flex items-center gap-2 space-y-0">
                              <FormLabel className="text-xs font-semibold text-muted-foreground">Sandbox Mode</FormLabel>
                              <FormControl>
                                <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name="courierConfig.pathao.apiToken"
                        render={({ field }) => (
                          <FormItem className="space-y-2 md:col-span-2">
                            <FormLabel className="font-bold text-xs">Pathao API V2.0 Token (api_token)</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="pthm1... (Pathao Merchant Portal -> Developer's API -> API V2.0)"
                                {...field}
                                className="h-10 rounded-lg border px-3 text-xs font-mono"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="courierConfig.pathao.storeId"
                        render={({ field }) => (
                          <FormItem className="space-y-2 md:col-span-2">
                            <FormLabel className="font-bold text-xs">{t("marketing.pathao_store_id")} (Default Fallback)</FormLabel>
                            <FormControl>
                              <Input placeholder="Optional default Pathao Store ID (e.g. 12345)" {...field} className="h-10 rounded-lg border px-3 text-xs font-mono" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* RedX & BD Courier Credentials */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/20 p-4 rounded-2xl border">
                      <div className="md:col-span-2 flex items-center justify-between">
                        <span className="font-black text-xs uppercase opacity-60">RedX Courier &amp; Fraud Check</span>
                        <FormField
                          control={form.control}
                          name="courierConfig.redx.isSandbox"
                          render={({ field }) => (
                            <FormItem className="flex items-center gap-2 space-y-0">
                              <FormLabel className="text-xs font-semibold text-muted-foreground">RedX Sandbox</FormLabel>
                              <FormControl>
                                <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name="courierConfig.redx.apiKey"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">{t("marketing.redx_api_key")}</FormLabel>
                            <FormControl>
                              <Input type="text" placeholder="Enter RedX API Access Token" {...field} className="h-10 rounded-lg border px-3 text-xs" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="courierConfig.bdCourier.apiKey"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">{t("marketing.bd_courier_api_key")}</FormLabel>
                            <FormControl>
                              <Input type="text" placeholder={t("marketing.bd_courier_api_key") as string} {...field} className="h-10 rounded-lg border px-3 text-xs" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 4. Marketing Tab */}
            <TabsContent value="marketing" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" /> {t("marketing.marketing_meta_title")}
                  </CardTitle>
                  <CardDescription>{t("marketing.marketing_meta_desc")}</CardDescription>
                </CardHeader>
                <CardContent className="px-0 py-4 md:p-6 space-y-6">
                  <FormField
                    control={form.control}
                    name="googleTagManagerId"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="font-bold text-xs">{t("marketing.gtm_id")}</FormLabel>
                        <FormControl>
                          <Input placeholder="GTM-XXXXXXX" {...field} className="h-12 rounded-xl" />
                        </FormControl>
                        <FormDescription>
                          {t("marketing.gtm_desc")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="metaPixelId"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="font-bold text-xs">{t("marketing.meta_pixel_id")}</FormLabel>
                        <FormControl>
                          <Input placeholder={t("marketing.meta_pixel_id") as string} {...field} className="h-12 rounded-xl" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="facebookAccessToken"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="font-bold text-xs">{t("marketing.fb_access_token")}</FormLabel>
                        <FormControl>
                          <Input type="text" placeholder={t("marketing.fb_access_token") as string} {...field} className="h-12 rounded-xl" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="facebookDomainVerification"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold text-xs">{t("marketing.fb_domain_verification")}</FormLabel>
                          <FormControl>
                            <Input placeholder={t("marketing.fb_domain_verification") as string} {...field} className="h-12 rounded-xl" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="facebookTestEventCode"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <FormLabel className="font-bold text-xs">{t("marketing.fb_test_event_code")}</FormLabel>
                          <FormControl>
                            <Input placeholder={t("marketing.fb_test_event_code") as string} {...field} className="h-12 rounded-xl" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="border-t pt-6 mt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h4 className="font-black text-xs uppercase opacity-50">{t("marketing.tiktok_pixel_events_api")}</h4>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleTestTiktokEvent}
                        disabled={testingTiktok}
                        className="h-8 text-xs gap-1.5"
                      >
                        {testingTiktok ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Test Server Event
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="tiktokPixelId"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">{t("marketing.tiktok_pixel_id")}</FormLabel>
                            <FormControl>
                              <Input placeholder={t("marketing.tiktok_pixel_id") as string} {...field} className="h-12 rounded-xl" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="tiktokAccessToken"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">{t("marketing.tiktok_access_token")}</FormLabel>
                            <FormControl>
                              <Input type="text" placeholder={t("marketing.tiktok_access_token") as string} {...field} className="h-12 rounded-xl" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      <FormField
                        control={form.control}
                        name="tiktokDomainVerification"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">TikTok Domain Verification</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter TikTok Domain Verification Key" {...field} className="h-12 rounded-xl" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="tiktokTestEventCode"
                        render={({ field }) => (
                          <FormItem className="space-y-2">
                            <FormLabel className="font-bold text-xs">TikTok Test Event Code</FormLabel>
                            <FormControl>
                              <Input placeholder="e.g. TEST81538" {...field} className="h-12 rounded-xl" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </form>
      </Form>
    </div>
  );
}
