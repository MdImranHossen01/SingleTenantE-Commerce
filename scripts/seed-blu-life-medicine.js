const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const envPath = path.join(__dirname, '../.env.blu-life-medicine');
const envContent = fs.readFileSync(envPath, 'utf8');

function getEnv(key) {
  const m = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m && m[1] ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

const mongodbUri = getEnv('MONGODB_URI');
if (!mongodbUri) {
  throw new Error('MONGODB_URI not found in .env.blu-life-medicine');
}

async function uploadProductImagesToR2() {
  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${getEnv('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: getEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: getEnv('R2_SECRET_ACCESS_KEY'),
    },
  });

  const bucket = getEnv('R2_BUCKET_NAME');
  const publicUrl = getEnv('NEXT_PUBLIC_R2_PUBLIC_URL').replace(/\/$/, '');

  const files = {
    jinseng1: {
      local: 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/.user_uploaded/media_1797657121163_bbe1c096.jpg',
      key: 'blu-life-medicine/jinseng-plus-1.jpg',
    },
    jinseng2: {
      local: 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/.user_uploaded/media_1797657127995_e2f778da.jpg',
      key: 'blu-life-medicine/jinseng-plus-2.jpg',
    },
    allergyBinash: {
      local: 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/.user_uploaded/media_1797657135748_2ccedecd.jpg',
      key: 'blu-life-medicine/allergy-binash.jpg',
    },
    dCare: {
      local: 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/scratch/d-care-dia-control.jpg',
      key: 'blu-life-medicine/d-care-dia-control.jpg',
    },
    derobin: {
      local: 'C:/Users/IMRAN/.gemini/antigravity/brain/a597ba07-dfee-4c85-af1f-5dea15fe3a65/.user_uploaded/media_1797657291878_ea5c4083.jpg',
      key: 'blu-life-medicine/derobin-ointment.jpg',
    },
  };

  const urls = {};
  for (const [name, info] of Object.entries(files)) {
    if (!fs.existsSync(info.local)) {
      throw new Error(`Product image not found: ${info.local}`);
    }
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: info.key,
        Body: fs.readFileSync(info.local),
        ContentType: 'image/jpeg',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    urls[name] = `${publicUrl}/${info.key}`;
    console.log(`Uploaded ${name} -> ${urls[name]}`);
  }
  return urls;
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
    ratings: { type: Number, default: 4.9 },
    numReviews: { type: Number, default: 24 },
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

// 5 Concise Categories (1-2 words max)
const categoriesData = [
  {
    name: 'Herbal Care',
    slug: 'herbal-care',
    image: '/assets/images/cagetory/herbal_medicine_category_1778344082037.webp',
  },
  {
    name: 'Allergy Relief',
    slug: 'allergy-relief',
    image: '/assets/images/cagetory/otc_healthcare.webp',
  },
  {
    name: 'Diabetes Care',
    slug: 'diabetes-care',
    image: '/assets/images/cagetory/diagnostic_devices.webp',
  },
  {
    name: 'Natural Oils',
    slug: 'natural-oils',
    image: '/assets/images/cagetory/natural_oils_category_1778344059813.webp',
  },
  {
    name: 'Daily Wellness',
    slug: 'daily-wellness',
    image: '/assets/images/cagetory/personal_wellness.webp',
  },
];

function buildProductsData(r2) {
  return [
    // Category 1: Herbal Care (6) — Featured real product: Jinseng Plus
    {
      name: 'Jinseng Plus Herbal Capsules (60 Capsules) — জিনসিং প্লাস',
      slug: 'jinseng-plus-herbal-capsules-60',
      categorySlug: 'herbal-care',
      price: 1650,
      salePrice: 1290,
      discountRate: 22,
      purchasePrice: 750,
      sku: 'BLM-HC-001',
      stock: 50,
      images: [r2.jinseng1, r2.jinseng2],
      description:
        'প্রাকৃতিক ভেষজ উপাদানে তৈরি BS Organic Solutions-এর Jinseng Plus (৬০ ক্যাপসুল)। শারীরিক ও দাম্পত্য দুর্বলতা দূর করে, কর্মশক্তি ও স্ট্যামিনা বৃদ্ধি করে এবং সম্পূর্ণ প্রাকৃতিক উপায়ে দীর্ঘস্থায়ী শক্তি জোগায়। নিয়মিত সেবনে ৭ দিনে পরিবর্তন অনুভব করবেন এবং ৩০ দিনের কোর্সে পাবেন স্থায়ী সমাধান। অর্ডার বা পরামর্শের জন্য কল করুন: 01609-650242।',
      flag: 'featured',
    },
    {
      name: 'Organic Ashwagandha Vitality Powder',
      slug: 'blm-organic-ashwagandha-powder',
      categorySlug: 'herbal-care',
      price: 780,
      purchasePrice: 520,
      sku: 'BLM-HC-002',
      stock: 40,
      images: ['/assets/images/products/ayurbedic/organic_ashwagandha_powder.webp'],
      description: '100% pure organic Ashwagandha root powder to naturally support stamina, stress relief, hormonal balance, and restful sleep.',
      flag: 'new',
    },
    {
      name: 'Organic Spirulina Superfood Capsules',
      slug: 'blm-organic-spirulina-capsules',
      categorySlug: 'herbal-care',
      price: 950,
      purchasePrice: 650,
      sku: 'BLM-HC-003',
      stock: 35,
      images: ['/assets/images/products/ayurbedic/organic_spirulina_capsules.webp'],
      description: 'Nutrient-dense organic Spirulina capsules rich in plant protein, iron, and antioxidants for daily energy and immunity.',
      flag: 'new',
    },
    {
      name: 'Premium Ayurvedic Chyawanprash (500g)',
      slug: 'blm-premium-chyawanprash',
      categorySlug: 'herbal-care',
      price: 790,
      purchasePrice: 530,
      sku: 'BLM-HC-004',
      stock: 45,
      images: ['/assets/images/products/ayurbedic/premium_chyawanprash.webp'],
      description: 'Traditional herbal immunity booster formulated with fresh Amla, pure honey, and 35+ rejuvenating herbs for all ages.',
      flag: 'featured',
    },
    {
      name: 'Pure Moringa Leaf Nutrition Powder',
      slug: 'blm-moringa-leaf-powder',
      categorySlug: 'herbal-care',
      price: 590,
      salePrice: 460,
      discountRate: 22,
      purchasePrice: 340,
      sku: 'BLM-HC-005',
      stock: 50,
      images: ['/assets/images/products/ayurbedic/moringa_leaf_powder.webp'],
      description: 'Shade-dried organic Moringa leaf powder packed with vitamins, calcium, and antioxidants to fight daily fatigue.',
      flag: 'flash',
    },
    {
      name: 'Herbal Cough & Throat Relief Syrup',
      slug: 'blm-herbal-cough-syrup',
      categorySlug: 'herbal-care',
      price: 380,
      salePrice: 299,
      discountRate: 21,
      purchasePrice: 210,
      sku: 'BLM-HC-006',
      stock: 60,
      images: ['/assets/images/products/ayurbedic/herbal_cough_syrup.webp'],
      description: 'Soothing non-drowsy herbal syrup enriched with Tulsi, Vasaka, and honey for fast relief from seasonal cough and throat irritation.',
      flag: 'flash',
    },

    // Category 2: Allergy Relief (6) — Featured real products: Allergy Binash & Derobin Ointment
    {
      name: 'প্রিমিয়াম এলার্জি বিনাশ (১২০ পিস ট্যাবলেট) — Premium Allergy Binash',
      slug: 'premium-allergy-binash-120-tablets',
      categorySlug: 'allergy-relief',
      price: 1350,
      salePrice: 990,
      discountRate: 27,
      purchasePrice: 580,
      sku: 'BLM-AR-001',
      stock: 65,
      images: [r2.allergyBinash],
      description:
        '১৭টি ১০০% প্রাকৃতিক ভেষজ উপাদানে তৈরি প্রিমিয়াম এলার্জি বিনাশ (মোট ১২০ পিস ট্যাবলেট)। চুলকানি, দাদ, একজিমা, খোসপাঁচড়া, চাকা চাকা ওঠা, শ্বাসকষ্ট, অ্যাজমা, নাক বন্ধ ও ঘন ঘন হাঁচির কার্যকর প্রাকৃতিক সমাধান। কোনো পার্শ্বপ্রতিক্রিয়া নেই—শিশু থেকে বৃদ্ধ সবাই নিরাপদে সেবন করতে পারবেন এবং ৭ দিনের মধ্যেই কার্যকর ফলাফল লক্ষ্য করবেন। অর্ডার করুন: 01609-650242।',
      flag: 'featured',
    },
    {
      name: 'Derobin Compound Dithranol Ointment (30g) — ডেরোবিন অয়েন্টমেন্ট',
      slug: 'derobin-compound-dithranol-ointment-30g',
      categorySlug: 'allergy-relief',
      price: 550,
      salePrice: 420,
      discountRate: 24,
      purchasePrice: 240,
      sku: 'BLM-AR-002',
      stock: 55,
      images: [r2.derobin],
      description:
        'এলার্জি, চর্মরোগ, একজিমা, চুলকানি, সোরিয়াসিস ও দাউদের জন্য কার্যকর সমাধান — Derobin Compound Dithranol Ointment (30 grams)। লালচে ভাব, দাগ, র‍্যাশ ও চুলকানি দ্রুত কমিয়ে ত্বককে ধীরে ধীরে স্বাভাবিক, মসৃণ ও সুস্থ করে তোলে। (ব্যক্তিভেদে ফলাফল ভিন্ন হতে পারে; গুরুতর সমস্যায় চিকিৎসকের পরামর্শ নিন।)',
      flag: 'new',
    },
    {
      name: 'Neem & Turmeric Purifying Skin Wash',
      slug: 'blm-neem-turmeric-wash',
      categorySlug: 'allergy-relief',
      price: 420,
      purchasePrice: 260,
      sku: 'BLM-AR-003',
      stock: 48,
      images: ['/assets/images/products/ayurbedic/neem_turmeric_wash.webp'],
      description: 'Gentle antibacterial herbal cleanser with pure Neem and Turmeric extracts to calm itchy, allergy-prone, and sensitive skin.',
      flag: 'new',
    },
    {
      name: 'Herbal Neem & Basil Soothing Soap',
      slug: 'blm-neem-basil-soap',
      categorySlug: 'allergy-relief',
      price: 260,
      purchasePrice: 150,
      sku: 'BLM-AR-004',
      stock: 70,
      images: ['/assets/images/products/ayurbedic/neem_basil_soap.webp'],
      description: 'Handmade herbal bathing bar infused with Neem and Tulsi to protect skin against fungal irritation and seasonal rashes.',
      flag: 'featured',
    },
    {
      name: 'Antihistamine Allergy Relief Pack',
      slug: 'blm-antihistamine-blister-pack',
      categorySlug: 'allergy-relief',
      price: 320,
      salePrice: 250,
      discountRate: 22,
      purchasePrice: 170,
      sku: 'BLM-AR-005',
      stock: 50,
      images: ['/assets/images/products/medicin and medical device/Antihistamine Blister Pack.webp'],
      description: 'Fast-acting non-drowsy relief for seasonal sneezing, watery eyes, nasal congestion, and mild skin hives.',
      flag: 'flash',
    },
    {
      name: 'Advanced Soothing Skin Healing Ointment',
      slug: 'blm-advanced-healing-ointment',
      categorySlug: 'allergy-relief',
      price: 490,
      salePrice: 380,
      discountRate: 22,
      purchasePrice: 260,
      sku: 'BLM-AR-006',
      stock: 42,
      images: ['/assets/images/products/medicin and medical device/Advanced Healing Ointment.webp'],
      description: 'Protective skin barrier ointment formulated to soothe dry patches, redness, minor irritation, and cracked skin.',
      flag: 'flash',
    },

    // Category 3: Diabetes Care (6) — Featured real product: D Care Dia Control
    {
      name: 'D Care Dia Control (45 Tablets) — ডি-কেয়ার ডায়া কন্ট্রোল ট্যাবলেট',
      slug: 'd-care-dia-control-45-tablets',
      categorySlug: 'diabetes-care',
      price: 2100,
      salePrice: 1490,
      discountRate: 29,
      purchasePrice: 850,
      sku: 'BLM-DC-001',
      stock: 45,
      images: [r2.dCare],
      description:
        'প্রাকৃতিক ফর্মুলায় তৈরি D Care Dia Control (৪৫ পিস ট্যাবলেট — MRP ৳২,১০০)। রক্তের সুগার প্রাকৃতিকভাবে নিয়ন্ত্রণে সাহায্য করে, ইনসুলিন উৎপাদনে সহায়তা করে, রোগ প্রতিরোধ ক্ষমতা বাড়ায় এবং দীর্ঘমেয়াদী ডায়াবেটিসজনিত জটিলতা কমাতে কার্যকর ভূমিকা রাখে। শতভাগ কার্যকরী ও পার্শ্বপ্রতিক্রিয়া মুক্ত। অর্ডার করতে কল করুন: 01609-650242।',
      flag: 'featured',
    },
    {
      name: 'Digital Blood Pressure Monitor',
      slug: 'blm-digital-bp-monitor',
      categorySlug: 'diabetes-care',
      price: 2650,
      purchasePrice: 1900,
      sku: 'BLM-DC-002',
      stock: 22,
      images: ['/assets/images/products/medicin and medical device/Digital Blood Pressure Monitor.webp'],
      description: 'Accurate automatic upper-arm blood pressure monitor with clear LCD screen and memory storage for daily home health tracking.',
      flag: 'new',
    },
    {
      name: 'Giloy & Neem Sugar Balance Juice',
      slug: 'blm-giloy-neem-juice',
      categorySlug: 'diabetes-care',
      price: 620,
      purchasePrice: 410,
      sku: 'BLM-DC-003',
      stock: 38,
      images: ['/assets/images/products/ayurbedic/giloy_neem_juice.webp'],
      description: 'Pure herbal Giloy and Neem wellness juice formulated to support healthy blood glucose metabolism and liver detox.',
      flag: 'new',
    },
    {
      name: 'Organic Apple Cider Vinegar (With Mother)',
      slug: 'blm-apple-cider-vinegar',
      categorySlug: 'diabetes-care',
      price: 890,
      purchasePrice: 610,
      sku: 'BLM-DC-004',
      stock: 34,
      images: ['/assets/images/products/organic food/Apple Cider Vinegar (Mother).webp'],
      description: 'Raw unfiltered organic apple cider vinegar with live Mother enzymes to help support healthy post-meal blood sugar and digestion.',
      flag: 'featured',
    },
    {
      name: 'Digestive Pure Aloe Vera Juice (1L)',
      slug: 'blm-digestive-aloe-vera-juice',
      categorySlug: 'diabetes-care',
      price: 680,
      salePrice: 540,
      discountRate: 21,
      purchasePrice: 390,
      sku: 'BLM-DC-005',
      stock: 40,
      images: ['/assets/images/products/organic food/Digestive Aloe Vera Juice.webp'],
      description: 'Sugar-free pure inner-leaf aloe vera juice supporting metabolism, gut comfort, and daily internal cleansing.',
      flag: 'flash',
    },
    {
      name: 'Detox Herbal Kahwa Green Tea',
      slug: 'blm-detox-kahwa-tea',
      categorySlug: 'diabetes-care',
      price: 550,
      salePrice: 430,
      discountRate: 22,
      purchasePrice: 310,
      sku: 'BLM-DC-006',
      stock: 44,
      images: ['/assets/images/products/ayurbedic/detox_kahwa_tea.webp'],
      description: 'Zero-sugar antioxidant-rich herbal green tea with cinnamon, cardamom, and ginger for daily metabolism support.',
      flag: 'flash',
    },

    // Category 4: Natural Oils (6)
    {
      name: 'Cold-Pressed Kalonji Black Seed Oil',
      slug: 'blm-kalonji-black-seed-oil',
      categorySlug: 'natural-oils',
      price: 690,
      purchasePrice: 460,
      sku: 'BLM-NO-001',
      stock: 45,
      images: ['/assets/images/products/ayurbedic/kalonji_black_seed_oil.webp'],
      description: '100% pure cold-pressed black seed (Kalojira) oil rich in thymoquinone to boost immunity, respiratory health, and vitality.',
      flag: 'new',
    },
    {
      name: 'Pure Black Seed Flower Honey (500g)',
      slug: 'blm-black-seed-honey',
      categorySlug: 'natural-oils',
      price: 1150,
      purchasePrice: 800,
      sku: 'BLM-NO-002',
      stock: 40,
      images: ['/assets/images/products/organic food/black_seed_honey_img_1778345423989.webp'],
      description: 'Raw unfiltered Kalojira flower honey harvested naturally with zero added sugar—ideal for daily wellness and immunity.',
      flag: 'new',
    },
    {
      name: 'Bhringraj & Amla Herbal Hair Oil',
      slug: 'blm-bhringraj-amla-hair-oil',
      categorySlug: 'natural-oils',
      price: 590,
      purchasePrice: 390,
      sku: 'BLM-NO-003',
      stock: 38,
      images: ['/assets/images/products/ayurbedic/bhringraj_amla_hair_oil.webp'],
      description: 'Ayurvedic Bhringraj and Amla root-strengthening hair oil that controls hair fall and promotes thick, healthy growth.',
      flag: 'featured',
    },
    {
      name: 'Extra Virgin Cold-Pressed Olive Oil',
      slug: 'blm-extra-virgin-olive-oil',
      categorySlug: 'natural-oils',
      price: 1450,
      purchasePrice: 1020,
      sku: 'BLM-NO-004',
      stock: 30,
      images: ['/assets/images/products/organic food/Extra Virgin Olive Oil.webp'],
      description: 'First cold-pressed extra virgin olive oil for heart-healthy nutrition, skin nourishment, and natural wellness.',
      flag: 'featured',
    },
    {
      name: 'Maha Bhringraj Ayurvedic Taila',
      slug: 'blm-maha-bhringraj-taila',
      categorySlug: 'natural-oils',
      price: 640,
      salePrice: 499,
      discountRate: 22,
      purchasePrice: 350,
      sku: 'BLM-NO-005',
      stock: 36,
      images: ['/assets/images/products/ayurbedic/maha_bhringraj_taila.webp'],
      description: 'Classical Ayurvedic herbal oil blend that cools the scalp, reduces stress, and revitalizes weak hair follicles.',
      flag: 'flash',
    },
    {
      name: 'Kumkumadi Radiance Facial Oil Serum',
      slug: 'blm-kumkumadi-face-serum',
      categorySlug: 'natural-oils',
      price: 980,
      salePrice: 760,
      discountRate: 22,
      purchasePrice: 540,
      sku: 'BLM-NO-006',
      stock: 32,
      images: ['/assets/images/products/ayurbedic/kumkumadi_face_serum.webp'],
      description: 'Saffron-infused Ayurvedic facial serum that brightens dull skin, fades dark spots, and restores youthful glow.',
      flag: 'flash',
    },

    // Category 5: Daily Wellness (6)
    {
      name: 'Effervescent Vitamin C + Zinc Tube',
      slug: 'blm-effervescent-vitamin-c',
      categorySlug: 'daily-wellness',
      price: 480,
      purchasePrice: 310,
      sku: 'BLM-DW-001',
      stock: 60,
      images: ['/assets/images/products/medicin and medical device/Effervescent Vitamin C Tube.webp'],
      description: 'Fast-absorbing orange effervescent Vitamin C and Zinc tablets to strengthen daily immunity and skin health.',
      flag: 'new',
    },
    {
      name: 'Lemongrass & Ginger Herbal Tea',
      slug: 'blm-lemongrass-herbal-tea',
      categorySlug: 'daily-wellness',
      price: 450,
      purchasePrice: 290,
      sku: 'BLM-DW-002',
      stock: 48,
      images: ['/assets/images/products/ayurbedic/lemongrass_herbal_tea.webp'],
      description: 'Caffeine-free aromatic lemongrass herbal infusion for calm digestion, hydration, and daily relaxation.',
      flag: 'new',
    },
    {
      name: 'Onion & Keratin Herbal Hair Serum',
      slug: 'blm-onion-hair-serum',
      categorySlug: 'daily-wellness',
      price: 680,
      purchasePrice: 450,
      sku: 'BLM-DW-003',
      stock: 35,
      images: ['/assets/images/products/ayurbedic/onion_hair_serum.webp'],
      description: 'Lightweight non-sticky red onion herbal serum that smooths frizz, strengthens strands, and reduces breakage.',
      flag: 'featured',
    },
    {
      name: 'Natural Anti-Dandruff Herbal Shampoo',
      slug: 'blm-anti-dandruff-shampoo',
      categorySlug: 'daily-wellness',
      price: 540,
      purchasePrice: 350,
      sku: 'BLM-DW-004',
      stock: 44,
      images: ['/assets/images/products/ayurbedic/anti_dandruff_shampoo.webp'],
      description: 'Sulfate-free botanical shampoo with tea tree and neem to gently clear dandruff flakes and soothe scalp itch.',
      flag: 'featured',
    },
    {
      name: 'Dried Chamomile Calming Flower Tea',
      slug: 'blm-chamomile-flower-tea',
      categorySlug: 'daily-wellness',
      price: 520,
      salePrice: 399,
      discountRate: 23,
      purchasePrice: 280,
      sku: 'BLM-DW-005',
      stock: 42,
      images: ['/assets/images/products/ayurbedic/dried_chamomile_flowers.webp'],
      description: 'Whole sun-dried chamomile blossoms for deep, restful sleep and gentle evening stress relief.',
      flag: 'flash',
    },
    {
      name: 'Hibiscus & Shikakai Herbal Hair Pack',
      slug: 'blm-hibiscus-shikakai-pack',
      categorySlug: 'daily-wellness',
      price: 460,
      salePrice: 350,
      discountRate: 24,
      purchasePrice: 240,
      sku: 'BLM-DW-006',
      stock: 46,
      images: ['/assets/images/products/ayurbedic/hibiscus_shikakai_hair_pack.webp'],
      description: '100% natural hibiscus and shikakai botanical hair mask that deeply conditions roots and restores natural shine.',
      flag: 'flash',
    },
  ];
}

const bannersData = [
  {
    title: 'Blu Life Medicine — 100% Natural Herbal & Wellness Solutions',
    image: '/assets/images/Banner/Daily-Wellness-Vitality-Boosters.webp',
    link: '/shop',
    primaryBtnText: 'Shop Now',
    primaryBtnLink: '/shop',
    order: 1,
    isActive: true,
  },
  {
    title: 'Trusted Healthcare & Home Delivery Nationwide',
    image: '/assets/images/Banner/Prescription-Pharmacy-Delivery.webp',
    link: '/shop',
    primaryBtnText: 'Explore Care',
    primaryBtnLink: '/shop',
    order: 2,
    isActive: true,
  },
  {
    title: 'Advanced Health & Wellness Monitoring',
    image: '/assets/images/Banner/Advanced-Diagnostic-Devices.webp',
    link: '/shop',
    primaryBtnText: 'Shop Essentials',
    primaryBtnLink: '/shop',
    order: 3,
    isActive: true,
  },
];

const brandsData = [
  { name: 'Blu Life', slug: 'blu-life', image: '/assets/images/cagetory/herbal_medicine_category_1778344082037.webp' },
  { name: 'BS Organic', slug: 'bs-organic', image: '/assets/images/cagetory/natural_oils_category_1778344059813.webp' },
  { name: 'D Care', slug: 'd-care', image: '/assets/images/cagetory/diagnostic_devices.webp' },
  { name: 'Derobin USV', slug: 'derobin-usv', image: '/assets/images/cagetory/otc_healthcare.webp' },
  { name: 'Vesoj Store', slug: 'vesoj-store', image: '/assets/images/cagetory/herbal_tea_category_1778344158301.webp' },
  { name: 'Pure Ayurveda', slug: 'pure-ayurveda', image: '/assets/images/cagetory/personal_wellness.webp' },
];

const faqsData = [
  {
    question: 'Are Blu Life Medicine herbal products 100% natural and safe?',
    answer: 'Yes! Our herbal products such as Jinseng Plus, Allergy Binash, and D Care Dia Control are crafted with pure botanical ingredients designed to be gentle and free from harmful harsh chemicals.',
    order: 1,
  },
  {
    question: 'How fast is delivery across Bangladesh?',
    answer: 'We deliver nationwide with discreet, secure packaging. Inside Dhaka delivery takes 24–48 hours (৳70) and outside Dhaka takes 2–4 working days (৳120).',
    order: 2,
  },
  {
    question: 'Is Cash on Delivery (COD) available?',
    answer: 'Yes, Cash on Delivery (COD) is available all over Bangladesh—you can check your product on delivery and pay in cash, or pay via bKash/Nagad.',
    order: 3,
  },
  {
    question: 'How can I get product guidance or dosage advice before ordering?',
    answer: 'You can call or message us directly on WhatsApp at 01609-650242 anytime and our team will guide you with the right product and usage instructions.',
    order: 4,
  },
  {
    question: 'What is your return or replacement policy?',
    answer: 'If you receive a damaged, broken, or wrong parcel, please contact us on WhatsApp (01609-650242) within 48 hours of delivery for a fast replacement.',
    order: 5,
  },
];

async function run() {
  const r2Urls = await uploadProductImagesToR2();

  console.log('Connecting to Blu Life Medicine MongoDB...');
  await mongoose.connect(mongodbUri);
  console.log('Connected!');

  // 1. Seed Super Admin & Client Admin
  await User.updateOne(
    { email: 'imranshuvo101@gmail.com' },
    { $set: { name: 'Imran Shuvo', email: 'imranshuvo101@gmail.com', role: 'super_admin' } },
    { upsert: true }
  );
  await User.updateOne(
    { email: 'support@blulifemedicine.com' },
    {
      $set: {
        name: 'Blu Life Medicine Admin',
        email: 'support@blulifemedicine.com',
        phone: '01609650242',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'Blu Life Medicine',
    contact: {
      phone: '01609650242',
      email: 'support@blulifemedicine.com',
      address: 'Dhaka, Bangladesh',
    },
    socialLinks: {
      whatsapp: '8801609650242',
      facebook: 'https://www.facebook.com/profile.php?id=61576451025038',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to Blu Life Medicine — 100% Natural Herbal Solutions for Allergy, Diabetes, Vitality & Daily Wellness! Nationwide Cash on Delivery • Call: 01609-650242.',
    footerDescription: 'Blu Life Medicine is a trusted natural herbal and healthcare store in Bangladesh offering authentic solutions for allergy relief, diabetes care, vitality, and everyday family wellness with discreet nationwide Cash on Delivery.',
    metaTitle: 'Blu Life Medicine | Natural Herbal Medicine & Healthcare Store in Bangladesh',
    metaDescription: 'Order authentic Jinseng Plus, Allergy Binash, D Care Dia Control, Derobin Ointment, and pure herbal wellness products from Blu Life Medicine. Nationwide Cash on Delivery. Call 01609-650242.',
    deliveryChargeInsideDhaka: 70,
    deliveryChargeOutsideDhaka: 120,
    freeDeliveryThreshold: 2000,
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
  const productsData = buildProductsData(r2Urls);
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
      images: p.images,
      tags: ['blu-life-medicine', p.categorySlug, 'herbal'],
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
    r2ProductUrls: r2Urls,
  });

  await mongoose.disconnect();
  console.log('Blu Life Medicine seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
