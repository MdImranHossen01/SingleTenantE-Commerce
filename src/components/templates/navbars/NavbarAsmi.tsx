/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import {
  Menu,
  Search,
  ShoppingBag,
  Bell,
  Phone,
  ChevronRight,
  ChevronDown,
  X,
  Flame,
  Sparkles,
  Tag,
  TrendingUp,
  Layers,
  LayoutDashboard,
  Truck,
  Settings,
  LogOut,
  User,
  Home,
  MessageCircle,
  Mic,
  MicOff,
} from 'lucide-react';
import { useSession, signOut } from 'next-auth/react';
import Swal from 'sweetalert2';
import { toast } from 'sonner';
import { useAppSelector } from '@/store/hooks';
import { useSettings } from '@/components/SettingsProvider';
import { Logo } from '@/components/ui/logo';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { ModeToggle } from '@/components/mode-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function NavbarAsmi() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const settings = useSettings();
  const { totalQuantity: cartCount, totalAmount: cartTotal } = useAppSelector(
    (state) => state.cart
  );

  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({});

  // Live search & Voice search state
  const [searchTerm, setSearchTerm] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<any>(null);

  const allCategories = (settings?.categories || []).filter(
    (c: any) => c.isActive !== false
  );
  const mainCategories = allCategories.filter((c: any) => !c.parentCategory);
  const getSubCategories = (parentId: string) =>
    allCategories.filter((c: any) => {
      const pid =
        typeof c.parentCategory === 'object'
          ? c.parentCategory?._id
          : c.parentCategory;
      return String(pid || '') === String(parentId);
    });

  const phone = settings?.contact?.phone || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '';
  const rawWhatsapp = (settings?.socialLinks?.whatsapp || '').trim();
  const whatsappHref = rawWhatsapp
    ? rawWhatsapp.startsWith('http')
      ? rawWhatsapp
      : `https://wa.me/${rawWhatsapp.replace(/[^0-9]/g, '')}`
    : phone
    ? `tel:${phone}`
    : '/contact';

  // Sync desktop sidebar collapse state to root attribute so main content adjusts seamlessly
  useEffect(() => {
    document.documentElement.dataset.asmiSidebar = sidebarOpenDesktop
      ? 'open'
      : 'closed';
    return () => {
      delete document.documentElement.dataset.asmiSidebar;
    };
  }, [sidebarOpenDesktop]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
    setShowDropdown(false);
  }, [pathname]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = searchRef.current && searchRef.current.contains(target);
      const inMobile = mobileSearchRef.current && mobileSearchRef.current.contains(target);
      if (!inDesktop && !inMobile) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Voice Search cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        recognitionRef.current = null;
      }
    };
  }, []);

  const handleVoiceSearch = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      Swal.fire({
        title: 'Voice Search Unsupported',
        text: 'Voice search is not supported in your browser. Please use Google Chrome for the best experience.',
        icon: 'info',
        confirmButtonColor: 'var(--primary)',
      });
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event: any) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        toast.error('Microphone access denied. Please enable it in browser settings.');
      } else if (event.error === 'no-speech') {
        toast.info('No speech detected. Please try again.');
      } else if (event.error === 'network') {
        toast.error('Network error. Please check your connection.');
      }
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setSearchTerm(transcript.trim());
        router.push(`/shop?search=${encodeURIComponent(transcript.trim())}`);
        setShowDropdown(false);
      }
    };

    recognition.start();
  };

  // Debounced live search (min 2 chars + AbortController to prevent wasted API calls)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      setShowDropdown(false);
      return;
    }
    const controller = new AbortController();
    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setLiveResults(data.products || []);
          setShowDropdown(true);
        }
      } catch {
        // ignore abort/network errors
      } finally {
        setIsSearching(false);
      }
    }, 320);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      controller.abort();
    };
  }, [searchTerm]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      router.push(`/shop?search=${encodeURIComponent(searchTerm.trim())}`);
      setShowDropdown(false);
    }
  };

  const toggleCatExpand = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const quickLinks = [
    { label: 'New Arrivals', href: '/shop?filter=new', icon: Sparkles },
    { label: 'Flash Deals', href: '/shop?filter=sale', icon: Flame },
    { label: 'Featured Items', href: '/shop?filter=featured', icon: Tag },
    { label: 'Popular', href: '/shop?filter=trending', icon: TrendingUp },
    { label: 'All Products', href: '/shop', icon: Layers },
  ];

  const userRole = (session?.user as any)?.role;
  const isAdminUser = ['admin', 'super_admin', 'manager'].includes(userRole);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Quick Links Card */}
      <div className="mx-2.5 mb-4 rounded-xl border border-border/80 bg-muted/50 p-1.5 space-y-0.5">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-primary hover:bg-accent transition-colors"
            >
              <span className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Category Tree */}
      <div className="px-2.5 pb-16">
        <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          CATEGORIES
        </div>
        <div className="space-y-0.5">
          {mainCategories.map((cat: any) => {
            const subs = getSubCategories(cat._id);
            const hasSubs = subs.length > 0;
            const isExpanded = Boolean(expandedCatIds[cat._id]);
            return (
              <div key={cat._id}>
                <div className="flex items-center justify-between rounded-lg hover:bg-accent transition-colors">
                  <Link
                    href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                    onClick={() => setMobileDrawerOpen(false)}
                    className="flex-1 flex items-center gap-2.5 px-2 py-2 text-[13px] font-medium text-sidebar-foreground hover:text-primary min-w-0"
                  >
                    {cat.image ? (
                      <div className="relative h-5 w-5 rounded overflow-hidden shrink-0 bg-muted">
                        <Image
                          src={cat.image}
                          alt={cat.name}
                          fill
                          sizes="20px"
                          className="object-contain"
                        />
                      </div>
                    ) : (
                      <span className="h-5 w-5 rounded bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 uppercase">
                        {cat.name.slice(0, 1)}
                      </span>
                    )}
                    <span className="truncate">{cat.name}</span>
                  </Link>
                  {hasSubs ? (
                    <button
                      type="button"
                      onClick={() => toggleCatExpand(cat._id)}
                      aria-label={`Toggle ${cat.name}`}
                      className="p-2 text-muted-foreground hover:text-primary cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : (
                    <Link
                      href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                      onClick={() => setMobileDrawerOpen(false)}
                      className="p-2 text-muted-foreground/60"
                      aria-label={cat.name}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {hasSubs && isExpanded && (
                  <div className="ml-6 pl-2 border-l border-border space-y-0.5 py-1">
                    {subs.map((sub: any) => (
                      <Link
                        key={sub._id}
                        href={`/shop?category=${encodeURIComponent(sub.slug)}`}
                        onClick={() => setMobileDrawerOpen(false)}
                        className="block px-2.5 py-1.5 rounded-lg text-[12.5px] text-muted-foreground hover:text-primary hover:bg-accent transition-colors truncate"
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* ── Fixed Top Navbar ── */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-card border-b border-border shadow-2xs">
        {/* Desktop Row (h: 77px) */}
        <div className="hidden lg:flex items-center justify-between h-[77px] px-4 gap-4">
          {/* Left: Hamburger + Logo + Hotline */}
          <div className="flex items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpenDesktop((prev) => !prev)}
              aria-label="Toggle category sidebar"
              className="p-2 rounded-lg text-secondary hover:bg-accent transition-colors cursor-pointer"
            >
              <Menu className="h-6 w-6" />
            </button>

            <Logo />

            {phone && (
              <a
                href={whatsappHref}
                target={whatsappHref.startsWith('http') ? '_blank' : undefined}
                rel="noopener noreferrer"
                className="hidden xl:flex items-center gap-2 pl-2 border-l border-border text-secondary hover:text-primary transition-colors"
              >
                <span className="h-8 w-8 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Phone className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Hotline
                  </p>
                  <p className="text-[13px] font-bold">{phone}</p>
                </div>
              </a>
            )}
          </div>

          {/* Center: Pill Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-[500px]">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isListening ? 'Listening... Speak now' : 'Search for Products...'}
                className="w-full h-[40px] rounded-full border border-primary pl-5 pr-[112px] text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                style={{ backgroundColor: 'var(--asmi-soft)' }}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setShowDropdown(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-[92px] p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label="Voice search"
                title={isListening ? 'Stop listening' : 'Voice search'}
                className={`absolute right-[62px] p-1.5 rounded-full transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-destructive text-destructive-foreground animate-pulse'
                    : 'text-primary hover:bg-primary/10'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-0 top-0 h-[40px] w-[58px] rounded-r-full bg-secondary hover:bg-primary text-secondary-foreground flex items-center justify-center transition-colors cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {/* Live Search Dropdown */}
            {showDropdown && (
              <div className="absolute left-0 right-0 top-[46px] bg-card border border-border rounded-xl shadow-xl overflow-hidden z-50 max-h-[380px] overflow-y-auto">
                {isSearching ? (
                  <div className="py-5 text-center text-xs text-muted-foreground">
                    Searching products...
                  </div>
                ) : liveResults.length > 0 ? (
                  <ul className="divide-y divide-border/60">
                    {liveResults.map((p) => {
                      const price = p.salePrice && p.salePrice < p.price ? p.salePrice : p.price;
                      return (
                        <li key={p._id}>
                          <Link
                            href={`/product/${p.slug}`}
                            onClick={() => setShowDropdown(false)}
                            className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-accent/60 transition-colors"
                          >
                            <div className="relative h-10 w-10 rounded-lg bg-muted border border-border overflow-hidden shrink-0">
                              <Image
                                src={p.images?.[0] || '/placeholder.png'}
                                alt={p.name}
                                fill
                                sizes="40px"
                                className="object-contain p-1"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-medium text-foreground truncate">
                                {p.name}
                              </p>
                              <p className="text-[12px] font-bold text-primary">
                                {Math.round(price || 0).toLocaleString()}৳
                              </p>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="py-5 text-center text-xs text-muted-foreground">
                    No products found for &ldquo;{searchTerm}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: ModeToggle + Login/Account + Notification Bell */}
          <div className="flex items-center gap-3 shrink-0">
            <ModeToggle />

            {session ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-[34px] px-3 rounded-[4px] bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <User className="h-4 w-4" />
                    <span className="max-w-[90px] truncate">
                      {session.user?.name?.split(' ')[0] || 'Account'}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 rounded-xl">
                  <DropdownMenuLabel className="truncate">
                    {session.user?.name}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isAdminUser ? (
                    <>
                      <DropdownMenuItem onClick={() => router.push('/admin/dashboard')}>
                        <LayoutDashboard className="mr-2 h-4 w-4" /> Admin Dashboard
                      </DropdownMenuItem>
                      {userRole === 'super_admin' && (
                        <DropdownMenuItem onClick={() => router.push('/admin/system-design')}>
                          <Settings className="mr-2 h-4 w-4" /> System Design
                        </DropdownMenuItem>
                      )}
                    </>
                  ) : (
                    <>
                      <DropdownMenuItem onClick={() => router.push('/dashboard')}>
                        <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => router.push('/track-order')}>
                        <Truck className="mr-2 h-4 w-4" /> Track Order
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => signOut({ callbackUrl: window.location.origin })}
                    className="text-destructive focus:text-destructive"
                  >
                    <LogOut className="mr-2 h-4 w-4" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/login"
                className="h-[34px] px-3.5 rounded-[4px] bg-primary hover:bg-primary/90 text-primary-foreground text-[14px] font-bold inline-flex items-center justify-center transition-colors"
              >
                Login
              </Link>
            )}

            <Link
              href="/track-order"
              aria-label="Order notifications"
              className="relative p-1.5 text-secondary hover:text-primary transition-colors"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile 2-Row Header (h: ~102px) */}
        <div className="lg:hidden px-3 pt-2 pb-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Logo />
            <div className="flex items-center gap-2">
              {phone && (
                <a
                  href={whatsappHref}
                  target={whatsappHref.startsWith('http') ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  aria-label="Hotline"
                  className="h-8 w-8 rounded-full bg-primary/15 text-primary flex items-center justify-center"
                >
                  <Phone className="h-4 w-4" />
                </a>
              )}
              <Link
                href="/shop?filter=sale"
                className="text-[11px] font-bold text-secondary bg-accent px-2.5 py-1 rounded-full"
              >
                Deals
              </Link>
              <ModeToggle />
            </div>
          </div>

          <div ref={mobileSearchRef} className="relative">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isListening ? 'Listening... Speak now' : 'Search for Products...'}
                className="w-full h-[38px] rounded-full border border-primary pl-4 pr-[92px] text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
                style={{ backgroundColor: 'var(--asmi-soft)' }}
              />
              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label="Voice search"
                className={`absolute right-[54px] p-1.5 rounded-full transition-colors ${
                  isListening
                    ? 'bg-destructive text-destructive-foreground animate-pulse'
                    : 'text-primary'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-0 top-0 h-[38px] w-[50px] rounded-r-full bg-secondary text-secondary-foreground flex items-center justify-center"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {/* Mobile Live Search Dropdown */}
            {showDropdown && (
              <div className="absolute left-0 right-0 top-[42px] bg-card border border-border rounded-xl shadow-xl overflow-hidden z-50 max-h-[320px] overflow-y-auto">
                {isSearching ? (
                  <div className="py-4 text-center text-xs text-muted-foreground">
                    Searching products...
                  </div>
                ) : liveResults.length > 0 ? (
                  <ul className="divide-y divide-border/60">
                    {liveResults.map((p) => {
                      const price = p.salePrice && p.salePrice < p.price ? p.salePrice : p.price;
                      return (
                        <li key={p._id}>
                          <Link
                            href={`/product/${p.slug}`}
                            onClick={() => setShowDropdown(false)}
                            className="flex items-center gap-3 px-3 py-2 hover:bg-accent/60 transition-colors"
                          >
                            <div className="relative h-9 w-9 rounded-lg bg-muted border border-border overflow-hidden shrink-0">
                              <Image
                                src={p.images?.[0] || '/placeholder.png'}
                                alt={p.name}
                                fill
                                sizes="36px"
                                className="object-contain p-1"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12.5px] font-medium text-foreground truncate">
                                {p.name}
                              </p>
                              <p className="text-[11.5px] font-bold text-primary">
                                {Math.round(price || 0).toLocaleString()}৳
                              </p>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="py-4 text-center text-xs text-muted-foreground">
                    No products found for &ldquo;{searchTerm}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Fixed Left Sidebar (Desktop >= 1024px) ── */}
      <aside
        className={`hidden lg:block fixed top-[77px] left-0 w-[230px] h-[calc(100vh-77px)] bg-sidebar border-r border-sidebar-border shadow-md z-40 overflow-y-auto pt-4 transition-transform duration-200 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border ${
          sidebarOpenDesktop ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* ── Mobile Slide-Over Category Drawer ── */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[120] flex">
          <div
            className="fixed inset-0 bg-foreground/50 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-[270px] max-w-[82vw] h-full bg-sidebar shadow-2xl z-10 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary text-secondary-foreground">
              <span className="text-sm font-bold tracking-wide uppercase">
                Categories &amp; Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close menu"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="pt-3 flex-1 overflow-y-auto">
              {renderSidebarContent()}
            </div>
          </div>
        </div>
      )}

      {/* ── Right-Edge Sticky Cart Box (Desktop Only) ── */}
      <div className="hidden lg:block fixed right-0 top-1/2 -translate-y-1/2 z-40">
        <CartDrawer>
          <button
            type="button"
            aria-label="Open shopping bag"
            className="w-[72px] rounded-l-[8px] bg-card border-2 border-r-0 border-destructive shadow-lg overflow-hidden flex flex-col items-center cursor-pointer hover:scale-105 transition-transform"
          >
            <div className="py-2 px-1 flex flex-col items-center gap-0.5 text-foreground">
              <ShoppingBag className="h-5 w-5 text-primary" />
              <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
                {cartCount} {cartCount === 1 ? 'ITEM' : 'ITEMS'}
              </span>
            </div>
            <div className="w-full py-1.5 px-1 bg-primary text-primary-foreground text-[11px] font-bold text-center truncate">
              ৳ {Math.round(cartTotal || 0).toLocaleString()}
            </div>
          </button>
        </CartDrawer>
      </div>

      {/* ── Asmi Mobile Fixed Bottom Navigation Bar (Deep Teal #005862) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-[100] bg-secondary text-secondary-foreground h-[64px] border-t border-white/15 shadow-lg">
        <div className="grid grid-cols-5 h-full items-center px-1">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-white/90 hover:text-white"
          >
            <Menu className="h-5 w-5" />
            <span>Menu</span>
          </button>

          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              pathname === '/' ? 'text-white font-bold' : 'text-white/85'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          {/* Elevated Center Cart FAB */}
          <div className="flex items-center justify-center relative">
            <CartDrawer>
              <button
                type="button"
                aria-label="Open bag"
                className="relative -mt-6 h-[54px] w-[54px] rounded-full bg-secondary border-[3px] border-card shadow-lg flex items-center justify-center text-white active:scale-95 transition-transform"
              >
                <ShoppingBag className="h-6 w-6" />
                <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center border border-card">
                  {cartCount}
                </span>
              </button>
            </CartDrawer>
          </div>

          <a
            href={whatsappHref}
            target={whatsappHref.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-white/85 hover:text-white"
          >
            <MessageCircle className="h-5 w-5" />
            <span>Message</span>
          </a>

          <Link
            href={session ? (isAdminUser ? '/admin/dashboard' : '/dashboard') : '/login'}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-white/85 hover:text-white"
          >
            <User className="h-5 w-5" />
            <span>{session ? 'Account' : 'Login'}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
