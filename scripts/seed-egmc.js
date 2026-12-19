const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const envPath = path.join(__dirname, '../.env.egmc-jiapixel');
const envContent = fs.readFileSync(envPath, 'utf8');

function getEnv(key) {
  const m = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m && m[1] ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

const mongodbUri = getEnv('MONGODB_URI');
if (!mongodbUri) {
  throw new Error('MONGODB_URI not found in .env.egmc-jiapixel');
}

async function uploadLogoToR2() {
  const logoLocalPath = 'C:/Users/IMRAN/Downloads/117daed1-cabd-4fe5-9438-b4b629308e6a.jpg';
  if (!fs.existsSync(logoLocalPath)) {
    console.warn('Local logo file not found, skipping R2 upload.');
    return '';
  }

  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${getEnv('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: getEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: getEnv('R2_SECRET_ACCESS_KEY'),
    },
  });

  const key = 'egmc/logo.jpg';
  await s3.send(
    new PutObjectCommand({
      Bucket: getEnv('R2_BUCKET_NAME'),
      Key: key,
      Body: fs.readFileSync(logoLocalPath),
      ContentType: 'image/jpeg',
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  const url = `${getEnv('NEXT_PUBLIC_R2_PUBLIC_URL').replace(/\/$/, '')}/${key}`;
  console.log('Uploaded EGMC logo to R2:', url);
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
    numReviews: { type: Number, default: 15 },
    views: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const BannerSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    image: { type: String, required: true },
    link: { type: String },
    primaryBtnText: { type: String },
    primaryBtnLink: { type: String },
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

// 5 Concise Categories (1-2 words max) covering Fashion, Food, and Health
const categoriesData = [
  {
    name: 'Mens Fashion',
    slug: 'mens-fashion',
    image: '/assets/images/cagetory/mens_clothing.350a3497.webp',
  },
  {
    name: 'Womens Wear',
    slug: 'womens-wear',
    image: '/assets/images/cagetory/fashion_dresses.webp',
  },
  {
    name: 'Organic Food',
    slug: 'organic-food',
    image: '/assets/images/cagetory/organic_honey_category_1778344034194.webp',
  },
  {
    name: 'Herbal Wellness',
    slug: 'herbal-wellness',
    image: '/assets/images/cagetory/herbal_medicine_category_1778344082037.webp',
  },
  {
    name: 'Health Care',
    slug: 'health-care',
    image: '/assets/images/cagetory/personal_wellness.webp',
  },
];

// 30 Products (6 per category: 2 new, 2 featured, 2 flash => 10 New, 10 Featured, 10 Flash)
const productsData = [
  // Category 1: Mens Fashion (6)
  {
    name: 'Classic Blue Oxford Dress Shirt',
    slug: 'egmc-classic-blue-oxford-dress-shirt',
    categorySlug: 'mens-fashion',
    price: 1850,
    purchasePrice: 1250,
    sku: 'EGMC-MF-001',
    stock: 28,
    image: '/assets/images/products/gentsfashion/classic-blue-oxford-shirt.webp',
    description: 'Tailored classic blue Oxford cotton shirt built for office elegance and smart-casual comfort. Breathable weave with durable stitched cuffs.',
    flag: 'new',
  },
  {
    name: 'Black Casual Linen Shirt',
    slug: 'egmc-black-casual-linen-shirt',
    categorySlug: 'mens-fashion',
    price: 1950,
    purchasePrice: 1320,
    sku: 'EGMC-MF-002',
    stock: 22,
    image: '/assets/images/products/gentsfashion/black-casual-linen-shirt.webp',
    description: 'Lightweight jet-black breathable linen shirt offering relaxed fit and effortless all-season style.',
    flag: 'new',
  },
  {
    name: 'Burgundy Pure Silk Festive Panjabi',
    slug: 'egmc-burgundy-pure-silk-panjabi',
    categorySlug: 'mens-fashion',
    price: 4200,
    purchasePrice: 3000,
    sku: 'EGMC-MF-003',
    stock: 15,
    image: '/assets/images/products/arong/burgundy-pure-silk-panjabi.webp',
    description: 'Rich burgundy silk Panjabi with refined mandarin collar detailing, ideal for Eid, family celebrations, and formal evenings.',
    flag: 'featured',
  },
  {
    name: 'Slim-Fit Khaki Stretch Chinos',
    slug: 'egmc-slim-fit-khaki-chinos',
    categorySlug: 'mens-fashion',
    price: 1750,
    purchasePrice: 1180,
    sku: 'EGMC-MF-004',
    stock: 30,
    image: '/assets/images/products/gentsfashion/slim-fit-khaki-chinos.webp',
    description: 'Comfortable stretch-cotton khaki chino trousers featuring a modern slim fit, reinforced pockets, and all-day flexibility.',
    flag: 'featured',
  },
  {
    name: 'Charcoal Grey Premium Pique Polo',
    slug: 'egmc-charcoal-grey-pique-polo',
    categorySlug: 'mens-fashion',
    price: 1450,
    salePrice: 1090,
    discountRate: 25,
    purchasePrice: 820,
    sku: 'EGMC-MF-005',
    stock: 35,
    image: '/assets/images/products/gentsfashion/charcoal-grey-premium-polo.webp',
    description: 'Soft combed-cotton pique polo shirt in charcoal grey with structured collar and breathable knit fabric.',
    flag: 'flash',
  },
  {
    name: 'Dark Blue Indigo Denim Jeans',
    slug: 'egmc-dark-blue-indigo-jeans',
    categorySlug: 'mens-fashion',
    price: 2200,
    salePrice: 1690,
    discountRate: 23,
    purchasePrice: 1280,
    sku: 'EGMC-MF-006',
    stock: 26,
    image: '/assets/images/products/gentsfashion/dark-blue-indigo-jeans.webp',
    description: 'Classic dark indigo denim jeans crafted with subtle stretch for everyday durability and clean silhouette.',
    flag: 'flash',
  },

  // Category 2: Womens Wear (6)
  {
    name: 'Peach Embroidered Cotton Kameez Set',
    slug: 'egmc-peach-embroidered-kameez-set',
    categorySlug: 'womens-wear',
    price: 3150,
    purchasePrice: 2200,
    sku: 'EGMC-WW-001',
    stock: 19,
    image: '/assets/images/products/arong/peach-embroidered-cotton-kameez-set.webp',
    description: 'Graceful peach three-piece cotton shalwar kameez featuring fine floral embroidery and a soft coordinated dupatta.',
    flag: 'new',
  },
  {
    name: 'Mint Green Block Printed Kameez',
    slug: 'egmc-mint-green-block-printed-kameez',
    categorySlug: 'womens-wear',
    price: 2650,
    purchasePrice: 1850,
    sku: 'EGMC-WW-002',
    stock: 24,
    image: '/assets/images/products/arong/mint-green-block-printed-kameez-set.webp',
    description: 'Airy mint green hand-block printed cotton kameez set tailored for daily comfort and fresh summer styling.',
    flag: 'new',
  },
  {
    name: 'Emerald Green Dhakai Jamdani Saree',
    slug: 'egmc-emerald-green-jamdani-saree',
    categorySlug: 'womens-wear',
    price: 6500,
    purchasePrice: 4700,
    sku: 'EGMC-WW-003',
    stock: 12,
    image: '/assets/images/products/arong/emerald-green-dhakai-jamdani-saree.webp',
    description: 'Traditional handwoven emerald green Dhakai Jamdani saree adorned with golden motifs for festive occasions.',
    flag: 'featured',
  },
  {
    name: 'Charcoal Black Embroidered Fusion Top',
    slug: 'egmc-charcoal-black-fusion-top',
    categorySlug: 'womens-wear',
    price: 2050,
    purchasePrice: 1400,
    sku: 'EGMC-WW-004',
    stock: 27,
    image: '/assets/images/products/arong/taaga-charcoal-black-embroidered-top.webp',
    description: 'Contemporary charcoal black embroidered top blending artisanal craft with modern everyday wearability.',
    flag: 'featured',
  },
  {
    name: 'Pastel Pink Cotton Jamdani Saree',
    slug: 'egmc-pastel-pink-jamdani-saree',
    categorySlug: 'womens-wear',
    price: 3700,
    salePrice: 2890,
    discountRate: 22,
    purchasePrice: 2200,
    sku: 'EGMC-WW-005',
    stock: 18,
    image: '/assets/images/products/arong/pastel-pink-cotton-jamdani-saree.webp',
    description: 'Soft pastel pink cotton Jamdani saree offering breathable elegance for daytime events and family gatherings.',
    flag: 'flash',
  },
  {
    name: 'Terracotta Boho Ethnic Dress',
    slug: 'egmc-terracotta-boho-dress',
    categorySlug: 'womens-wear',
    price: 2550,
    salePrice: 1950,
    discountRate: 24,
    purchasePrice: 1480,
    sku: 'EGMC-WW-006',
    stock: 21,
    image: '/assets/images/products/arong/taaga-terracotta-boho-dress.webp',
    description: 'Flowy terracotta boho-style cotton dress with subtle stitch accents and relaxed flattering drape.',
    flag: 'flash',
  },

  // Category 3: Organic Food (6)
  {
    name: 'Pure Black Seed Flower Honey (500g)',
    slug: 'egmc-black-seed-flower-honey',
    categorySlug: 'organic-food',
    price: 1150,
    purchasePrice: 820,
    sku: 'EGMC-OF-001',
    stock: 40,
    image: '/assets/images/products/organic food/black_seed_honey_img_1778345423989.webp',
    description: '100% raw, unfiltered Kalojira (black seed) flower honey harvested directly from natural apiaries. Rich in antioxidants and natural immunity support.',
    flag: 'new',
  },
  {
    name: 'Extra Virgin Cold-Pressed Olive Oil',
    slug: 'egmc-extra-virgin-olive-oil',
    categorySlug: 'organic-food',
    price: 1450,
    purchasePrice: 1050,
    sku: 'EGMC-OF-002',
    stock: 32,
    image: '/assets/images/products/organic food/Extra Virgin Olive Oil.webp',
    description: 'First cold-pressed extra virgin olive oil with rich natural aroma and heart-healthy polyphenols for cooking and salads.',
    flag: 'new',
  },
  {
    name: 'California Shelled Almonds (500g)',
    slug: 'egmc-california-shelled-almonds',
    categorySlug: 'organic-food',
    price: 980,
    purchasePrice: 710,
    sku: 'EGMC-OF-003',
    stock: 45,
    image: '/assets/images/products/organic food/California Shelled Almonds.webp',
    description: 'Crunchy, raw premium California almonds packed with protein, vitamin E, and healthy fats for daily nutrition.',
    flag: 'featured',
  },
  {
    name: 'Organic Apple Cider Vinegar (With Mother)',
    slug: 'egmc-organic-apple-cider-vinegar',
    categorySlug: 'organic-food',
    price: 890,
    purchasePrice: 620,
    sku: 'EGMC-OF-004',
    stock: 38,
    image: '/assets/images/products/organic food/Apple Cider Vinegar (Mother).webp',
    description: 'Unfiltered, unpasteurized organic apple cider vinegar containing live Mother enzymes to aid digestion and metabolism.',
    flag: 'featured',
  },
  {
    name: 'Natural Litchi Flower Honey (500g)',
    slug: 'egmc-litchi-flower-honey',
    categorySlug: 'organic-food',
    price: 850,
    salePrice: 680,
    discountRate: 20,
    purchasePrice: 510,
    sku: 'EGMC-OF-005',
    stock: 50,
    image: '/assets/images/products/organic food/litchi_flower_honey_img_1778345442933.webp',
    description: 'Light, floral, and naturally sweet pure litchi blossom honey with zero added sugar or preservatives.',
    flag: 'flash',
  },
  {
    name: 'Mixed Dry Fruits & Berries Pack',
    slug: 'egmc-mixed-dry-fruits-berries',
    categorySlug: 'organic-food',
    price: 1250,
    salePrice: 990,
    discountRate: 21,
    purchasePrice: 740,
    sku: 'EGMC-OF-006',
    stock: 36,
    image: '/assets/images/products/organic food/Mixed Dry Fruits & Berries.webp',
    description: 'Nutritious gourmet blend of almonds, cashews, raisins, dried cranberries, and walnuts for healthy everyday snacking.',
    flag: 'flash',
  },

  // Category 4: Herbal Wellness (6)
  {
    name: 'Organic Ashwagandha Root Powder',
    slug: 'egmc-organic-ashwagandha-powder',
    categorySlug: 'herbal-wellness',
    price: 750,
    purchasePrice: 510,
    sku: 'EGMC-HW-001',
    stock: 42,
    image: '/assets/images/products/ayurbedic/organic_ashwagandha_powder.webp',
    description: 'Pure finely milled organic Ashwagandha root powder that supports stress relief, vitality, and restful sleep naturally.',
    flag: 'new',
  },
  {
    name: 'Pure Moringa Leaf Superfood Powder',
    slug: 'egmc-moringa-leaf-powder',
    categorySlug: 'herbal-wellness',
    price: 580,
    purchasePrice: 390,
    sku: 'EGMC-HW-002',
    stock: 48,
    image: '/assets/images/products/ayurbedic/moringa_leaf_powder.webp',
    description: 'Shade-dried organic Moringa leaf powder rich in plant protein, iron, calcium, and essential daily micronutrients.',
    flag: 'new',
  },
  {
    name: 'Cold-Pressed Kalonji Black Seed Oil',
    slug: 'egmc-kalonji-black-seed-oil',
    categorySlug: 'herbal-wellness',
    price: 690,
    purchasePrice: 460,
    sku: 'EGMC-HW-003',
    stock: 35,
    image: '/assets/images/products/ayurbedic/kalonji_black_seed_oil.webp',
    description: '100% pure cold-pressed black seed (Nigella sativa) oil supporting immune balance, hair health, and daily wellness.',
    flag: 'featured',
  },
  {
    name: 'Organic Spirulina Wellness Capsules',
    slug: 'egmc-organic-spirulina-capsules',
    categorySlug: 'herbal-wellness',
    price: 920,
    purchasePrice: 640,
    sku: 'EGMC-HW-004',
    stock: 30,
    image: '/assets/images/products/ayurbedic/organic_spirulina_capsules.webp',
    description: 'Nutrient-dense organic spirulina capsules packed with natural antioxidants, B-vitamins, and clean plant energy.',
    flag: 'featured',
  },
  {
    name: 'Premium Herbal Chyawanprash (500g)',
    slug: 'egmc-premium-chyawanprash',
    categorySlug: 'herbal-wellness',
    price: 780,
    salePrice: 620,
    discountRate: 21,
    purchasePrice: 450,
    sku: 'EGMC-HW-005',
    stock: 40,
    image: '/assets/images/products/ayurbedic/premium_chyawanprash.webp',
    description: 'Traditional rejuvenating herbal formula made with fresh Amla, honey, and 35+ Ayurvedic herbs for year-round family immunity.',
    flag: 'flash',
  },
  {
    name: 'Detox Herbal Kahwa Green Tea',
    slug: 'egmc-detox-kahwa-tea',
    categorySlug: 'herbal-wellness',
    price: 550,
    salePrice: 430,
    discountRate: 22,
    purchasePrice: 310,
    sku: 'EGMC-HW-006',
    stock: 46,
    image: '/assets/images/products/ayurbedic/detox_kahwa_tea.webp',
    description: 'Aromatic spiced detox Kahwa herbal green tea infused with cardamom, cinnamon, and ginger for digestion and metabolism.',
    flag: 'flash',
  },

  // Category 5: Health Care (6)
  {
    name: 'Digital Blood Pressure Monitor',
    slug: 'egmc-digital-blood-pressure-monitor',
    categorySlug: 'health-care',
    price: 2650,
    purchasePrice: 1950,
    sku: 'EGMC-HC-001',
    stock: 20,
    image: '/assets/images/products/medicin and medical device/Digital Blood Pressure Monitor.webp',
    description: 'Clinically accurate automatic upper-arm digital blood pressure monitor with large LCD display and memory tracking for home care.',
    flag: 'new',
  },
  {
    name: 'Effervescent Vitamin C Immunity Tube',
    slug: 'egmc-effervescent-vitamin-c',
    categorySlug: 'health-care',
    price: 480,
    purchasePrice: 320,
    sku: 'EGMC-HC-002',
    stock: 60,
    image: '/assets/images/products/medicin and medical device/Effervescent Vitamin C Tube.webp',
    description: 'Fast-absorbing refreshing orange effervescent Vitamin C + Zinc tablets supporting daily immune defense and skin radiance.',
    flag: 'new',
  },
  {
    name: 'Digestive Pure Aloe Vera Juice (1L)',
    slug: 'egmc-digestive-aloe-vera-juice',
    categorySlug: 'health-care',
    price: 650,
    purchasePrice: 440,
    sku: 'EGMC-HC-003',
    stock: 34,
    image: '/assets/images/products/organic food/Digestive Aloe Vera Juice.webp',
    description: 'Pure inner-leaf aloe vera wellness juice designed to soothe digestion, boost hydration, and support natural gut health.',
    flag: 'featured',
  },
  {
    name: 'Bhringraj & Amla Herbal Hair Oil',
    slug: 'egmc-bhringraj-amla-hair-oil',
    categorySlug: 'health-care',
    price: 590,
    purchasePrice: 390,
    sku: 'EGMC-HC-004',
    stock: 44,
    image: '/assets/images/products/ayurbedic/bhringraj_amla_hair_oil.webp',
    description: 'Nourishing Ayurvedic Bhringraj and Amla hair oil formulated to strengthen roots, reduce hair fall, and promote natural shine.',
    flag: 'featured',
  },
  {
    name: 'Neem & Turmeric Purifying Face Wash',
    slug: 'egmc-neem-turmeric-face-wash',
    categorySlug: 'health-care',
    price: 420,
    salePrice: 330,
    discountRate: 21,
    purchasePrice: 230,
    sku: 'EGMC-HC-005',
    stock: 52,
    image: '/assets/images/products/ayurbedic/neem_turmeric_wash.webp',
    description: 'Gentle soap-free herbal face wash enriched with neem and turmeric extracts to keep skin clear, balanced, and blemish-free.',
    flag: 'flash',
  },
  {
    name: 'Advanced Herbal Healing Ointment',
    slug: 'egmc-advanced-healing-ointment',
    categorySlug: 'health-care',
    price: 520,
    salePrice: 399,
    discountRate: 23,
    purchasePrice: 290,
    sku: 'EGMC-HC-006',
    stock: 40,
    image: '/assets/images/products/medicin and medical device/Advanced Healing Ointment.webp',
    description: 'Fast-acting soothing skin & first-aid healing ointment formulated for minor cuts, dry patches, and everyday family care.',
    flag: 'flash',
  },
];

const bannersData = [
  {
    title: 'EGMC — Fashion, Organic Food & Health Essentials',
    image: '/assets/images/Banner/banner-festive-heritage.webp',
    link: '/shop',
    primaryBtnText: 'Shop Now',
    primaryBtnLink: '/shop',
    order: 1,
    isActive: true,
  },
  {
    title: 'Daily Wellness & Vitality Boosters',
    image: '/assets/images/Banner/Daily-Wellness-Vitality-Boosters.webp',
    link: '/shop?category=herbal-wellness',
    primaryBtnText: 'Explore Health',
    primaryBtnLink: '/shop?category=herbal-wellness',
    order: 2,
    isActive: true,
  },
  {
    title: 'Mens & Womens Modern Fashion Edit',
    image: '/assets/images/Banner/banner-mens-royal-panjabi.webp',
    link: '/shop?category=mens-fashion',
    primaryBtnText: 'Shop Fashion',
    primaryBtnLink: '/shop?category=mens-fashion',
    order: 3,
    isActive: true,
  },
];

const brandsData = [
  { name: 'EGMC Select', slug: 'egmc-select', image: '/assets/images/cagetory/mens_clothing.350a3497.webp' },
  { name: 'Manx Fashion', slug: 'manx-fashion', image: '/assets/images/cagetory/fashion_dresses.webp' },
  { name: 'EGMC Organic', slug: 'egmc-organic', image: '/assets/images/cagetory/organic_honey_category_1778344034194.webp' },
  { name: 'Pure Harvest', slug: 'pure-harvest', image: '/assets/images/products/organic food/Extra Virgin Olive Oil.webp' },
  { name: 'Veda Wellness', slug: 'veda-wellness', image: '/assets/images/cagetory/herbal_medicine_category_1778344082037.webp' },
  { name: 'VitalCare BD', slug: 'vitalcare-bd', image: '/assets/images/cagetory/personal_wellness.webp' },
];

const faqsData = [
  {
    question: 'What products does EGMC (Essential Goods Mart and Consultancy) offer?',
    answer: 'EGMC offers a carefully curated range of Mens & Womens Fashion, 100% pure Organic Foods (honey, olive oil, nuts), Herbal Wellness supplements, and everyday Health Care essentials—all in one trusted single-vendor store.',
    order: 1,
  },
  {
    question: 'Do you deliver all over Bangladesh and what are the charges?',
    answer: 'Yes! We deliver nationwide across Bangladesh. Inside Dhaka delivery takes 24–48 hours (৳70) and outside Dhaka takes 2–4 working days (৳120). Orders above ৳2,500 qualify for Free Delivery.',
    order: 2,
  },
  {
    question: 'Are your organic foods and herbal health items 100% authentic?',
    answer: 'Absolutely. Every food and health product sold by Essential Goods Mart and Consultancy is quality-verified, sealed, and sourced directly from trusted producers with zero adulteration.',
    order: 3,
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We support Cash on Delivery (COD) nationwide as well as bKash, Nagad, and Rocket digital payments.',
    order: 4,
  },
  {
    question: 'Can I return or exchange a product if there is an issue?',
    answer: 'Yes, if you receive a damaged, wrong, or defective item, please contact us on WhatsApp (01819260147) within 48 hours of delivery for a quick replacement or refund.',
    order: 5,
  },
];

async function run() {
  const logoUrl = await uploadLogoToR2();

  console.log('Connecting to EGMC MongoDB...');
  await mongoose.connect(mongodbUri);
  console.log('Connected!');

  // 1. Seed Super Admin & Client Admin
  await User.updateOne(
    { email: 'imranshuvo101@gmail.com' },
    { $set: { name: 'Imran Shuvo', email: 'imranshuvo101@gmail.com', role: 'super_admin' } },
    { upsert: true }
  );
  await User.updateOne(
    { email: 'manxfashion03@gmail.com' },
    {
      $set: {
        name: 'Sultan Mahmud',
        email: 'manxfashion03@gmail.com',
        phone: '01819260147',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings (with AGENTS.md updated default: layout v1, navbar aarong, hero aarong, productCard v3)
  const settingsPayload = {
    brandName: 'EGMC',
    ...(logoUrl ? { logoUrl } : {}),
    contact: {
      phone: '01819260147',
      email: 'manxfashion03@gmail.com',
      address: 'Dhaka, Bangladesh',
    },
    socialLinks: {
      whatsapp: '8801819260147',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to EGMC (Essential Goods Mart & Consultancy) — Quality Fashion, Pure Organic Food & Daily Health Essentials! Nationwide Cash on Delivery Available.',
    footerDescription: 'Essential Goods Mart and Consultancy (EGMC) is your trusted single-stop online store in Bangladesh for curated fashion wear, pure organic foods, herbal wellness, and everyday health essentials.',
    metaTitle: 'EGMC | Essential Goods Mart & Consultancy — Fashion, Organic Food & Health',
    metaDescription: 'Shop quality mens & womens fashion, pure organic honey & foods, herbal wellness, and daily health essentials at EGMC (egmcbd.net). Fast nationwide delivery across Bangladesh.',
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

  // 3. Seed 5 Categories
  await Category.deleteMany({});
  const categoryMap = {};
  for (const cat of categoriesData) {
    const doc = await Category.create({ name: cat.name, slug: cat.slug, image: cat.image, isActive: true });
    categoryMap[cat.slug] = doc._id;
  }
  console.log('Seeded 5 categories.');

  // 4. Seed 30 Products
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
      tags: ['egmc', p.categorySlug],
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
  console.log('Seeded 3 banners.');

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
  console.log('EGMC seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
