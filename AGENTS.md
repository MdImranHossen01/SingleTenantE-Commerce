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
- **Category Seeding Limit:** When seeding categories for any new client project, seed only **5 relevant categories** with concise names (**1–2 words** max, e.g. `Routers`, `Fiber Optic`, `Switches`, `Accessories`, `Power Backup`). Generate 5 matching `1:1` (`512 × 512 px`, `.webp`) clean centered product images (**NO text and NO CTA**, since category names render below the circular crop in HTML and auto-link to `/shop?category=<slug>`), upload them to Cloudflare R2 (`<client-slug>/category-<cat-slug>.webp`), and seed their R2 URLs.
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
  - `deliveryChargeInsideDhaka` and `deliveryChargeOutsideDhaka` (if provided). **NEVER seed `freeDeliveryThreshold`** (leave it unset / `0` unless explicitly requested).
- **Brands & FAQs Seeding:** Seed relevant `Brand` entries (matching the client's niche) and at least **5 realistic `FAQ` items** covering shipping, warranty/returns, payment, and order tracking.
- **Super Admin Note:** Always seed the full client `.env.<client>` file content into `GlobalSettings.superAdminNote`.
- **Automated AI Asset Generation, WebP Conversion & R2 Seeding Rule:**
  Whenever provisioning a new client, automatically generate all storefront brand assets (using the built-in image generator), convert them to optimized `.webp`, upload them to Cloudflare R2 (default `jiapixel-media/<client-slug>/...` before domain access, or `<client-slug>-media/...` after domain access), and seed their CDN URLs in MongoDB:
  - **Logo (`1:1`, `512 × 512 px`, `.webp`):** If the user provides a logo, convert it to `.webp` and upload to R2 (`<client-slug>/logo.webp`). If no logo is provided, generate a clean `1:1` brand logo matching the store name & niche (compatible with `logoShape: 'rounded'`), convert to `.webp`, upload to R2, and save in `GlobalSettings.logoUrl`.
  - **3 Hero Banners (`21:9`, `1920 × 823 px`, `.webp`):** Generate 3 niche-specific **100% full-bleed continuous edge-to-edge editorial photography** banners (no split-screen, no solid color side blocks) with crisp in-image **Headline, Subtitle, and CTA button** (e.g., `SHOP NOW` / `EXPLORE NOW`) since `HeroAarong` renders clickable images with no HTML text overlay. Upload to R2 (`<client-slug>/hero-banner-1.webp`..`3.webp`) and seed in `banners` with `link: '/shop'` and `primaryBtnLink: '/shop'`.
  - **2 Promo Banners (`16:10`, `1280 × 800 px`, `.webp` — Single-Tenant Left & Right):** Generate 2 niche-specific full-bleed editorial promo banners with crisp in-image **Headline, Subtitle, and CTA button** (`SHOP NOW`), convert to `.webp`, upload to R2 (`<client-slug>/promo-banner-left.webp` and `<client-slug>/promo-banner-right.webp`), and seed in `GlobalSettings.promoBanners` (`left` & `right`) with `link: '/shop'` and `isActive: true`.
  - **5 Category Images (`1:1`, `512 × 512 px`, `.webp`):** Generate 5 clean, centered product images with **NO text and NO CTA** (since `CategoryV1` renders the category name below the circular crop in HTML and auto-links to `/shop?category=<slug>`), convert to `.webp`, upload to R2 (`<client-slug>/category-<cat-slug>.webp`), and seed in `categories`.
  - **Demo Products vs. Client Product Photos:** For the 30 demo seed products, keep using **git-tracked** relative paths from `public/assets/images/...` (verified via `git ls-files public/assets/images`) without uploading them to R2. Whenever the client provides real product photos, convert them to `.webp`, upload to R2 (`<client-slug>/<product-slug>.webp`), and seed them.
  - **Image Generator Quota Fallback Rule (`prompts.md`):** If the built-in image generator hits its quota/capacity limit (`RESOURCE_EXHAUSTED` / HTTP 429 / 503) for any brand asset (Logo, Hero Banners, Promo Banners, or Category Images), immediately write ready-to-paste AI image prompts for every missing asset into **`prompts.md`** (`D:\project\SingleTenant-Master\prompts.md`) so the user can generate and send the images, then convert them to `.webp`, upload to R2, and seed them into MongoDB.
- **No Pre-Set Password for Seeded Client Admins:** When seeding a client `admin` user in MongoDB, **NEVER set a default `password` field** unless explicitly requested — leave `password` unset so the admin can log in directly and set their own password.
- **Custom Domain & Dedicated R2 Onboarding Rule (When Client Gives Domain Access):**
  Whenever a client provides custom domain access (`<domain>`, e.g. `bddropship.com`), automatically perform all of the following steps in order:
  1. **Update `.env` (`.env.<client>` / `.env.local`):**
     - `NEXT_PUBLIC_STORE_NAME=<Store Name>`
     - `NEXT_PUBLIC_ROOT_DOMAIN=<domain>`
     - `NEXTAUTH_URL=https://www.<domain>`
     - `NEXT_PUBLIC_API_URL=https://www.<domain>`
     - `NEXT_PUBLIC_APP_URL=https://www.<domain>`
     - `NEXT_PUBLIC_GUEST_EMAIL_DOMAIN=<slug>-guest.com`
     - `R2_BUCKET_NAME="<slug>-media"`
     - `NEXT_PUBLIC_R2_PUBLIC_URL="https://cdn.<domain>"`
     - `CLOUDFLARE_ZONE_ID=<domain Cloudflare Zone ID>`
  2. **Create Dedicated Cloudflare R2 Bucket, Custom Domain & CORS Policy (via API):**
     - Create R2 bucket `<slug>-media`.
     - Attach & enable custom domain `cdn.<domain>` on that bucket.
     - Apply the standard CORS policy: `[{"AllowedOrigins":["*"],"AllowedMethods":["GET","HEAD","PUT","POST","DELETE"],"AllowedHeaders":["*"],"ExposeHeaders":[],"MaxAgeSeconds":3600}]`.
  3. **Cloudflare Zone SSL/TLS & AI Crawl Control Configuration (via Cloudflare API or Dashboard):**
     - **SSL/TLS Encryption Mode (`/ssl-tls/configuration`):** Verify encryption mode is `Full` (or Automatic SSL currently running `Full`). If not `Full`, switch it to `Full`.
     - **Always Use HTTPS (`/ssl-tls/edge-certificates`):** Turn **ON** `Always Use HTTPS` (redirects all `http://` requests to `https://`).
     - **AI Crawl Control → Overview (`/ai/overview`):** Check **Enable Bot Preference Sync** and ensure it is toggled **ON**.
     - **AI Crawl Control → Security (`/ai/security`):** Block all AI/other crawlers and keep **ONLY `Googlebot` (Google — Search Engine Crawler)** **UNBLOCKED**.
     - **WAF Custom Security Rule (`/security/security-rules`):** Create an **Active** custom rule with Action = **Block**:
       - **Rule Name:** `Block Scanners and Junk Paths`
       - **Expression:** `(http.request.uri.path contains ".php") or (http.request.uri.path contains "/wp-") or (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "/xmlrpc")`
       - **Action:** `Block` | **Status:** `Active`
     - **Bot Fight Mode (`/security/settings`):** Turn **ON** `Bot fight mode` (detects and challenges bot traffic on the domain).
     - **Speed → Content Optimization (`/speed/optimization`):** Turn **ON** `Speed Brain`, `Cloudflare Fonts`, `Early Hints`, `Smart Hints` (if available), and `Rocket Loader™`.
     - **Speed → Protocol Optimization (`/speed/optimization`):** Ensure `Brotli`, `HTTP/3 (with QUIC)`, and `0-RTT Connection Resumption` are **ON**.
     - **Caching → Configuration (`/caching/configuration`):** Set `Browser Cache TTL` to **`Respect Existing Headers`** (`value: 0` via API).
     - **Caching → Tiered Cache (`/caching/tiered-cache`):** Turn **ON** `Tiered Cache Topology` (`Smart Tiered Cache`).
     - **Caching → Cache Rules (`/caching/rules`):**
       - **Rule 1 — `Storefront Cache` (Single-Tenant):**
         - **Expression:** `not (starts_with(http.request.uri.path, "/api") or starts_with(http.request.uri.path, "/admin") or starts_with(http.request.uri.path, "/dashboard") or starts_with(http.request.uri.path, "/checkout") or starts_with(http.request.uri.path, "/track-order") or starts_with(http.request.uri.path, "/orders/") or starts_with(http.request.uri.path, "/bills/") or starts_with(http.request.uri.path, "/login") or starts_with(http.request.uri.path, "/register") or starts_with(http.request.uri.path, "/employee") or starts_with(http.request.uri.path, "/showroom") or starts_with(http.request.uri.path, "/wholesaler") or starts_with(http.request.uri.path, "/reset-password") or starts_with(http.request.uri.path, "/forgot-password") or starts_with(http.request.uri.path, "/appointment-letter")) and not (http.request.uri.query contains "_rsc") and not any(http.request.headers["rsc"][*] ne "") and not any(http.request.headers["next-router-prefetch"][*] ne "")`
         - **Cache Eligibility:** `Eligible for cache`
         - **Edge TTL:** `Ignore cache-control header and use this TTL` → `1 year`
         - **Browser TTL:** `Bypass cache` | **Status:** `Active`
       - **Rule 2 — `Cache Static Assets` (All Projects):**
         - **Expression:** `(starts_with(http.request.uri.path, "/_next/static/")) or (starts_with(http.request.uri.path, "/assets/")) or (starts_with(http.request.uri.path, "/icons/")) or (http.request.uri.path.extension in {"webp" "png" "jpg" "jpeg" "svg" "ico" "woff" "woff2" "ttf" "css" "js"} and not starts_with(http.request.uri.path, "/api/"))`
         - **Cache Eligibility:** `Eligible for cache`
         - **Edge TTL:** `Ignore cache-control header and use this TTL` → `1 year`
         - **Browser TTL:** `Respect origin TTL` | **Status:** `Active`
  4. **Replace `GlobalSettings.superAdminNote` on `/admin/system-design`:**
     - Remove/overwrite any old note in `GlobalSettings.superAdminNote` in MongoDB and seed the **updated `.env` content** so the System Design admin note always matches the live configuration.
- **Client Slug & Vercel Project Naming Rule (`-jiapixel` Suffix):**
  Every new client slug (and its Vercel project name/URL) MUST end with `-jiapixel`. For example, for `"Taqwa Online Shop"`, the slug MUST be `taqwa-online-shop-jiapixel` and the command MUST be:
  `npm run new-client -- taqwa-online-shop-jiapixel "Taqwa Online Shop"` (producing `https://taqwa-online-shop-jiapixel.vercel.app`).
- **MongoDB Atlas 10-Database Capacity Check & Auto Project Rotation Rule (Before `npm run new-client`):**
  Before provisioning ANY new client in `FashionVally` or `SingleTenant-Master`:
  1. **Check Current Active Atlas Cluster Database Count:** Inspect `MONGODB_URI` in `D:\project\SingleTenant-Master\.env.provisioner` and `D:\project\FashionVally\.env.provisioner` and count the existing user databases on that cluster (excluding `admin`, `local`, `config`).
  2. **If `< 10` User Databases Exist:** Proceed to create the new client database on the current cluster as usual.
  3. **If `>= 10` User Databases Already Exist (Rotate to a New Atlas Project):**
     - Create a **new MongoDB Atlas Project** (e.g., `project 4`, `project 5`, etc.) under `Md. Imran's Org - 2026-07-17`.
     - Create a new **Free (M0) Cluster** in **Mumbai, India (`AWS / ap-south-1`)**.
     - Add **`0.0.0.0/0`** to the project's **Network Access → IP Access List**.
     - Create a **Database User** with strong password and read/write permissions (`atlasAdmin` / `readWriteAnyDatabase`).
     - Update `MONGODB_URI` in **BOTH** `D:\project\SingleTenant-Master\.env.provisioner` and `D:\project\FashionVally\.env.provisioner` with the new cluster's connection string before running `npm run new-client`.
- **Automated GitHub Environment, `ENV_FILE`, Cloudflare R2 & Vercel Deployment Rule (`npm run new-client`):**
  Whenever a new client project is created via `npm run new-client -- <slug>-jiapixel "<Store Name>"` (e.g., `npm run new-client -- taqwa-online-shop-jiapixel "Taqwa Online Shop"`), the agent MUST automatically complete the full end-to-end provisioning and deployment pipeline using the connected `gh` CLI (GitHub plugin) and Cloudflare MCP / API (`MdImranHossen01/SingleTenantE-Commerce`):
  1. **Keep Default Shared R2 Bucket Initially (Before Domain Access):**
     - Do **NOT** create a new Cloudflare R2 bucket during initial `npm run new-client` setup. Keep using the default shared `jiapixel-media` bucket until custom domain access is provided.
  2. **Create GitHub Environment (`<slug>`):**
     - Automatically create the environment in Repository Settings → Environments:
       `gh api --method PUT repos/MdImranHossen01/SingleTenantE-Commerce/environments/<slug>`
  3. **Upload `ENV_FILE` Secret to GitHub Environment:**
     - Automatically upload the full contents of `.env.<slug>` as the `ENV_FILE` secret in that environment:
       `gh secret set ENV_FILE --env <slug> --repo MdImranHossen01/SingleTenantE-Commerce < .env.<slug>`
  4. **Commit, Push & Deploy via GitHub Actions:**
     - Commit and push `clients.json` and `.github/workflows/vercel-deploy.yml` (never commit `.env.<slug>`).
     - Trigger the Vercel deployment directly from GitHub Actions:
       `gh workflow run vercel-deploy.yml --repo MdImranHossen01/SingleTenantE-Commerce -f target_client=<slug>`
     - Monitor the workflow run (`gh run list` / `gh run view`) until it completes successfully and confirm the live deployment.
  5. **When Custom Domain Access Arrives (Hobby → Pro Transfer + Dedicated R2 + Env Update + Re-deploy):**
     - **Vercel Hobby → Pro Plan Transfer Check:** Check which Vercel team currently hosts the project. If the project is on the **Hobby** team (`jiapixel's projects` / `team_sLxW7zArPbwLxMFnWSiuu2iv`), **transfer it to the Pro team** (`JiaPixelPro` / `team_t5fkwEGvJgSktvSxrVOFUyki`), update **`VERCEL_ORG_ID=team_t5fkwEGvJgSktvSxrVOFUyki`** AND **`VERCEL_TEAM_ID=team_t5fkwEGvJgSktvSxrVOFUyki`** (if present) in `.env.<slug>` and `clients.json`, and sync/update the **Vercel Project Environment Variables** on the Pro team.
     - **Only after receiving custom domain access (`<domain>`):** create the dedicated Cloudflare R2 bucket `<slug>-media` via Cloudflare MCP / API, attach & enable custom domain `cdn.<domain>`, and apply the standard CORS policy (`GET`, `HEAD`, `PUT`, `POST`, `DELETE`, `AllowedOrigins: ["*"]`, `AllowedHeaders: ["*"]`, `MaxAgeSeconds: 3600`).
     - Update `.env.<slug>` with the custom domain URLs, `R2_BUCKET_NAME="<slug>-media"`, `NEXT_PUBLIC_R2_PUBLIC_URL="https://cdn.<domain>"`, `CLOUDFLARE_ZONE_ID`, and Pro team `VERCEL_ORG_ID`.
     - Immediately re-upload the updated `.env.<slug>` to GitHub Environment `<slug>` via `gh secret set ENV_FILE --env <slug> --repo MdImranHossen01/SingleTenantE-Commerce < .env.<slug>`, update Vercel Project Environment Variables, update `GlobalSettings.superAdminNote` in MongoDB, and re-trigger `gh workflow run vercel-deploy.yml --repo MdImranHossen01/SingleTenantE-Commerce -f target_client=<slug>`.
     - **System Design Subscription & Cloud Usage Setup (`/admin/system-design` in MongoDB `GlobalSettings`):** Set `saasSubscription.expiryDate` to **+6 months from the current date** (`saasSubscription.status: 'Active'`) and turn **ON** the "Show Cloud Usage to Admin" toggle (`vercelUsageConfig.showToAdmin: true`).
     - **Remove Default `.vercel.app` Domain:** Once the custom domain (`<domain>` / `www.<domain>`) is verified and live over HTTPS, automatically remove the default `<slug>.vercel.app` domain from the Vercel project (`DELETE /v9/projects/{projectId}/domains/<slug>.vercel.app`) so all traffic goes exclusively through the custom domain & Cloudflare.
- **Automated Vercel + Cloudflare Domain & Subdomain Setup Rule:**
  Whenever adding a custom domain or subdomain to a Vercel project and configuring its DNS on Cloudflare (using the connected Vercel MCP and Cloudflare MCP):
  1. **Add Domain/Subdomain to Vercel:** Call `add_project_domain` on the target Vercel project and inspect the returned DNS requirements (`A` / `CNAME`) and any `verification` records (such as `TXT` `_vercel` / `vc-domain-verify=...`).
  2. **Add Cloudflare DNS Records (`Proxied: OFF` Initially):**
     - If Vercel requires a `TXT` ownership verification record, add that `TXT` record in Cloudflare DNS.
     - Add the required `A` / `CNAME` record in Cloudflare DNS with **`proxied: false` (Grey Cloud / DNS Only)** so Vercel can verify DNS and issue the SSL certificate cleanly.
  3. **Verify Domain & SSL Propagation on Vercel:** Call `verify_project_domain` and `get_domain_config` until `verified: true`, `misconfigured: false`, and SSL is active/propagated.
  4. **Enable Cloudflare Proxy (`Proxied: ON`):** Once Vercel verification and SSL propagation succeed, update the `A` / `CNAME` record in Cloudflare DNS to **`proxied: true` (Orange Cloud)**.
  5. **Purge Cloudflare Cache & Confirm Live:** Run Cloudflare cache purge (`purge_everything: true`) on the zone and verify the domain/subdomain responds successfully over `HTTPS`.
<!-- END:nextjs-agent-rules -->
