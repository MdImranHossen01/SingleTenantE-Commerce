import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Marquee } from '@/components/layout/Marquee';
import { getCachedSettings } from '@/lib/data-fetching';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { MobileBottomNavbar } from '@/components/layout/MobileBottomNavbar';
import { StorefrontLiveChatWidget } from '@/components/chat/StorefrontLiveChatWidget';
import SubscriptionBlocker from '../components/SubscriptionBlocker';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {

  let settings = null;
  try {
    settings = await getCachedSettings();
  } catch (error) {
    console.error('Failed to fetch settings:', error);
  }

  // Subscription Enforcement Logic
  const sub = settings?.saasSubscription;
  // If sub is missing, default to not expired (allow access by default)
  const isExpired = sub ? (sub.status !== 'Active' || (sub.expiryDate && new Date(sub.expiryDate).getTime() < new Date().getTime())) : false;

  // Only show blocker if expired and NOT a super admin
  const showBlocker = isExpired;

  const storeName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';
  const marqueeText = typeof settings?.marqueeText === 'string' ? settings.marqueeText.trim() : '';
  const ui = {
    layout: settings?.uiTemplates?.layout || 'v1',
    navbar: settings?.uiTemplates?.navbar || 'v1',
    footer: settings?.uiTemplates?.footer || 'v1',
  };

  return (
    <>
      {showBlocker && <SubscriptionBlocker brandName={storeName} />}
      {ui.layout !== 'v2' && marqueeText && <Marquee marqueeText={marqueeText} />}
      <Navbar style={ui.navbar} />
      <main className="flex-1">{children}</main>
      <div className="pb-16 md:pb-0">
        <Footer style={ui.footer} />
      </div>
      <ScrollToTop />
      {settings?.messagingConfig?.enabled && settings?.messagingConfig?.websiteLiveChat && (
        <StorefrontLiveChatWidget
          brandName={storeName}
          welcomeMessage={settings?.messagingConfig?.welcomeMessage}
          pusherKey={settings?.messagingConfig?.pusherKey}
          pusherCluster={settings?.messagingConfig?.pusherCluster}
          supportOnline={settings?.messagingConfig?.supportOnline}
          side="left"
        />
      )}
      <MobileBottomNavbar />
    </>
  );
}

