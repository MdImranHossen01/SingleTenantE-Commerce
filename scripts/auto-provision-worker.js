/**
 * SingleTenant-Master Auto-Provisioner Worker
 * Polls JiaPixel (/api/whatsapp-sync/automation-queue?mode=provision) for approved leads
 * and automatically provisions, seeds, pushes, and deploys each client per AGENTS.md!
 *
 * Usage:
 *   node scripts/auto-provision-worker.js
 *
 * Optional env vars (or reads from D:\project\jiapixel\.env.local automatically):
 *   JIAPIXEL_URL=https://www.jiapixel.com
 *   WHATSAPP_SYNC_SECRET=...
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const mongoose = require('mongoose');
const sharp = require('sharp');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

async function processAndUploadLogo1x1(logoUrl, slug, clientEnv) {
  if (!logoUrl || !/^https?:\/\//i.test(logoUrl)) return logoUrl || '/logo.webp';
  try {
    console.log(`🖼️ Downloading customer logo and converting to 1:1 (512x512) WebP...`);
    const res = await fetch(logoUrl);
    if (!res.ok) return logoUrl;
    const rawBuf = Buffer.from(await res.arrayBuffer());
    const squareBuf = await sharp(rawBuf)
      .resize(456, 456, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .extend({ top: 28, bottom: 28, left: 28, right: 28, background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .webp({ quality: 92 })
      .toBuffer();

    const s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${clientEnv.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: clientEnv.R2_ACCESS_KEY_ID,
        secretAccessKey: clientEnv.R2_SECRET_ACCESS_KEY,
      },
    });
    const key = `${slug}/logo.webp`;
    await s3.send(
      new PutObjectCommand({
        Bucket: clientEnv.R2_BUCKET_NAME,
        Key: key,
        Body: squareBuf,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    const cdnUrl = `${String(clientEnv.NEXT_PUBLIC_R2_PUBLIC_URL || 'https://cdn.jiapixel.com').replace(/\/$/, '')}/${key}`;
    console.log(`✅ 1:1 Logo uploaded to R2: ${cdnUrl}`);
    return cdnUrl;
  } catch (err) {
    console.warn('⚠️ Logo 1:1 R2 upload failed, using original URL:', err?.message || err);
    return logoUrl;
  }
}

const ROOT = path.resolve(__dirname, '..');
const JIAPIXEL_ENV = 'D:/project/jiapixel/.env.local';

function loadEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[m[1]] = v;
  }
  return map;
}

const jiaEnv = loadEnvFile(JIAPIXEL_ENV);
const API_BASE = (process.env.JIAPIXEL_URL || 'https://www.jiapixel.com').replace(/\/+$/, '');
const SYNC_SECRET = process.env.WHATSAPP_SYNC_SECRET || jiaEnv.WHATSAPP_SYNC_SECRET || '';

const slugify = (s) =>
  String(s || 'shop')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'shop';

const toTiptap = (summary, bullets) =>
  JSON.stringify({
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: summary }] },
      {
        type: 'bulletList',
        content: bullets.map((b) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: b }] }],
        })),
      },
    ],
  });

async function jiaApi(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-sync-secret': SYNC_SECRET,
      ...(options.headers || {}),
    },
  });
  return res.json();
}

async function seedClientDatabase(slug, details, envRaw) {
  const env = loadEnvFile(path.join(ROOT, `.env.${slug}`));
  const conn = await mongoose.createConnection(env.MONGODB_URI).asPromise();
  const db = conn.db;
  const now = new Date();

  const shopName = details.shopName || 'My Shop';
  const email = (details.email || `support@${slug}.com`).toLowerCase();
  const phone = details.phone || '01919011101';
  const waDigits = phone.replace(/\D/g, '');
  const waNumber = waDigits.startsWith('880') ? waDigits : waDigits.startsWith('0') ? `88${waDigits}` : `880${waDigits}`;
  const address = details.address || 'Dhaka, Bangladesh';

  // 1. Seed super_admin + client admin (NO pre-set password per AGENTS.md)
  await db.collection('users').updateOne(
    { email: 'imranshuvo101@gmail.com' },
    {
      $set: { role: 'super_admin', name: 'Md. Imran Hossen', updatedAt: now },
      $setOnInsert: { email: 'imranshuvo101@gmail.com', createdAt: now },
    },
    { upsert: true }
  );
  await db.collection('users').updateOne(
    { email },
    {
      $set: { role: 'admin', name: `${shopName} Admin`, phone, updatedAt: now },
      $unset: { password: '' },
      $setOnInsert: { email, createdAt: now },
    },
    { upsert: true }
  );

  // 2. Process Logo to 1:1 WebP & upload to R2 if customer sent one on WhatsApp
  const finalLogoUrl = await processAndUploadLogo1x1(details.logoUrl, slug, clientEnv);

  // Seed GlobalSettings (per AGENTS.md defaults, no freeDeliveryThreshold)
  await db.collection('globalsettings').deleteMany({});
  await db.collection('globalsettings').insertOne({
    brandName: shopName,
    logoUrl: finalLogoUrl,
    faviconUrl: finalLogoUrl,
    metaTitle: `${shopName} | Online Store Bangladesh`,
    metaDescription: `Shop authentic quality products at ${shopName}. Fast nationwide delivery across Bangladesh.`,
    footerDescription: `${shopName} — Your trusted online shopping destination in Bangladesh.`,
    marqueeText: `Welcome to ${shopName} | 100% Authentic Products Delivered Nationwide | Hotline: ${phone}`,
    contact: { phone, email, address },
    socialLinks: {
      whatsapp: waNumber,
      ...(details.facebookUrl ? { facebook: details.facebookUrl } : {}),
    },
    floatingContact: { showWhatsapp: true, showPhone: true },
    deliveryChargeInsideDhaka: 70,
    deliveryChargeOutsideDhaka: 130,
    promoBanners: {
      left: { image: '/assets/images/ArongSections/D-Left-Living-Box-Banner1_24-02-2026-SM.webp', title: 'Featured Collection', link: '/shop', isActive: true },
      right: { image: '/assets/images/ArongSections/D-Right-Dining-box-banner1-22-07-2025-SM.webp', title: 'Trending Essentials', link: '/shop', isActive: true },
    },
    uiTemplates: {
      theme: 'default',
      layout: 'v1',
      navbar: 'aarong',
      hero: 'aarong',
      productCard: 'v3',
      productDetail: 'v1',
      categories: 'v1',
      footer: 'v1',
      shopListing: 'v1',
      blogListing: 'v1',
      blogDetail: 'v1',
      authPage: 'v1',
      splashScreen: 'v1',
      logoFont: 'geist',
      bodyFont: 'geist',
      logoShape: 'rounded',
    },
    superAdminNote: envRaw,
    createdAt: now,
    updatedAt: now,
  });

  // 3. Seed 3 Hero Banners
  await db.collection('banners').deleteMany({});
  await db.collection('banners').insertMany([
    { title: `Welcome to ${shopName}`, image: '/assets/images/Banner/banner-festive-heritage.webp', link: '/shop', primaryBtnText: 'SHOP NOW', primaryBtnLink: '/shop', order: 1, isActive: true, createdAt: now, updatedAt: now },
    { title: 'New Season Collection', image: '/assets/images/Banner/banner-home-living-decor.webp', link: '/shop', primaryBtnText: 'SHOP NOW', primaryBtnLink: '/shop', order: 2, isActive: true, createdAt: now, updatedAt: now },
    { title: 'Exclusive Flash Deals', image: '/assets/images/Banner/banner-summer-handloom.webp', link: '/shop', primaryBtnText: 'SHOP NOW', primaryBtnLink: '/shop', order: 3, isActive: true, createdAt: now, updatedAt: now },
  ]);

  // 4. Seed 5 Categories
  await db.collection('categories').deleteMany({});
  const catDefs = [
    { name: 'Organic Food', slug: 'organic-food', image: '/assets/images/cagetory/dry_fruits_category_1778344105530.webp' },
    { name: 'Fashion', slug: 'fashion', image: '/assets/images/cagetory/clothing.9917b6ae.webp' },
    { name: 'Beauty Care', slug: 'beauty-care', image: '/assets/images/cagetory/beauty_product.d111272d.webp' },
    { name: 'Home Living', slug: 'home-living', image: '/assets/images/cagetory/accessories_decor.webp' },
    { name: 'Electronics', slug: 'electronics', image: '/assets/images/cagetory/gadget.2b0fcbdc.webp' },
  ];
  const catIns = await db.collection('categories').insertMany(catDefs.map((c, i) => ({ ...c, order: i + 1, isActive: true, createdAt: now, updatedAt: now })));
  const catIds = Object.values(catIns.insertedIds);

  // 5. Seed 30 Products (6 per category: 10 New Arrival, 10 Featured, 10 Flash Sale)
  const imgs = [
    '/assets/images/products/Premium Ajwa Dates (Madinah).webp',
    '/assets/images/products/Extra Virgin Olive Oil.webp',
    '/assets/images/products/California Shelled Almonds.webp',
    '/assets/images/products/Apple Cider Vinegar (Mother).webp',
    '/assets/images/products/Premium Black Seed Oil.webp',
    '/assets/images/products/Mixed Dry Fruits & Berries.webp',
    '/assets/images/products/arong/emerald-green-handloom-panjabi.webp',
    '/assets/images/products/arong/charcoal-grey-mandarin-collar-shirt.webp',
    '/assets/images/products/arong/emerald-green-dhakai-jamdani-saree.webp',
    '/assets/images/products/arong/burgundy-pure-silk-panjabi.webp',
    '/assets/images/products/arong/black-leather-everyday-tote.webp',
    '/assets/images/products/arong/indigo-blue-block-printed-kurta.webp',
    '/assets/images/products/Distilled Rose Water Mist.webp',
    "/assets/images/products/Multani Mitti (Fuller's Earth).webp",
    '/assets/images/products/Pure Aloe Vera Gel.webp',
    '/assets/images/products/Pure Sweet Almond Oil.webp',
    '/assets/images/products/Unrefined Shea Butter.webp',
    '/assets/images/products/Organic Neem Face Pack.webp',
    '/assets/images/products/arong/emerald-silk-embroidered-cushion-cover.webp',
    '/assets/images/products/arong/indigo-blue-block-print-bedcover.webp',
    '/assets/images/products/arong/crimson-nakshi-kantha-cushion-cover.webp',
    '/assets/images/products/arong/ivory-white-applique-bedcover.webp',
    '/assets/images/products/arong/crimson-red-nakshi-kantha-bedcover.webp',
    '/assets/images/products/arong/indigo-block-print-cushion-cover.webp',
    '/assets/images/products/Mobile and accessories/06678928-17d3-4e7d-9cf6-d85128d1.webp',
    '/assets/images/products/Mobile and accessories/095a03cc-599b-4946-82dd-62564525.webp',
    '/assets/images/products/Mobile and accessories/1d868a69-ea59-451c-b8df-24e2614e.webp',
    '/assets/images/products/Mobile and accessories/2188d7cd-b2df-469e-9511-cab21205.webp',
    '/assets/images/products/Mobile and accessories/2196abe4-085a-428d-a048-8f75ad12.webp',
    '/assets/images/products/Mobile and accessories/24064ebb-e297-4747-9fdc-912a97c2.webp',
  ];

  await db.collection('products').deleteMany({});
  const products = imgs.map((img, i) => {
    const catIdx = Math.floor(i / 6);
    const baseName = path.basename(img, '.webp').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const name = `${shopName} ${baseName.length > 26 ? `Premium Item ${i + 1}` : baseName}`;
    const price = 650 + (i % 8) * 350;
    const isFlashSale = i % 3 === 2;
    return {
      name,
      slug: `${slugify(name)}-${i + 1}`,
      sku: `${slug.slice(0, 4).toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
      price,
      ...(isFlashSale ? { salePrice: Math.round(price * 0.85) } : {}),
      stock: 40,
      images: [img],
      categories: [catIds[catIdx]],
      description: toTiptap(`${name} — 100% authentic quality product from ${shopName}.`, [
        `Quality verified by ${shopName}`,
        'Fast Cash on Delivery all over Bangladesh',
        `Support & WhatsApp: ${phone}`,
      ]),
      isNewArrival: i % 3 === 0,
      isFeatured: i % 3 === 1,
      isFlashSale,
      isTrending: i < 10,
      isPublished: true,
      ratings: 4.8,
      numReviews: 10 + i,
      createdAt: new Date(now.getTime() - i * 60000),
      updatedAt: now,
    };
  });
  await db.collection('products').insertMany(products);

  // 6. Seed 5 FAQs
  await db.collection('faqs').deleteMany({});
  await db.collection('faqs').insertMany([
    { question: 'Do you deliver nationwide?', answer: `Yes! ${shopName} delivers to all 64 districts in Bangladesh.`, order: 1, isActive: true, createdAt: now, updatedAt: now },
    { question: 'What payment methods are accepted?', answer: 'Cash on Delivery (COD), bKash, and Nagad are accepted.', order: 2, isActive: true, createdAt: now, updatedAt: now },
    { question: 'How do I return a product?', answer: `Contact us within 7 days on WhatsApp at ${phone}.`, order: 3, isActive: true, createdAt: now, updatedAt: now },
    { question: 'Are products 100% authentic?', answer: 'Yes, every item is quality-checked before dispatch.', order: 4, isActive: true, createdAt: now, updatedAt: now },
    { question: 'How can I track my order?', answer: 'Use the Track Order page on our website anytime.', order: 5, isActive: true, createdAt: now, updatedAt: now },
  ]);

  await conn.close();
}

async function processLead(lead) {
  const d = lead.aiAutomation?.collectedDetails || {};
  const shopName = d.shopName || lead.projectTitle || lead.name || 'My Shop';
  const baseSlug = slugify(shopName);
  const slug = baseSlug.endsWith('-jiapixel') ? baseSlug : `${baseSlug}-jiapixel`;
  const liveUrl = `https://${slug}.vercel.app`;

  console.log(`\n🚀 [Auto-Provisioner] Starting build for "${shopName}" (${slug})...`);
  await jiaApi('/api/whatsapp-sync/automation-queue', {
    method: 'POST',
    body: JSON.stringify({ action: 'mark_building', leadId: lead._id, slug }),
  });

  try {
    // 1. Run npm run new-client
    execSync(`npm run new-client -- ${slug} "${shopName.replace(/"/g, '')}"`, {
      cwd: ROOT,
      stdio: 'inherit',
    });

    // 2. Patch .env.<slug> with client email & phone
    const envFilePath = path.join(ROOT, `.env.${slug}`);
    let envRaw = fs.readFileSync(envFilePath, 'utf8');
    if (d.email) {
      envRaw = envRaw.replace(/^NEXT_PUBLIC_SUPPORT_EMAIL=.*$/m, `NEXT_PUBLIC_SUPPORT_EMAIL=${d.email}`);
      envRaw = envRaw.replace(/^EMAIL_FROM=.*$/m, `EMAIL_FROM="${shopName} <${d.email}>"`);
    }
    if (d.phone) {
      envRaw = envRaw.replace(/^NEXT_PUBLIC_SUPPORT_PHONE=.*$/m, `NEXT_PUBLIC_SUPPORT_PHONE=${d.phone}`);
    }
    fs.writeFileSync(envFilePath, envRaw, 'utf8');

    // 3. Seed MongoDB
    await seedClientDatabase(slug, d, envRaw);

    // 4. Upload ENV_FILE to GitHub Environment, push clients.json & workflow, trigger deploy
    execSync(
      `gh secret set ENV_FILE --env ${slug} --repo MdImranHossen01/SingleTenantE-Commerce < "${envFilePath}"`,
      { cwd: ROOT, stdio: 'inherit', shell: true }
    );
    execSync(
      `git add clients.json .github/workflows/vercel-deploy.yml && git commit -m "Auto-provision client ${slug} (${shopName})" && git push origin main`,
      { cwd: ROOT, stdio: 'inherit', shell: true }
    );
    execSync(
      `gh workflow run vercel-deploy.yml --repo MdImranHossen01/SingleTenantE-Commerce -f target_client=${slug}`,
      { cwd: ROOT, stdio: 'inherit', shell: true }
    );

    // 5. Mark deployed in JiaPixel -> triggers WhatsApp Auto-Delivery Queue!
    await jiaApi('/api/whatsapp-sync/automation-queue', {
      method: 'POST',
      body: JSON.stringify({ action: 'mark_deployed', leadId: lead._id, slug, url: liveUrl }),
    });

    console.log(`✅ [Auto-Provisioner] Completed "${shopName}" -> ${liveUrl}`);
  } catch (err) {
    console.error(`❌ [Auto-Provisioner] Failed for ${slug}:`, err.message);
    await jiaApi('/api/whatsapp-sync/automation-queue', {
      method: 'POST',
      body: JSON.stringify({ action: 'mark_failed', leadId: lead._id, error: err.message }),
    });
  }
}

async function pollOnce() {
  try {
    const res = await jiaApi('/api/whatsapp-sync/automation-queue?mode=provision');
    const queued = res?.queued || [];
    if (queued.length > 0) {
      for (const lead of queued) {
        await processLead(lead);
      }
    }
  } catch (err) {
    console.error('[Auto-Provisioner Poll Error]', err.message);
  }
}

console.log(`🤖 SingleTenant-Master Auto-Provisioner Worker started (polling ${API_BASE} every 30s)...`);
pollOnce();
setInterval(pollOnce, 30_000);
