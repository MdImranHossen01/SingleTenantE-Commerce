const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const envPath = path.join(__dirname, '../.env.riya-fashion-jiapixel');
const envContent = fs.readFileSync(envPath, 'utf8');

function getEnv(key) {
  const m = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m && m[1] ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

const mongodbUri = getEnv('MONGODB_URI');
if (!mongodbUri) {
  throw new Error('MONGODB_URI not found in .env.riya-fashion-jiapixel');
}

async function uploadLogoToR2() {
  const logoLocalPath = 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/scratch/riya-fashion-logo.png';
  if (!fs.existsSync(logoLocalPath)) {
    console.warn('Local logo file not found, skipping R2 upload.');
    return '';
  }

  const accountId = getEnv('R2_ACCOUNT_ID');
  const accessKeyId = getEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = getEnv('R2_SECRET_ACCESS_KEY');
  const bucket = getEnv('R2_BUCKET_NAME');
  const publicUrl = getEnv('NEXT_PUBLIC_R2_PUBLIC_URL').replace(/\/$/, '');

  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const key = 'riya-fashion/logo.png';
  const body = fs.readFileSync(logoLocalPath);
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'image/png',
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  const url = `${publicUrl}/${key}`;
  console.log('Uploaded Riya Fashion logo to R2:', url);
  return url;
}

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, sparse: true },
    password: { type: String },
    role: { type: String, enum: ['super_admin', 'admin', 'manager', 'user'], default: 'user' },
    phone: { type: String },
    isSubscriptionActive: { type: Boolean, default: false },
    walletBalance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const CategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, unique: true },
    image: { type: String },
    parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    salePrice: { type: Number },
    purchasePrice: { type: Number },
    discountRate: { type: Number },
    sku: { type: String, required: true, unique: true },
    stock: { type: Number, required: true, default: 0 },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    tags: [{ type: String }],
    images: [{ type: String }],
    attributes: [{ key: String, value: String }],
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isFlashSale: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    ratings: { type: Number, default: 4.8 },
    numReviews: { type: Number, default: 14 },
    views: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const BannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    image: { type: String, required: true },
    link: { type: String },
    primaryBtnText: { type: String },
    primaryBtnLink: { type: String },
    secondaryBtnText: { type: String },
    secondaryBtnLink: { type: String },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const BrandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, unique: true },
    image: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const FAQSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const GlobalSettingsSchema = new mongoose.Schema({}, { timestamps: true, strict: false });

const User = mongoose.models.User || mongoose.model('User', UserSchema);
const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);
const Product = mongoose.models.Product || mongoose.model('Product', ProductSchema);
const Banner = mongoose.models.Banner || mongoose.model('Banner', BannerSchema);
const Brand = mongoose.models.Brand || mongoose.model('Brand', BrandSchema);
const FAQ = mongoose.models.FAQ || mongoose.model('FAQ', FAQSchema);
const GlobalSettings = mongoose.models.GlobalSettings || mongoose.model('GlobalSettings', GlobalSettingsSchema);

// 5 Concise Categories (1-2 words max)
const categoriesData = [
  {
    name: 'Sarees',
    slug: 'sarees',
    image: '/assets/images/cagetory/ArongCategory/200-8-D-aarong-wedding-dept-thumb-19-07-2025.webp',
  },
  {
    name: 'Kameez Tops',
    slug: 'kameez-tops',
    image: '/assets/images/cagetory/ArongCategory/D1-Women-Dp-Thumb-Summer26-02-07-2026-SM.webp',
  },
  {
    name: 'Mens Wear',
    slug: 'mens-wear',
    image: '/assets/images/cagetory/ArongCategory/D2-Men-Dp-Thumb-Summer26-02-07-2026-SM.webp',
  },
  {
    name: 'Jewelry',
    slug: 'jewelry',
    image: '/assets/images/cagetory/ArongCategory/d-jewellery-eid2-dept-thum-30-04-2026-sm.webp',
  },
  {
    name: 'Bags Shoes',
    slug: 'bags-shoes',
    image: '/assets/images/cagetory/handbag.b457671e.webp',
  },
];

// 30 Products (6 per category: 2 new, 2 featured, 2 flash => 10 New, 10 Featured, 10 Flash)
const productsData = [
  // Category 1: Sarees (6)
  {
    name: 'Emerald Green Dhakai Jamdani Saree',
    slug: 'emerald-green-dhakai-jamdani-saree',
    categorySlug: 'sarees',
    price: 6800,
    purchasePrice: 4900,
    sku: 'RF-SR-001',
    stock: 14,
    image: '/assets/images/products/arong/emerald-green-dhakai-jamdani-saree.webp',
    description: 'Handwoven emerald green Dhakai Jamdani saree crafted with intricate golden geometric motifs. Lightweight, breathable, and timeless for festive celebrations.',
    flag: 'new',
  },
  {
    name: 'Ivory Gold Bridal Jamdani Saree',
    slug: 'ivory-gold-bridal-jamdani-saree',
    categorySlug: 'sarees',
    price: 9500,
    purchasePrice: 7100,
    sku: 'RF-SR-002',
    stock: 9,
    image: '/assets/images/products/arong/ivory-gold-bridal-jamdani-saree.webp',
    description: 'Luxurious ivory and gold bridal Jamdani saree with delicate traditional weaving and a regal pallu finish, tailored for weddings and grand receptions.',
    flag: 'new',
  },
  {
    name: 'Crimson Red Benarasi Wedding Saree',
    slug: 'crimson-red-benarasi-wedding-saree',
    categorySlug: 'sarees',
    price: 11200,
    purchasePrice: 8400,
    sku: 'RF-SR-003',
    stock: 11,
    image: '/assets/images/products/arong/crimson-red-benarasi-wedding-saree.webp',
    description: 'Classic crimson red Benarasi silk wedding saree featuring rich zari borders and ornate floral brocade patterns for an unforgettable bridal look.',
    flag: 'featured',
  },
  {
    name: 'Deep Teal Katan Silk Saree',
    slug: 'deep-teal-katan-silk-saree',
    categorySlug: 'sarees',
    price: 5400,
    purchasePrice: 3900,
    sku: 'RF-SR-004',
    stock: 18,
    image: '/assets/images/products/arong/deep-teal-katan-silk-saree.webp',
    description: 'Graceful deep teal Katan silk saree with subtle shimmer and finely woven contrast border. Drapes effortlessly for evening parties and formal gatherings.',
    flag: 'featured',
  },
  {
    name: 'Pastel Pink Cotton Jamdani Saree',
    slug: 'pastel-pink-cotton-jamdani-saree',
    categorySlug: 'sarees',
    price: 3800,
    salePrice: 2990,
    discountRate: 21,
    purchasePrice: 2300,
    sku: 'RF-SR-005',
    stock: 22,
    image: '/assets/images/products/arong/pastel-pink-cotton-jamdani-saree.webp',
    description: 'Soft pastel pink cotton Jamdani saree designed for all-day comfort. Features airy handloom texture and delicate pastel embroidery.',
    flag: 'flash',
  },
  {
    name: 'Mustard Yellow Tangail Handloom Saree',
    slug: 'mustard-yellow-tangail-handloom-saree',
    categorySlug: 'sarees',
    price: 2900,
    salePrice: 2250,
    discountRate: 22,
    purchasePrice: 1700,
    sku: 'RF-SR-006',
    stock: 25,
    image: '/assets/images/products/arong/mustard-yellow-tangail-saree.webp',
    description: 'Vibrant mustard yellow Tangail handloom saree with traditional temple border. Ideal for daytime events, cultural festivals, and casual elegance.',
    flag: 'flash',
  },

  // Category 2: Kameez Tops (6)
  {
    name: 'Peach Embroidered Cotton Kameez Set',
    slug: 'peach-embroidered-cotton-kameez-set',
    categorySlug: 'kameez-tops',
    price: 3200,
    purchasePrice: 2250,
    sku: 'RF-KT-001',
    stock: 20,
    image: '/assets/images/products/arong/peach-embroidered-cotton-kameez-set.webp',
    description: 'Elegant peach three-piece cotton shalwar kameez set adorned with fine floral thread embroidery and a matching printed dupatta.',
    flag: 'new',
  },
  {
    name: 'Mint Green Block Printed Kameez Set',
    slug: 'mint-green-block-printed-kameez-set',
    categorySlug: 'kameez-tops',
    price: 2750,
    purchasePrice: 1900,
    sku: 'RF-KT-002',
    stock: 24,
    image: '/assets/images/products/arong/mint-green-block-printed-kameez-set.webp',
    description: 'Refreshing mint green hand-block printed kameez set made from breathable summer cotton. Comfortable tailoring for everyday office and casual wear.',
    flag: 'new',
  },
  {
    name: 'Charcoal Black Embroidered Fusion Top',
    slug: 'charcoal-black-embroidered-fusion-top',
    categorySlug: 'kameez-tops',
    price: 2150,
    purchasePrice: 1450,
    sku: 'RF-KT-003',
    stock: 28,
    image: '/assets/images/products/arong/taaga-charcoal-black-embroidered-top.webp',
    description: 'Modern charcoal black embroidered top blending ethnic craft with contemporary silhouette. Pairs effortlessly with denim, palazzos, or fitted trousers.',
    flag: 'featured',
  },
  {
    name: 'Pastel Pink Peplum Tunic',
    slug: 'pastel-pink-peplum-tunic',
    categorySlug: 'kameez-tops',
    price: 1950,
    purchasePrice: 1300,
    sku: 'RF-KT-004',
    stock: 26,
    image: '/assets/images/products/arong/taaga-pastel-pink-peplum-tunic.webp',
    description: 'Chic pastel pink peplum tunic with soft flare hem and breathable woven cotton fabric, crafted for effortless daytime style.',
    flag: 'featured',
  },
  {
    name: 'Rust Orange Tie-Dye Shalwar Kameez',
    slug: 'rust-orange-tie-dye-shalwar-kameez',
    categorySlug: 'kameez-tops',
    price: 3400,
    salePrice: 2650,
    discountRate: 22,
    purchasePrice: 2000,
    sku: 'RF-KT-005',
    stock: 19,
    image: '/assets/images/products/arong/rust-orange-tiedye-shalwar-kameez.webp',
    description: 'Artisanal rust orange tie-dye shalwar kameez crafted in soft cotton voile with coordinated shalwar and lightweight scarf.',
    flag: 'flash',
  },
  {
    name: 'Terracotta Boho Ethnic Dress',
    slug: 'terracotta-boho-ethnic-dress',
    categorySlug: 'kameez-tops',
    price: 2600,
    salePrice: 1990,
    discountRate: 23,
    purchasePrice: 1500,
    sku: 'RF-KT-006',
    stock: 21,
    image: '/assets/images/products/arong/taaga-terracotta-boho-dress.webp',
    description: 'Flowy terracotta boho-inspired dress with artisanal stitch detailing and relaxed drape, perfect for casual outings and weekend brunches.',
    flag: 'flash',
  },

  // Category 3: Mens Wear (6)
  {
    name: 'Burgundy Pure Silk Festive Panjabi',
    slug: 'burgundy-pure-silk-festive-panjabi',
    categorySlug: 'mens-wear',
    price: 4500,
    purchasePrice: 3200,
    sku: 'RF-MW-001',
    stock: 16,
    image: '/assets/images/products/arong/burgundy-pure-silk-panjabi.webp',
    description: 'Regal burgundy pure silk Panjabi with subtle mandarin collar embroidery and tailored slim fit for Eid, weddings, and festive evenings.',
    flag: 'new',
  },
  {
    name: 'Ivory White Jamdani Silk Panjabi',
    slug: 'ivory-white-jamdani-silk-panjabi',
    categorySlug: 'mens-wear',
    price: 5200,
    purchasePrice: 3800,
    sku: 'RF-MW-002',
    stock: 12,
    image: '/assets/images/products/arong/ivory-white-jamdani-weave-silk-panjabi.webp',
    description: 'Refined ivory white Jamdani weave silk Panjabi featuring delicate tonal motifs and premium mother-of-pearl buttons.',
    flag: 'new',
  },
  {
    name: 'Deep Navy Zardozi Silk Panjabi',
    slug: 'deep-navy-zardozi-silk-panjabi',
    categorySlug: 'mens-wear',
    price: 4950,
    purchasePrice: 3600,
    sku: 'RF-MW-003',
    stock: 15,
    image: '/assets/images/products/arong/deep-navy-silk-panjabi-silver-zardozi.webp',
    description: 'Rich deep navy silk Panjabi highlighted with silver zardozi craftsmanship along the placket and cuffs for a distinguished festive presence.',
    flag: 'featured',
  },
  {
    name: 'Classic Blue Oxford Dress Shirt',
    slug: 'classic-blue-oxford-dress-shirt',
    categorySlug: 'mens-wear',
    price: 1850,
    purchasePrice: 1250,
    sku: 'RF-MW-004',
    stock: 30,
    image: '/assets/images/products/gentsfashion/classic-blue-oxford-shirt.webp',
    description: 'Crisp classic blue Oxford cotton shirt with structured collar and comfortable tailored fit for office and smart-casual wear.',
    flag: 'featured',
  },
  {
    name: 'Emerald Green Handloom Panjabi',
    slug: 'emerald-green-handloom-panjabi',
    categorySlug: 'mens-wear',
    price: 2800,
    salePrice: 2150,
    discountRate: 23,
    purchasePrice: 1650,
    sku: 'RF-MW-005',
    stock: 22,
    image: '/assets/images/products/arong/emerald-green-handloom-panjabi.webp',
    description: 'Breathable emerald green handloom cotton Panjabi designed for warm weather comfort with minimalist collar detailing.',
    flag: 'flash',
  },
  {
    name: 'Charcoal Grey Premium Pique Polo',
    slug: 'charcoal-grey-premium-pique-polo',
    categorySlug: 'mens-wear',
    price: 1450,
    salePrice: 1090,
    discountRate: 25,
    purchasePrice: 820,
    sku: 'RF-MW-006',
    stock: 35,
    image: '/assets/images/products/gentsfashion/charcoal-grey-premium-polo.webp',
    description: 'Soft combed-cotton pique polo shirt in charcoal grey with ribbed collar and cuffs for durable everyday comfort.',
    flag: 'flash',
  },

  // Category 4: Jewelry (6)
  {
    name: 'Three-Layer Pearl Bridal Choker',
    slug: 'three-layer-pearl-bridal-choker',
    categorySlug: 'jewelry',
    price: 2450,
    purchasePrice: 1650,
    sku: 'RF-JW-001',
    stock: 18,
    image: '/assets/images/products/arong/threelayer-pearl-choker.webp',
    description: 'Timeless three-layer freshwater-style pearl choker necklace with antique gold clasp, designed to elevate sarees and bridal ensembles.',
    flag: 'new',
  },
  {
    name: 'Pearl & Emerald Beaded Necklace',
    slug: 'pearl-emerald-beaded-necklace',
    categorySlug: 'jewelry',
    price: 1950,
    purchasePrice: 1300,
    sku: 'RF-JW-002',
    stock: 22,
    image: '/assets/images/products/arong/pearl-emerald-beaded-necklace.webp',
    description: 'Hand-strung pearl and emerald-toned beaded necklace offering a refined festive accent for traditional and fusion attire.',
    flag: 'new',
  },
  {
    name: 'Brass Matte Finish Collar Necklace',
    slug: 'brass-matte-finish-collar-necklace',
    categorySlug: 'jewelry',
    price: 1750,
    purchasePrice: 1150,
    sku: 'RF-JW-003',
    stock: 20,
    image: '/assets/images/products/arong/brass-matte-finish-collar-necklace.webp',
    description: 'Artisanal handcrafted brass collar necklace in warm matte gold finish with contemporary sculptural detailing.',
    flag: 'featured',
  },
  {
    name: 'Oxidized Silver Ethnic Choker',
    slug: 'oxidized-silver-ethnic-choker',
    categorySlug: 'jewelry',
    price: 1350,
    purchasePrice: 880,
    sku: 'RF-JW-004',
    stock: 27,
    image: '/assets/images/products/arong/oxidized-silver-ethnic-choker.webp',
    description: 'Statement oxidized silver ethnic choker featuring traditional filigree work and adjustable chain closure.',
    flag: 'featured',
  },
  {
    name: 'Baroque Pearl Statement Pendant',
    slug: 'baroque-pearl-statement-pendant',
    categorySlug: 'jewelry',
    price: 1650,
    salePrice: 1250,
    discountRate: 24,
    purchasePrice: 920,
    sku: 'RF-JW-005',
    stock: 24,
    image: '/assets/images/products/arong/baroque-pearl-statement-pendant.webp',
    description: 'Delicate gold-toned chain paired with a lustrous baroque pearl statement pendant for effortless everyday elegance.',
    flag: 'flash',
  },
  {
    name: 'Pink Pearl & Gold Bead Necklace',
    slug: 'pink-pearl-gold-bead-necklace',
    categorySlug: 'jewelry',
    price: 1850,
    salePrice: 1390,
    discountRate: 25,
    purchasePrice: 1020,
    sku: 'RF-JW-006',
    stock: 21,
    image: '/assets/images/products/arong/pink-pearl-gold-bead-necklace.webp',
    description: 'Feminine pastel pink pearl necklace accented with fine gold beads, ideal for gifting and festive wear.',
    flag: 'flash',
  },

  // Category 5: Bags Shoes (6)
  {
    name: 'Black Leather Everyday Tote Bag',
    slug: 'black-leather-everyday-tote-bag',
    categorySlug: 'bags-shoes',
    price: 3600,
    purchasePrice: 2500,
    sku: 'RF-BS-001',
    stock: 16,
    image: '/assets/images/products/arong/black-leather-everyday-tote.webp',
    description: 'Spacious structured black leather tote bag with reinforced handles and zippered inner compartments for work and travel.',
    flag: 'new',
  },
  {
    name: 'Metallic Gold Party Clutch',
    slug: 'metallic-gold-party-clutch',
    categorySlug: 'bags-shoes',
    price: 2200,
    purchasePrice: 1500,
    sku: 'RF-BS-002',
    stock: 20,
    image: '/assets/images/products/arong/metallic-gold-party-clutch.webp',
    description: 'Glamorous metallic gold party clutch with detachable chain strap and sleek clasp closure for weddings and evening events.',
    flag: 'new',
  },
  {
    name: 'Embroidered Red Velvet Bridal Clutch',
    slug: 'embroidered-red-velvet-bridal-clutch',
    categorySlug: 'bags-shoes',
    price: 2400,
    purchasePrice: 1650,
    sku: 'RF-BS-003',
    stock: 17,
    image: '/assets/images/products/arong/embroidered-red-velvet-clutch.webp',
    description: 'Rich red velvet bridal clutch intricately embroidered with golden thread, perfectly complementing festive and bridal attire.',
    flag: 'featured',
  },
  {
    name: 'Sage Green Block Heel Sandals',
    slug: 'sage-green-block-heel-sandals',
    categorySlug: 'bags-shoes',
    price: 2450,
    purchasePrice: 1700,
    sku: 'RF-BS-004',
    stock: 23,
    image: '/assets/images/products/arong/sage-green-block-heel-sandals.webp',
    description: 'Comfortable sage green block heel sandals with cushioned footbed and minimalist straps for all-day festive wear.',
    flag: 'featured',
  },
  {
    name: 'Embellished Festive Kolhapuri Sandals',
    slug: 'embellished-festive-kolhapuri-sandals',
    categorySlug: 'bags-shoes',
    price: 1950,
    salePrice: 1490,
    discountRate: 24,
    purchasePrice: 1120,
    sku: 'RF-BS-005',
    stock: 25,
    image: '/assets/images/products/arong/embellished-festive-kolhapuri-sandals.webp',
    description: 'Handcrafted embellished Kolhapuri flat sandals combining traditional ethnic charm with durable anti-slip soles.',
    flag: 'flash',
  },
  {
    name: 'Black Leather Classic Nagra Sandals',
    slug: 'black-leather-classic-nagra-sandals',
    categorySlug: 'bags-shoes',
    price: 2300,
    salePrice: 1790,
    discountRate: 22,
    purchasePrice: 1350,
    sku: 'RF-BS-006',
    stock: 20,
    image: '/assets/images/products/arong/black-leather-nagra-sandals.webp',
    description: 'Classic handcrafted black leather Nagra shoes for men, designed to pair seamlessly with festive silk and cotton Panjabis.',
    flag: 'flash',
  },
];

const bannersData = [
  {
    title: 'Riya Fashion Festive Heritage Collection',
    image: '/assets/images/Banner/banner-festive-heritage.webp',
    link: '/shop?filter=featured',
    primaryBtnText: 'Shop Collection',
    primaryBtnLink: '/shop?filter=featured',
    order: 1,
    isActive: true,
  },
  {
    title: 'Summer Handloom & Ethnic Edit',
    image: '/assets/images/Banner/banner-summer-handloom.webp',
    link: '/shop?category=sarees',
    primaryBtnText: 'Explore Sarees',
    primaryBtnLink: '/shop?category=sarees',
    order: 2,
    isActive: true,
  },
  {
    title: 'Royal Silk Panjabi Collection',
    image: '/assets/images/Banner/banner-mens-royal-panjabi.webp',
    link: '/shop?category=mens-wear',
    primaryBtnText: 'Shop Mens Wear',
    primaryBtnLink: '/shop?category=mens-wear',
    order: 3,
    isActive: true,
  },
  {
    title: 'Bridal & Wedding Splendor',
    image: '/assets/images/Banner/banner-wedding-splendor.webp',
    link: '/shop?category=jewelry',
    primaryBtnText: 'Explore Bridal',
    primaryBtnLink: '/shop?category=jewelry',
    order: 4,
    isActive: true,
  },
];

const brandsData = [
  { name: 'Riya Signature', slug: 'riya-signature', image: '/assets/images/cagetory/ArongCategory/200-8-D-aarong-wedding-dept-thumb-19-07-2025.webp' },
  { name: 'Riya Heritage', slug: 'riya-heritage', image: '/assets/images/cagetory/ArongCategory/D1-Women-Dp-Thumb-Summer26-02-07-2026-SM.webp' },
  { name: 'Riya Mens', slug: 'riya-mens', image: '/assets/images/cagetory/ArongCategory/D2-Men-Dp-Thumb-Summer26-02-07-2026-SM.webp' },
  { name: 'Dhakai Loom', slug: 'dhakai-loom', image: '/assets/images/products/arong/emerald-green-dhakai-jamdani-saree.webp' },
  { name: 'Riya Jewels', slug: 'riya-jewels', image: '/assets/images/cagetory/ArongCategory/d-jewellery-eid2-dept-thum-30-04-2026-sm.webp' },
  { name: 'Artisan Craft', slug: 'artisan-craft', image: '/assets/images/cagetory/handbag.b457671e.webp' },
];

const faqsData = [
  {
    question: 'Do you deliver all over Bangladesh?',
    answer: 'Yes! Riya Fashion delivers nationwide across Bangladesh. Inside Dhaka delivery takes 24–48 hours (৳70) and outside Dhaka takes 2–4 working days (৳120).',
    order: 1,
  },
  {
    question: 'What payment methods does Riya Fashion accept?',
    answer: 'We offer nationwide Cash on Delivery (COD) so you can inspect your parcel before paying, as well as bKash, Nagad, and Rocket digital payments.',
    order: 2,
  },
  {
    question: 'Can I exchange a size or return a defective product?',
    answer: 'Yes, if you receive a damaged, wrong, or ill-fitting item, please contact us on WhatsApp (01621968552) within 48 hours of delivery for a hassle-free exchange or return.',
    order: 3,
  },
  {
    question: 'Are your Jamdani sarees and Panjabis authentic handloom quality?',
    answer: 'Every saree, kameez, and Panjabi at Riya Fashion goes through strict quality checks to ensure authentic fabric feel, neat stitching, and true-to-photo colors.',
    order: 4,
  },
  {
    question: 'How can I track my order after placing it?',
    answer: 'Once your order is confirmed and handed over to our courier partner, you will receive a tracking update and can also check your order status directly via our Order Tracking page or WhatsApp support (01621968552).',
    order: 5,
  },
];

async function run() {
  const logoUrl = await uploadLogoToR2();

  console.log('Connecting to Riya Fashion MongoDB...');
  await mongoose.connect(mongodbUri);
  console.log('Connected!');

  // 1. Seed Super Admin & Client Admin (NEVER remove super_admin)
  await User.updateOne(
    { email: 'imranshuvo101@gmail.com' },
    {
      $set: { name: 'Imran Shuvo', email: 'imranshuvo101@gmail.com', role: 'super_admin' },
    },
    { upsert: true }
  );
  await User.updateOne(
    { email: 'iyasinsordar@gmail.com' },
    {
      $set: {
        name: 'Iyasinsordar',
        email: 'iyasinsordar@gmail.com',
        phone: '01621968552',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'Riya Fashion',
    ...(logoUrl ? { logoUrl } : {}),
    contact: {
      phone: '01621968552',
      email: 'iyasinsordar@gmail.com',
      address: 'Dhaka, Bangladesh',
    },
    socialLinks: {
      whatsapp: '8801621968552',
      facebook: 'https://www.facebook.com/profile.php?id=61594654394552',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to Riya Fashion — Premium Sarees, Ethnic Wear, Mens Panjabi, Jewelry & Accessories! Nationwide Cash on Delivery Available.',
    footerDescription: 'Riya Fashion brings you timeless Bangladeshi ethnic wear, handloom Jamdani & Benarasi sarees, elegant kameez sets, royal Panjabis, and curated jewelry & accessories delivered across Bangladesh.',
    metaTitle: 'Riya Fashion | Premium Ethnic & Modern Fashion Store in Bangladesh',
    metaDescription: 'Shop authentic Jamdani & Benarasi sarees, embroidered kameez, silk Panjabis, statement jewelry, and leather bags & footwear at Riya Fashion. Fast nationwide delivery with Cash on Delivery.',
    deliveryChargeInsideDhaka: 70,
    deliveryChargeOutsideDhaka: 120,
    freeDeliveryThreshold: 2500,
    uiTemplates: {
      layout: 'v1',
      navbar: 'aarong',
      hero: 'aarong',
      categories: 'v1',
      productCard: 'v3',
      productDetail: 'v1',
      blogDetail: 'v1',
      shopListing: 'v1',
      blogListing: 'v1',
      footer: 'v1',
      theme: 'default',
      logoFont: 'geist',
      bodyFont: 'geist',
      logoShape: 'rounded',
    },
    superAdminNote: envContent,
  };

  const existingSettings = await GlobalSettings.findOne();
  if (existingSettings) {
    await GlobalSettings.updateOne({ _id: existingSettings._id }, { $set: settingsPayload });
  } else {
    await GlobalSettings.create(settingsPayload);
  }
  console.log('Seeded GlobalSettings.');

  // 3. Seed 5 Categories (replace any stale categories)
  await Category.deleteMany({});
  const categoryMap = {};
  for (const cat of categoriesData) {
    const doc = await Category.create({
      name: cat.name,
      slug: cat.slug,
      image: cat.image,
      isActive: true,
    });
    categoryMap[cat.slug] = doc._id;
  }
  console.log('Seeded 5 categories.');

  // 4. Seed 30 Products (replace any stale products)
  await Product.deleteMany({});
  for (const p of productsData) {
    const catId = categoryMap[p.categorySlug];
    await Product.create({
      name: p.name,
      slug: p.slug,
      description: p.description,
      price: p.price,
      salePrice: p.salePrice,
      purchasePrice: p.purchasePrice,
      discountRate: p.discountRate,
      sku: p.sku,
      stock: p.stock,
      categories: catId ? [catId] : [],
      images: [p.image],
      tags: ['riya-fashion', p.categorySlug, 'fashion'],
      isNewArrival: p.flag === 'new',
      isFeatured: p.flag === 'featured',
      isFlashSale: p.flag === 'flash',
      isPublished: true,
    });
  }
  console.log('Seeded 30 products (10 New Arrival, 10 Featured, 10 Flash Sale).');

  // 5. Seed Banners
  await Banner.deleteMany({});
  await Banner.insertMany(bannersData);
  console.log('Seeded 4 fashion banners.');

  // 6. Seed Brands
  await Brand.deleteMany({});
  for (const b of brandsData) {
    await Brand.create({ name: b.name, slug: b.slug, image: b.image, isActive: true });
  }
  console.log('Seeded 6 brands.');

  // 7. Seed FAQs
  await FAQ.deleteMany({});
  await FAQ.insertMany(faqsData);
  console.log('Seeded 5 FAQs.');

  // 8. Verification counts
  const [uCount, cCount, pCount, pNew, pFeat, pFlash, bCount, brCount, fCount] = await Promise.all([
    User.countDocuments(),
    Category.countDocuments(),
    Product.countDocuments(),
    Product.countDocuments({ isNewArrival: true }),
    Product.countDocuments({ isFeatured: true }),
    Product.countDocuments({ isFlashSale: true }),
    Banner.countDocuments(),
    Brand.countDocuments(),
    FAQ.countDocuments(),
  ]);

  console.log('\n=== VERIFICATION SUMMARY ===');
  console.log({
    users: uCount,
    categories: cCount,
    products: pCount,
    newArrivals: pNew,
    featured: pFeat,
    flashSale: pFlash,
    banners: bCount,
    brands: brCount,
    faqs: fCount,
    logoUrl,
  });

  await mongoose.disconnect();
  console.log('Riya Fashion seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
