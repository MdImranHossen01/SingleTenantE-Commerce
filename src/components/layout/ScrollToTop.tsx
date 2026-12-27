"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, Phone, PhoneCall, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { AIChatbot } from "./AIChatbot";
import { StorefrontLiveChatWidget } from "@/components/chat/StorefrontLiveChatWidget";
import { useSettings } from "@/components/SettingsProvider";

type ContactChannel = {
  id: "phone" | "messenger" | "whatsapp";
  label: string;
  ariaLabel: string;
  onClick: () => void;
  className: string;
  icon: React.ReactNode;
};

function buildWhatsAppHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  let digits = trimmed.replace(/[^0-9]/g, "");
  if (digits.length === 11 && digits.startsWith("01")) {
    digits = `88${digits}`;
  }
  return `https://wa.me/${digits}`;
}

function buildMessengerHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/^@/, "").replace(/^m\.me\//i, "");
  return `https://m.me/${cleaned}`;
}

function buildPhoneHref(raw: string): string {
  const cleaned = raw.trim().replace(/[^0-9+]/g, "");
  return `tel:${cleaned}`;
}

const WhatsAppSvg = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg className={`${className} fill-current`} viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

const MessengerSvg = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg className={`${className} fill-current`} viewBox="0 0 24 24">
    <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.57.61.94 1.13.71l1.98-.87c.17-.08.36-.09.54-.04.9.25 1.87.38 2.89.38 5.64 0 10-4.13 10-9.7C22 6.13 17.64 2 12 2zm5.98 7.5-2.93 4.65a1.5 1.5 0 01-2.17.4l-2.34-1.75a.6.6 0 00-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.93-4.65a1.5 1.5 0 012.17-.4l2.34 1.75a.6.6 0 00.72 0l3.16-2.4c.42-.32.97.18.69.63z" />
  </svg>
);

export function ScrollToTop() {
  const settings = useSettings();
  const [isVisible, setIsVisible] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const contactMenuRef = useRef<HTMLDivElement>(null);

  const whatsappRaw = settings?.socialLinks?.whatsapp?.trim() || "";
  const phoneRaw = settings?.contact?.phone?.trim() || "";
  const messengerRaw = settings?.socialLinks?.messenger?.trim() || "";

  const isLiveChatActive = Boolean(
    settings?.messagingConfig?.enabled && settings?.messagingConfig?.websiteLiveChat
  );

  // Default: WhatsApp true for backwards compatibility (auto-hidden when Live Chat is active); Phone & Messenger opt-in from Admin Contact tab
  const showWhatsapp = !isLiveChatActive && (settings?.floatingContact?.showWhatsapp ?? true);
  const showPhone = settings?.floatingContact?.showPhone ?? false;
  const showMessenger = settings?.floatingContact?.showMessenger ?? false;

  const isAiChatbotEnabled = Boolean(
    settings?.aiConfig?.enabled ||
    settings?.aiConfig?.geminiApiKey ||
    settings?.aiConfig?.openRouterApiKey
  );

  const activeContacts = useMemo<ContactChannel[]>(() => {
    const items: ContactChannel[] = [];

    if (showPhone && phoneRaw) {
      items.push({
        id: "phone",
        label: "Call Us",
        ariaLabel: "Call us",
        onClick: () => {
          window.location.href = buildPhoneHref(phoneRaw);
        },
        className: "bg-primary hover:bg-primary/90 text-primary-foreground",
        icon: <Phone className="h-5 w-5 md:h-6 md:w-6" />,
      });
    }

    if (showMessenger && messengerRaw) {
      items.push({
        id: "messenger",
        label: "Messenger",
        ariaLabel: "Chat on Messenger",
        onClick: () => {
          window.open(buildMessengerHref(messengerRaw), "_blank", "noopener,noreferrer");
        },
        className: "bg-[#0084FF] hover:bg-[#0073e6] text-white",
        icon: <MessengerSvg className="h-6 w-6 md:h-7 md:w-7" />,
      });
    }

    if (showWhatsapp && whatsappRaw) {
      items.push({
        id: "whatsapp",
        label: "WhatsApp",
        ariaLabel: "Chat on WhatsApp",
        onClick: () => {
          window.open(buildWhatsAppHref(whatsappRaw), "_blank", "noopener,noreferrer");
        },
        className: "bg-[#25D366] hover:bg-[#20ba5a] text-white",
        icon: <WhatsAppSvg className="h-6 w-6 md:h-7 md:w-7" />,
      });
    }

    return items;
  }, [showPhone, phoneRaw, showMessenger, messengerRaw, showWhatsapp, whatsappRaw]);

  useEffect(() => {
    const toggleVisibility = () => {
      if (window.scrollY > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener("scroll", toggleVisibility);
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  // Close multi-contact menu when clicking/tapping outside
  useEffect(() => {
    if (!isContactOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        contactMenuRef.current &&
        !contactMenuRef.current.contains(event.target as Node)
      ) {
        setIsContactOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isContactOpen]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const singleContact = activeContacts.length === 1 ? activeContacts[0] : null;
  const hasMultipleContacts = activeContacts.length > 1;

  return (
    <div className="fixed bottom-24 right-3 z-50 md:bottom-6 md:right-4 flex flex-col gap-2 items-center">
      <AnimatePresence mode="wait">
        {isAiChatbotEnabled && (
          <AIChatbot key="ai-chatbot-floating" />
        )}
      </AnimatePresence>

      {isLiveChatActive && (
        <StorefrontLiveChatWidget
          brandName={settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store"}
          welcomeMessage={settings?.messagingConfig?.welcomeMessage}
          pusherKey={settings?.messagingConfig?.pusherKey}
          pusherCluster={settings?.messagingConfig?.pusherCluster}
          supportOnline={settings?.messagingConfig?.supportOnline}
          side="right"
          inline
        />
      )}

      {/* Case 1: Exactly 1 active contact option -> show ONLY that channel's icon directly */}
      <AnimatePresence mode="wait">
        {singleContact && (
          <motion.div
            key={`single-contact-${singleContact.id}`}
            initial={{ opacity: 0, scale: 0.5, x: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.5, x: 20 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="relative group"
          >
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 bg-card text-card-foreground text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-border">
              {singleContact.id === "whatsapp" ? "Chat with us" : singleContact.label}
            </div>
            <Button
              type="button"
              onClick={singleContact.onClick}
              className={`rounded-full shadow-2xl h-10 w-10 md:h-12 md:w-12 border-2 border-background transition-all flex items-center justify-center p-0 ${singleContact.className}`}
              aria-label={singleContact.ariaLabel}
            >
              {singleContact.icon}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Case 2: Multiple active contact options -> phone contact hub expanding on hover or click */}
      {hasMultipleContacts && (
        <div
          ref={contactMenuRef}
          className="relative flex flex-col items-center"
          onMouseEnter={() => setIsContactOpen(true)}
          onMouseLeave={() => setIsContactOpen(false)}
        >
          <AnimatePresence>
            {isContactOpen && (
              <motion.div
                key="contact-options-menu"
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.9 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex flex-col items-center gap-2.5 pb-2.5"
              >
                {activeContacts.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 10, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.8 }}
                    transition={{ duration: 0.18, delay: (activeContacts.length - 1 - idx) * 0.04 }}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    className="relative flex items-center"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsContactOpen(false);
                        item.onClick();
                      }}
                      className="absolute right-full mr-2.5 top-1/2 -translate-y-1/2 bg-card text-card-foreground text-[11px] font-bold px-2.5 py-1 rounded-md shadow-lg whitespace-nowrap border border-border hover:bg-accent transition-colors"
                    >
                      {item.label}
                    </button>
                    <Button
                      type="button"
                      onClick={() => {
                        setIsContactOpen(false);
                        item.onClick();
                      }}
                      className={`rounded-full shadow-xl h-10 w-10 md:h-11 md:w-11 border-2 border-background transition-all flex items-center justify-center p-0 ${item.className}`}
                      aria-label={item.ariaLabel}
                    >
                      {item.icon}
                    </Button>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            className="relative group"
          >
            {!isContactOpen && (
              <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 bg-card text-card-foreground text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-border">
                Contact Us
              </div>
            )}
            <Button
              type="button"
              onClick={() => setIsContactOpen((prev) => !prev)}
              className="rounded-full shadow-2xl h-10 w-10 md:h-12 md:w-12 bg-primary hover:bg-primary/90 text-primary-foreground border-2 border-background transition-all flex items-center justify-center p-0"
              aria-label={isContactOpen ? "Close contact options" : "Open contact options"}
              aria-expanded={isContactOpen}
            >
              <motion.span
                key={isContactOpen ? "close" : "open"}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="flex items-center justify-center"
              >
                {isContactOpen ? (
                  <X className="h-5 w-5 md:h-6 md:w-6" />
                ) : (
                  <PhoneCall className="h-5 w-5 md:h-6 md:w-6" />
                )}
              </motion.span>
            </Button>
          </motion.div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {isVisible && (
          <motion.div
            key="scroll-top-floating"
            initial={{ opacity: 0, scale: 0.5, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: 30 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.3, ease: "backOut" }}
          >
            <Button
              type="button"
              onClick={scrollToTop}
              className="rounded-lg shadow-2xl hover:shadow-primary/30 h-8 w-8 md:h-9 md:w-9 bg-primary text-primary-foreground border-2 border-background flex items-center justify-center p-0"
              aria-label="Scroll to top"
            >
              <ChevronUp className="h-6 w-6 stroke-[3]" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
