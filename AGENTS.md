<!-- BEGIN:nextjs-agent-rules -->
# Multi-Version E-Commerce Platform Implementation Guide

This project is a multi-version e-commerce platform (not a multi-tenant project). It is designed to customize storefronts for different clients by selecting and combining specific versions of UI components (such as Navbar V1-V20, Footer V1-V20, and Product Card V1-V20).

## 1. Project Architecture
- **Component Versioning:** The platform supports multiple versions (V1 to V20) of core UI components:
  - **Navbars:** V1 - V20
  - **Footers:** V1 - V20
  - **Product Cards:** V1 - V20
- **Client Selection:** Each client uses a specific version of these components to customize their storefront.
- **Registry Pattern:** Variations are registered and selected dynamically. Always follow the established registration pattern when adding or modifying component versions.

## 2. Visual Identity & Styling
- **Dynamic Themes:** Always use CSS variables (defined in `src/app/theme.css`) for branding and styling. Do not hardcode hex codes or color names directly.
- **Strict Dynamic Theming & Typography:** No hardcoded static color classes (e.g., `bg-emerald-950`, `text-emerald-400`) or hardcoded fonts may be used in layout templates or component screens. All custom components and pages must reference theme-relative classes or variables (e.g. `bg-primary`, `text-primary-foreground`, `font-body`) tied to `src/app/theme.css` so that the theme palette and body/logo typography can be changed dynamically by the super_admin from the System Design configuration panel.
- **Aesthetic Quality:** Maintain high-quality visual standards across all versions of the components.

## 3. Technical Stack & Tools
- **Framework:** Next.js.
- **Styling:** Tailwind CSS.
- **UI Components:** shadcn/ui.
- **Toasts:** Use **shadcn/ui Sonner** (sonner) for toast notifications.
- **Alerts:** Use **SweetAlert2** for all administrative confirmations and success/error notifications. Avoid native browser `alert()` or `confirm()`.
- **Icons:** Use `lucide-react`.
- **Database:** MongoDB.

## 4. System Design Page Constraints
- **Preserve Functionality:** All existing functionalities of the System Design page (`/admin/system-design`) must remain completely unchanged and preserved in future updates.
- **Auto Super Admin & Client Admin Rule:** The email address `imranshuvo101@gmail.com` must be automatically registered/configured as `super_admin` in the system, and the client's `NEXT_PUBLIC_SUPPORT_EMAIL` (from `.env.<client>`) must be seeded/configured as `admin` in the `users` collection. This rule/configuration must never be modified or removed.
- **Admin Assignment Workflow:** Both `admin` and `super_admin` are permitted to assign the `admin` role to users using only their email address from the user management page.
- **Project Expiration Setting:** The `super_admin` must be able to set the project's expiration date from the System Design page (`/admin/system-design`), and this functionality must remain fully functional.

## 5. Client Provisioning & Seeding Rules
- **Category Seeding Limit:** When seeding categories for any new client project, seed only **5 relevant categories** (with matching images from `public/assets/images`) instead of seeding a large number of categories/subcategories. Category names must be concise (**1–2 words** max, e.g. `Routers`, `Fiber Optic`, `Switches`, `Accessories`, `Power Backup`).
- **Product Seeding Standard:** Seed **6 products under each of the 5 categories (30 products total)** using relevant images from `public/assets/images`, with realistic titles, descriptions, SKUs, stock, and prices. Distribute them as:
  - **10** products in New Arrivals (`isNewArrival: true`)
  - **10** products in Featured Collections (`isFeatured: true`)
  - **10** products in Flash Sale (`isFlashSale: true` with discounted `salePrice`)
- **Default UI & Logo Configuration:** Seed `GlobalSettings.uiTemplates` with `layout: 'v1'`, `navbar: 'aarong'`, `hero: 'aarong'`, `productCard: 'v3'`, all other component templates set to `'v1'`, `logoFont: 'geist'`, `bodyFont: 'geist'`, and `logoShape: 'rounded'` (Rounded Logo Style ON).
- **Storefront Settings, Social Links & SEO Seeding:** Always seed `GlobalSettings` with the client's real business details:
  - `brandName` & `contact` (`phone`, `email`, `address`)
  - `socialLinks` (`whatsapp`, `facebook`, and any provided `instagram`, `youtube`, `messenger` URLs) + `floatingContact` (`showWhatsapp: true`, `showPhone: true`)
  - `footerDescription` & `marqueeText` tailored to the client's business niche
  - `metaTitle` & `metaDescription` (SEO-friendly title and description for the brand)
  - `deliveryChargeInsideDhaka`, `deliveryChargeOutsideDhaka`, and `freeDeliveryThreshold` (if provided)
- **Brands & FAQs Seeding:** Seed relevant `Brand` entries (matching the client's niche) and at least **5 realistic `FAQ` items** covering shipping, warranty/returns, payment, and order tracking.
- **Super Admin Note:** Always seed the full client `.env.<client>` file content into `GlobalSettings.superAdminNote`.
- **Banner Prompt Generation (`prompts.md`):** Whenever provisioning a new client, automatically write tailored, niche-specific AI banner prompts into `prompts.md`:
  - **3 Hero Banners** (`21:9` aspect ratio) and **2 Promo Banners** (`16:10` aspect ratio — Left & Right).
  - Every prompt MUST specify **100% full-bleed continuous edge-to-edge real-world editorial photography** with natural shallow depth of field (bokeh) — **no split-screen, no solid color side blocks, and no flat panels** — with crisp readable headline, subtitle, and Call-to-Action (CTA) button floating over the softly blurred part of the live scene.
- **Local Assets vs. Cloudflare R2 Upload Rule:**
  - **Local `public/assets/images` ONLY (No R2 Upload):** For all demo/seed categories, products, and default banners, ALWAYS pick **git-tracked** relative paths from `public/assets/images/...` (verified via `git ls-files public/assets/images`) and **NEVER upload them to Cloudflare R2**.
  - **Upload to Cloudflare R2 ONLY for External Client Assets (outside `public/assets/images`):**
    - **Logo:** Upload the client's provided logo image to Cloudflare R2 (`<client-slug>/logo.<ext>`) and save the public CDN URL in `GlobalSettings.logoUrl`.
    - **Hero Banners:** When the client provides generated hero banners (outside `public/assets/images`), upload them to Cloudflare R2 (`<client-slug>/hero-banner-1.webp`, etc.), replace the `banners` collection, and link every banner (`link` and `primaryBtnLink`) to `'/shop'`.
    - **Promo Banners:** When the 2 generated promo banners are ready, upload them to Cloudflare R2 (`<client-slug>/promo-banner-left.webp` and `<client-slug>/promo-banner-right.webp`) and save them in `GlobalSettings.promoBanners` (`left` & `right`) with `link: '/shop'` and `isActive: true`.
    - **Client Product Images:** Whenever the client provides real product photos from outside `public/assets/images`, upload them to Cloudflare R2 (`<client-slug>/<product-slug>.<ext>`) and seed those products with accurate Bengali/English titles, detailed descriptions, and realistic prices.
- **No Pre-Set Password for Seeded Client Admins:** When seeding a client `admin` user in MongoDB, **NEVER set a default `password` field** unless explicitly requested — leave `password` unset so the admin can log in directly and set their own password.
<!-- END:nextjs-agent-rules -->
