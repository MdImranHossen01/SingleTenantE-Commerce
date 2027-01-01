/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import * as SocialIcons from '@/components/ui/social-icons';
import {
  Phone,
  Headphones,
  Mail,
  MapPin,
  ChevronRight,
  ChevronDown,
  Circle,
  Download,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { useSettings } from '@/components/SettingsProvider';
import { toast } from 'sonner';

const socialIconMap: Record<string, any> = {
  facebook: SocialIcons.Facebook || Circle,
  linkedin: SocialIcons.Linkedin || Circle,
  youtube: SocialIcons.Youtube || Circle,
  tiktok: SocialIcons.Tiktok || Circle,
  instagram: SocialIcons.Instagram || Circle,
  whatsapp: SocialIcons.Whatsapp || Circle,
};

const customerCareLinks = [
  { label: 'Home', href: '/' },
  { label: 'Shop All', href: '/shop' },
  { label: 'Track Order', href: '/track-order' },
  { label: 'About Us', href: '/about' },
  { label: 'Return Policy', href: '/return-policy' },
  { label: 'Terms & Condition', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'Blogs', href: '/blog' },
];

export default function FooterAsmi() {
  const settings = useSettings();
  const currentYear = new Date().getFullYear();
  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';
  const categories = (settings?.categories || [])
    .filter((c: any) => !c.parentCategory && c.isActive !== false)
    .slice(0, 8);
  const socialLinks = settings?.socialLinks || {};

  const [openSection, setOpenSection] = useState<'cat' | 'care' | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    if ((window as any).__deferredInstallPrompt) {
      setDeferredPrompt((window as any).__deferredInstallPrompt);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      (window as any).__deferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      toast.info('Open browser menu and tap "Add to Home screen" to install the app.');
    }
  };

  const phone = settings?.contact?.phone || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '';
  const whatsapp = settings?.socialLinks?.whatsapp || '';
  const email = settings?.contact?.email || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '';
  const address = settings?.contact?.address || '';

  const contactCards = [
    phone && { icon: Phone, label: 'Phone', value: phone, href: `tel:${phone}` },
    whatsapp && {
      icon: Headphones,
      label: 'WhatsApp Hotline',
      value: whatsapp.replace(/^https?:\/\/(wa\.me\/|api\.whatsapp\.com\/send\?phone=)/, ''),
      href: whatsapp.startsWith('http') ? whatsapp : `https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`,
    },
    email && { icon: Mail, label: 'Email', value: email, href: `mailto:${email}` },
    address && { icon: MapPin, label: 'Address', value: address, href: undefined },
  ].filter(Boolean) as { icon: any; label: string; value: string; href?: string }[];

  const activeSocials = Object.entries(socialLinks).filter(
    ([key, val]) => Boolean(val) && socialIconMap[key]
  );

  return (
    <footer
      className="relative mt-12 text-secondary-foreground overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 12% 20%, color-mix(in srgb, var(--asmi-cyan) 12%, transparent), transparent 45%), radial-gradient(circle at 88% 80%, color-mix(in srgb, var(--asmi-cyan) 10%, transparent), transparent 45%), linear-gradient(180deg, var(--asmi-deep) 0%, var(--asmi-deep-dark) 100%)',
      }}
    >
      {/* 4px Top Cyan Gradient Bar */}
      <div
        className="w-full h-[4px]"
        style={{
          background:
            'linear-gradient(90deg, var(--asmi-cyan), rgba(255,255,255,0.45), var(--asmi-cyan))',
        }}
      />

      {/* Main 4-Column Grid */}
      <div className="px-4 sm:px-6 lg:px-12 py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Brand, Glassmorphic Contact Cards & Socials */}
          <div className="lg:col-span-4 space-y-4">
            <div className="inline-block bg-card/95 px-3 py-1.5 rounded-lg shadow-sm">
              <Logo />
            </div>

            {contactCards.length > 0 && (
              <div className="space-y-2.5">
                {contactCards.map((item, idx) => {
                  const Icon = item.icon;
                  const inner = (
                    <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/[0.12] hover:bg-white/[0.12] transition-colors">
                      <span className="h-8 w-8 rounded-full bg-white text-secondary flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-white/60 leading-none mb-0.5">
                          {item.label}
                        </p>
                        <p className="text-[13.5px] font-medium text-white/95 truncate">
                          {item.value}
                        </p>
                      </div>
                    </div>
                  );
                  return item.href ? (
                    <a
                      key={idx}
                      href={item.href}
                      target={item.href.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {inner}
                    </a>
                  ) : (
                    <div key={idx}>{inner}</div>
                  );
                })}
              </div>
            )}

            {/* Social Rounded Square Buttons */}
            {activeSocials.length > 0 && (
              <div className="flex items-center gap-2.5 pt-1">
                {activeSocials.map(([key, url]) => {
                  const Icon = socialIconMap[key];
                  const href =
                    key === 'whatsapp' && !String(url).startsWith('http')
                      ? `https://wa.me/${String(url).replace(/[^0-9]/g, '')}`
                      : String(url);
                  return (
                    <a
                      key={key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={key}
                      className="h-9 w-9 rounded-lg bg-white/10 border border-white/15 hover:bg-primary hover:border-primary text-white flex items-center justify-center transition-colors"
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: PRODUCT CATEGORY (Accordion on Mobile) */}
          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'cat' ? null : 'cat')}
              className="w-full flex items-center justify-between lg:cursor-default text-left"
            >
              <div>
                <h3 className="text-[14px] font-bold uppercase tracking-wider text-white">
                  Product Category
                </h3>
                <span
                  className="block w-10 h-[2.5px] rounded-full mt-1.5"
                  style={{ backgroundColor: 'var(--asmi-cyan)' }}
                />
              </div>
              <ChevronDown
                className={`h-4 w-4 text-white/80 lg:hidden transition-transform ${
                  openSection === 'cat' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <ul
              className={`mt-4 space-y-2 text-[14px] text-white/80 ${
                openSection === 'cat' ? 'block' : 'hidden lg:block'
              }`}
            >
              {categories.length > 0 ? (
                categories.map((cat: any) => (
                  <li key={cat._id}>
                    <Link
                      href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                      className="flex items-center gap-1.5 hover:text-white hover:translate-x-1 transition-all"
                    >
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--asmi-cyan)' }}
                      />
                      <span>{cat.name}</span>
                    </Link>
                  </li>
                ))
              ) : (
                <li>
                  <Link href="/shop" className="flex items-center gap-1.5 hover:text-white">
                    <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--asmi-cyan)' }} />
                    <span>All Products</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Column 3: CUSTOMER CARE (Accordion on Mobile) */}
          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'care' ? null : 'care')}
              className="w-full flex items-center justify-between lg:cursor-default text-left"
            >
              <div>
                <h3 className="text-[14px] font-bold uppercase tracking-wider text-white">
                  Customer Care
                </h3>
                <span
                  className="block w-10 h-[2.5px] rounded-full mt-1.5"
                  style={{ backgroundColor: 'var(--asmi-cyan)' }}
                />
              </div>
              <ChevronDown
                className={`h-4 w-4 text-white/80 lg:hidden transition-transform ${
                  openSection === 'care' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <ul
              className={`mt-4 space-y-2 text-[14px] text-white/80 ${
                openSection === 'care' ? 'block' : 'hidden lg:block'
              }`}
            >
              {customerCareLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-1.5 hover:text-white hover:translate-x-1 transition-all"
                  >
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: 'var(--asmi-cyan)' }}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: DOWNLOAD OUR APP & QUICK ACCESS */}
          <div className="lg:col-span-2 space-y-4">
            <div>
              <h3 className="text-[14px] font-bold uppercase tracking-wider text-white">
                Quick Access
              </h3>
              <span
                className="block w-10 h-[2.5px] rounded-full mt-1.5"
                style={{ backgroundColor: 'var(--asmi-cyan)' }}
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleInstallApp}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 hover:bg-primary hover:border-primary text-white px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Install App</span>
              </button>
              <Link
                href="/track-order"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 hover:bg-white/15 text-white px-4 py-2 text-[13px] font-semibold transition-colors"
              >
                <Truck className="h-4 w-4" />
                <span>Track Order</span>
              </Link>
              <Link
                href="/shop"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 hover:bg-white/15 text-white px-4 py-2 text-[13px] font-semibold transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Browse Shop</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Strip */}
      <div
        className="w-full px-4 sm:px-6 lg:px-12 py-4 text-[13px] text-white/90"
        style={{ backgroundColor: 'var(--asmi-bottom)' }}
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>
            COPYRIGHT &copy; {currentYear}. All Rights Reserved By{' '}
            <strong className="text-white">{brandName}</strong>.
          </p>
          <p className="text-white/80">
            Powered by{' '}
            <a
              href="https://www.jiapixel.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white hover:underline"
            >
              JiaPixel
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
