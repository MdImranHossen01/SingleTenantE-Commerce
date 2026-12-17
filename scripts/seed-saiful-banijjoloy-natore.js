const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env.saiful-banijjoloy-natore');
const envContent = fs.readFileSync(envPath, 'utf8');
const mongoMatch = envContent.match(/^MONGODB_URI=(.*)$/m);
if (!mongoMatch || !mongoMatch[1]) {
  throw new Error('MONGODB_URI not found in .env.saiful-banijjoloy-natore');
}
const mongodbUri = mongoMatch[1].trim().replace(/['"]/g, '');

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
    numReviews: { type: Number, default: 18 },
    views: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },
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

const GlobalSettingsSchema = new mongoose.Schema(
  {
    brandName: { type: String },
    contact: { type: Object, default: {} },
    socialLinks: { type: Object, default: {} },
    floatingContact: { type: Object, default: {} },
    marqueeText: { type: String },
    footerDescription: { type: String },
    freeDeliveryThreshold: { type: Number },
    deliveryChargeInsideDhaka: { type: Number },
    deliveryChargeOutsideDhaka: { type: Number },
    metaTitle: { type: String },
    metaDescription: { type: String },
    superAdminNote: { type: String },
    uiTemplates: { type: Object, default: {} },
  },
  { timestamps: true, strict: false }
);

const User = mongoose.models.User || mongoose.model('User', UserSchema);
const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);
const Product = mongoose.models.Product || mongoose.model('Product', ProductSchema);
const Brand = mongoose.models.Brand || mongoose.model('Brand', BrandSchema);
const FAQ = mongoose.models.FAQ || mongoose.model('FAQ', FAQSchema);
const GlobalSettings = mongoose.models.GlobalSettings || mongoose.model('GlobalSettings', GlobalSettingsSchema);

// 5 concise (1-2 word) categories with matching images from public/assets/images
const categoriesData = [
  {
    name: 'Herbal Halua',
    slug: 'herbal-halua',
    image: '/assets/images/products/ayurbedic/premium_chyawanprash.webp',
  },
  {
    name: 'Herbal Powders',
    slug: 'herbal-powders',
    image: '/assets/images/cagetory/herbal_medicine_category_1778344082037.webp',
  },
  {
    name: 'Seeds & Roots',
    slug: 'seeds-roots',
    image: '/assets/images/cagetory/organic_spices_category_1778344130003.webp',
  },
  {
    name: 'Herbal Oils',
    slug: 'herbal-oils',
    image: '/assets/images/cagetory/natural_oils_category_1778344059813.webp',
  },
  {
    name: 'Honey & Tea',
    slug: 'honey-tea',
    image: '/assets/images/cagetory/organic_honey_category_1778344034194.webp',
  },
];

// 30 products total: 6 per category -> 10 New Arrival, 10 Featured, 10 Flash Sale
const productsData = [
  // Category 1: Herbal Halua (6 products)
  {
    name: 'Natore Special Shahi Herbal Halua (500g)',
    slug: 'natore-special-shahi-herbal-halua-500g',
    categorySlug: 'herbal-halua',
    price: 850,
    purchasePrice: 550,
    sku: 'SB-HH-001',
    stock: 45,
    image: '/assets/images/products/ayurbedic/premium_chyawanprash.webp',
    description: 'Authentic Natore traditional herbal halua crafted from pure honey, ashwagandha, alkushi, dates, and natural botanicals for daily energy and vitality. Wholesale & retail available.',
    flag: 'new',
  },
  {
    name: 'Asthma & Respiratory Herbal Botika (60 Tabs)',
    slug: 'asthma-respiratory-herbal-botika-60-tabs',
    categorySlug: 'herbal-halua',
    price: 420,
    purchasePrice: 260,
    sku: 'SB-HH-002',
    stock: 60,
    image: '/assets/images/products/ayurbedic/triphala_churna_tablets.webp',
    description: 'Traditional Ayurvedic herbal botika formulated with tulsi, basak, ginger, and natural herbs to support clear breathing and seasonal respiratory comfort.',
    flag: 'new',
  },
  {
    name: 'Organic Spirulina Wellness Capsules',
    slug: 'organic-spirulina-wellness-capsules',
    categorySlug: 'herbal-halua',
    price: 680,
    purchasePrice: 440,
    sku: 'SB-HH-003',
    stock: 40,
    image: '/assets/images/products/ayurbedic/organic_spirulina_capsules.webp',
    description: 'Nutrient-rich natural spirulina herbal capsules packed with plant protein, antioxidants, and essential minerals for daily immunity.',
    flag: 'featured',
  },
  {
    name: 'Herbal Tulsi & Honey Cough Syrup',
    slug: 'herbal-tulsi-honey-cough-syrup',
    categorySlug: 'herbal-halua',
    price: 350,
    purchasePrice: 210,
    sku: 'SB-HH-004',
    stock: 55,
    image: '/assets/images/products/ayurbedic/herbal_cough_syrup.webp',
    description: 'Soothing natural herbal syrup blended with pure tulsi extract, ginger, licorice, and raw honey for throat and chest relief.',
    flag: 'featured',
  },
  {
    name: 'Royal Dry Fruits & Honey Halua (400g)',
    slug: 'royal-dry-fruits-honey-halua-400g',
    categorySlug: 'herbal-halua',
    price: 950,
    salePrice: 665,
    purchasePrice: 520,
    discountRate: 30,
    sku: 'SB-HH-005',
    stock: 35,
    image: '/assets/images/products/organicfood2/product-mixed-nuts.webp',
    description: 'Special 30% offer premium herbal halua enriched with roasted almonds, cashews, raisins, pure ghee, and Sundarban honey.',
    flag: 'flash',
  },
  {
    name: 'Giloy & Neem Natural Immunity Juice',
    slug: 'giloy-neem-natural-immunity-juice',
    categorySlug: 'herbal-halua',
    price: 520,
    salePrice: 390,
    purchasePrice: 280,
    discountRate: 25,
    sku: 'SB-HH-006',
    stock: 38,
    image: '/assets/images/products/ayurbedic/giloy_neem_juice.webp',
    description: 'Pure cold-extracted giloy and neem herbal wellness juice supporting natural blood purification and daily immunity.',
    flag: 'flash',
  },

  // Category 2: Herbal Powders (6 products)
  {
    name: 'Pure Arjun Bark Powder (অর্জুনের ছাল চূর্ণ)',
    slug: 'pure-arjun-bark-powder',
    categorySlug: 'herbal-powders',
    price: 320,
    purchasePrice: 190,
    sku: 'SB-HP-001',
    stock: 75,
    image: '/assets/images/products/organic food/Organic Ashwagandha Powder.webp',
    description: '100% pure sun-dried and finely milled Arjun bark (অর্জুনের ছাল) herbal powder sourced fresh in Natore. Ideal for daily heart wellness.',
    flag: 'new',
  },
  {
    name: 'Pure Tulsi Leaf Powder (তুলসী পাতা চূর্ণ)',
    slug: 'pure-tulsi-leaf-powder',
    categorySlug: 'herbal-powders',
    price: 290,
    purchasePrice: 170,
    sku: 'SB-HP-002',
    stock: 80,
    image: '/assets/images/products/ayurbedic/moringa_leaf_powder.webp',
    description: 'Freshly ground organic Tulsi (Holy Basil) leaf powder with zero preservatives — great for herbal tea, immunity, and throat care.',
    flag: 'new',
  },
  {
    name: 'Organic Ashwagandha Root Powder (অশ্বগন্ধা)',
    slug: 'organic-ashwagandha-root-powder',
    categorySlug: 'herbal-powders',
    price: 480,
    purchasePrice: 310,
    sku: 'SB-HP-003',
    stock: 65,
    image: '/assets/images/products/ayurbedic/organic_ashwagandha_powder.webp',
    description: 'Premium grade pure Ashwagandha root powder carefully dried and stone-ground for stress relief, stamina, and restful sleep.',
    flag: 'featured',
  },
  {
    name: 'Pure Moringa Leaf Superfood Powder (সজনে পাতা)',
    slug: 'pure-moringa-leaf-superfood-powder',
    categorySlug: 'herbal-powders',
    price: 390,
    purchasePrice: 240,
    sku: 'SB-HP-004',
    stock: 70,
    image: '/assets/images/products/organic food/Pure Moringa Leaf Powder.webp',
    description: 'Vibrant shade-dried moringa leaf powder rich in iron, calcium, and natural vitamins. Available in retail jars and wholesale packs.',
    flag: 'featured',
  },
  {
    name: 'Triphala Digestive Herbal Churna (ত্রিফলা চূর্ণ)',
    slug: 'triphala-digestive-herbal-churna',
    categorySlug: 'herbal-powders',
    price: 340,
    salePrice: 260,
    purchasePrice: 175,
    discountRate: 24,
    sku: 'SB-HP-005',
    stock: 85,
    image: '/assets/images/products/organic food/Triphala Digestive Powde.webp',
    description: 'Balanced blend of Amla, Haritaki, and Bahera milled fresh for healthy digestion, gentle detox, and daily gut wellness.',
    flag: 'flash',
  },
  {
    name: 'Pure Spirulina Green Herbal Powder',
    slug: 'pure-spirulina-green-herbal-powder',
    categorySlug: 'herbal-powders',
    price: 620,
    salePrice: 490,
    purchasePrice: 360,
    discountRate: 21,
    sku: 'SB-HP-006',
    stock: 42,
    image: '/assets/images/products/organic food/Premium Spirulina Powder.webp',
    description: '100% pure natural spirulina powder suitable for smoothies, herbal drinks, and daily nutritional supplementation.',
    flag: 'flash',
  },

  // Category 3: Seeds & Roots (6 products)
  {
    name: 'Indian White Alkushi Seeds (ইন্ডিয়ান আলকুশি বীজ)',
    slug: 'indian-white-alkushi-seeds',
    categorySlug: 'seeds-roots',
    price: 550,
    purchasePrice: 360,
    sku: 'SB-SR-001',
    stock: 90,
    image: '/assets/images/products/organic food/raw_pumpkin_seeds_bowl_1778374100018.webp',
    description: 'Top-grade hand-sorted Indian Alkushi (Mucuna Pruriens) seeds from Saiful Banijjoloy Natore. Available for both retail buyers and wholesale resellers.',
    flag: 'new',
  },
  {
    name: 'Dried Rosemary Herbal Leaves (রোজমেরি)',
    slug: 'dried-rosemary-herbal-leaves',
    categorySlug: 'seeds-roots',
    price: 360,
    purchasePrice: 220,
    sku: 'SB-SR-002',
    stock: 55,
    image: '/assets/images/products/ayurbedic/dried_chamomile_flowers.webp',
    description: 'Aromatic whole dried rosemary leaves ideal for natural hair growth oil infusions, herbal rinses, and soothing herbal tea.',
    flag: 'new',
  },
  {
    name: 'Organic Black Chia Seeds Jar (500g)',
    slug: 'organic-black-chia-seeds-jar-500g',
    categorySlug: 'seeds-roots',
    price: 580,
    purchasePrice: 390,
    sku: 'SB-SR-003',
    stock: 64,
    image: '/assets/images/products/organic food/organic_black_chia_seeds_jar_1778374038335.webp',
    description: 'Clean, nutrient-dense black chia seeds rich in omega-3, fiber, and plant protein for weight management and daily nutrition.',
    flag: 'featured',
  },
  {
    name: 'Golden Flax Seeds (তিসি বীজ 500g)',
    slug: 'golden-flax-seeds-500g',
    categorySlug: 'seeds-roots',
    price: 320,
    purchasePrice: 195,
    sku: 'SB-SR-004',
    stock: 72,
    image: '/assets/images/products/organic food/golden_flax_seeds_container_1778374069623.webp',
    description: 'Freshly cleaned golden flax seeds (Tisi) high in natural fiber and healthy fatty acids for heart and digestive health.',
    flag: 'featured',
  },
  {
    name: 'Ceylon Natural Cinnamon Sticks (দারুচিনি)',
    slug: 'ceylon-natural-cinnamon-sticks',
    categorySlug: 'seeds-roots',
    price: 490,
    salePrice: 380,
    purchasePrice: 270,
    discountRate: 22,
    sku: 'SB-SR-005',
    stock: 50,
    image: '/assets/images/products/organic food/ceylon_cinnamon_sticks_1778373905330.webp',
    description: 'Authentic aromatic Ceylon cinnamon quills for herbal decoctions, spice blends, and natural blood sugar wellness.',
    flag: 'flash',
  },
  {
    name: 'Whole Black Peppercorns (গোলমরিচ 250g)',
    slug: 'whole-black-peppercorns-250g',
    categorySlug: 'seeds-roots',
    price: 440,
    salePrice: 340,
    purchasePrice: 245,
    discountRate: 23,
    sku: 'SB-SR-006',
    stock: 58,
    image: '/assets/images/products/organic food/whole_black_pepper_corns_1778373888662.webp',
    description: 'Bold sun-dried whole black peppercorns essential for Ayurvedic kadha, immunity drinks, and pure kitchen seasoning.',
    flag: 'flash',
  },

  // Category 4: Herbal Oils (6 products)
  {
    name: 'Pure Cold-Pressed Kalonji Black Seed Oil',
    slug: 'pure-cold-pressed-kalonji-black-seed-oil',
    categorySlug: 'herbal-oils',
    price: 650,
    purchasePrice: 430,
    sku: 'SB-HO-001',
    stock: 50,
    image: '/assets/images/products/ayurbedic/kalonji_black_seed_oil.webp',
    description: '100% pure cold-pressed black cumin seed oil (কালোজিরার তেল) extracted without heat or chemicals for immunity, skin, and hair care.',
    flag: 'new',
  },
  {
    name: 'Bhringraj & Amla Herbal Hair Oil',
    slug: 'bhringraj-amla-herbal-hair-oil',
    categorySlug: 'herbal-oils',
    price: 480,
    purchasePrice: 300,
    sku: 'SB-HO-002',
    stock: 60,
    image: '/assets/images/products/ayurbedic/bhringraj_amla_hair_oil.webp',
    description: 'Traditional Ayurvedic hair oil slow-infused with bhringraj, amla, hibiscus, and methi to reduce hair fall and nourish roots.',
    flag: 'new',
  },
  {
    name: 'Maha Bhringraj Ayurvedic Taila',
    slug: 'maha-bhringraj-ayurvedic-taila',
    categorySlug: 'herbal-oils',
    price: 540,
    purchasePrice: 350,
    sku: 'SB-HO-003',
    stock: 44,
    image: '/assets/images/products/ayurbedic/maha_bhringraj_taila.webp',
    description: 'Classic herbal scalp massage oil prepared with 16 traditional herbs to promote thicker, stronger, and naturally dark hair.',
    flag: 'featured',
  },
  {
    name: 'Wood-Pressed Pure Mustard Oil (সরিষার তেল 1L)',
    slug: 'wood-pressed-pure-mustard-oil-1l',
    categorySlug: 'herbal-oils',
    price: 380,
    purchasePrice: 270,
    sku: 'SB-HO-004',
    stock: 65,
    image: '/assets/images/products/organic food/wood_pressed_mustard_oil_img_1778345506999.webp',
    description: 'Traditional ghani wood-pressed pure mustard oil with rich pungency and zero adulteration, fresh from Natore.',
    flag: 'featured',
  },
  {
    name: 'Extra Virgin Cold-Pressed Coconut Oil',
    slug: 'extra-virgin-cold-pressed-coconut-oil',
    categorySlug: 'herbal-oils',
    price: 690,
    salePrice: 540,
    purchasePrice: 410,
    discountRate: 22,
    sku: 'SB-HO-005',
    stock: 40,
    image: '/assets/images/products/organic food/virgin_coconut_oil_img_1778345526404.webp',
    description: 'Unrefined cold-pressed virgin coconut oil for skin hydration, baby massage, hair nourishment, and healthy cooking.',
    flag: 'flash',
  },
  {
    name: 'Pure Sweet Almond Botanical Oil',
    slug: 'pure-sweet-almond-botanical-oil',
    categorySlug: 'herbal-oils',
    price: 780,
    salePrice: 620,
    purchasePrice: 460,
    discountRate: 21,
    sku: 'SB-HO-006',
    stock: 36,
    image: '/assets/images/products/organic food/Pure Sweet Almond Oil.webp',
    description: '100% pure sweet almond oil rich in Vitamin E for glowing skin, dark circle care, and deep hair conditioning.',
    flag: 'flash',
  },

  // Category 5: Honey & Tea (6 products)
  {
    name: 'Pure Sundarban Wild Forest Honey (500g)',
    slug: 'pure-sundarban-wild-forest-honey-500g',
    categorySlug: 'honey-tea',
    price: 720,
    purchasePrice: 490,
    sku: 'SB-HT-001',
    stock: 55,
    image: '/assets/images/products/ayurbedic/sundarban_honey.webp',
    description: '100% raw, unfiltered Sundarban wild forest honey lab-tested for purity — rich in natural enzymes and antioxidants.',
    flag: 'new',
  },
  {
    name: 'Natural Black Seed Flower Honey (কালোজিরা মধু)',
    slug: 'natural-black-seed-flower-honey',
    categorySlug: 'honey-tea',
    price: 890,
    purchasePrice: 620,
    sku: 'SB-HT-002',
    stock: 48,
    image: '/assets/images/products/organic food/black_seed_honey_img_1778345423989.webp',
    description: 'Rare dark aromatic black seed flower honey prized for its medicinal properties, smooth taste, and natural immunity boost.',
    flag: 'new',
  },
  {
    name: 'Tulsi & Ginger Immunity Herbal Tea',
    slug: 'tulsi-ginger-immunity-herbal-tea',
    categorySlug: 'honey-tea',
    price: 340,
    purchasePrice: 210,
    sku: 'SB-HT-003',
    stock: 60,
    image: '/assets/images/products/ayurbedic/tulsi_ginger_tea.webp',
    description: 'Caffeine-free herbal infusion of pure tulsi leaves and dried ginger to refresh your senses and support digestion.',
    flag: 'featured',
  },
  {
    name: 'Organic Detox Kahwa Herbal Tea',
    slug: 'organic-detox-kahwa-herbal-tea',
    categorySlug: 'honey-tea',
    price: 420,
    purchasePrice: 265,
    sku: 'SB-HT-004',
    stock: 45,
    image: '/assets/images/products/ayurbedic/detox_kahwa_tea.webp',
    description: 'Traditional green tea blended with cardamom, cinnamon, cloves, and herbs for gentle metabolism and detox support.',
    flag: 'featured',
  },
  {
    name: 'Litchi Flower Raw Natural Honey (500g)',
    slug: 'litchi-flower-raw-natural-honey-500g',
    categorySlug: 'honey-tea',
    price: 590,
    salePrice: 460,
    purchasePrice: 340,
    discountRate: 22,
    sku: 'SB-HT-005',
    stock: 52,
    image: '/assets/images/products/organic food/litchi_flower_honey_img_1778345442933.webp',
    description: 'Light golden floral litchi blossom honey harvested fresh with zero added sugar — loved by kids and families.',
    flag: 'flash',
  },
  {
    name: 'Dried Hibiscus Petals Herbal Tea (জবা ফুল চা)',
    slug: 'dried-hibiscus-petals-herbal-tea',
    categorySlug: 'honey-tea',
    price: 360,
    salePrice: 280,
    purchasePrice: 185,
    discountRate: 22,
    sku: 'SB-HT-006',
    stock: 50,
    image: '/assets/images/products/ayurbedic/hibiscus_petals_tea.webp',
    description: 'Sun-dried crimson hibiscus flower petals rich in natural Vitamin C and antioxidants for refreshing hot or iced herbal tea.',
    flag: 'flash',
  },
];

// 6 Herbal/Ayurvedic Brands
const brandsData = [
  { name: 'Saiful Herbal', slug: 'saiful-herbal', image: '/assets/images/products/ayurbedic/premium_chyawanprash.webp' },
  { name: 'Natore Veshaj', slug: 'natore-veshaj', image: '/assets/images/products/ayurbedic/organic_ashwagandha_powder.webp' },
  { name: 'AgroFarm BD', slug: 'agrofarm-bd', image: '/assets/images/products/ayurbedic/triphala_churna_tablets.webp' },
  { name: 'Deshi Ayurveda', slug: 'deshi-ayurveda', image: '/assets/images/products/ayurbedic/bhringraj_amla_hair_oil.webp' },
  { name: 'Sundarban Pure', slug: 'sundarban-pure', image: '/assets/images/products/ayurbedic/sundarban_honey.webp' },
  { name: 'Prakritik Herbals', slug: 'prakritik-herbals', image: '/assets/images/products/ayurbedic/moringa_leaf_powder.webp' },
];

const faqsData = [
  {
    question: 'Do you sell both retail and wholesale herbal products?',
    answer: 'Yes! Saiful Banijjoloy Natore supplies both fresh retail packs for personal use and special wholesale rates for businesses, resellers, and herbal shops across Bangladesh.',
    order: 1,
  },
  {
    question: 'How does Cash on Delivery (Home Delivery) work?',
    answer: 'We deliver nationwide across all 64 districts of Bangladesh with Cash on Delivery (COD). You can check your parcel upon delivery and pay in cash, or pay via bKash/Nagad.',
    order: 2,
  },
  {
    question: 'Are your herbal halua, powders, and seeds 100% pure and natural?',
    answer: 'Yes, all our Ayurvedic halua, herbal powders (Arjun, Tulsi, Ashwagandha, Moringa, Triphala), Indian Alkushi seeds, oils, and honey are 100% pure, fresh, and free from harmful chemicals.',
    order: 3,
  },
  {
    question: 'How can I get wholesale pricing for my business?',
    answer: 'Message or call us directly on WhatsApp at 01760-274280 or 01350-274079 with your required item list and quantities for instant wholesale quotes.',
    order: 4,
  },
  {
    question: 'What if I receive a damaged jar or wrong product?',
    answer: 'Please contact us on WhatsApp (+880 1760-274280) within 24 hours of receiving your parcel with a photo, and we will arrange a quick replacement.',
    order: 5,
  },
];

async function run() {
  console.log('Connecting to Saiful Banijjoloy Natore MongoDB...');
  await mongoose.connect(mongodbUri);
  console.log('Connected!');

  // 1. Seed Super Admin & Client Admin
  await User.updateOne(
    { email: 'imranshuvo101@gmail.com' },
    {
      $set: { name: 'Imran Shuvo', email: 'imranshuvo101@gmail.com', role: 'super_admin' },
    },
    { upsert: true }
  );
  await User.updateOne(
    { email: 'support@saifulbanijjoloynatore.com' },
    {
      $set: {
        name: 'Saiful Banijjoloy Natore',
        email: 'support@saifulbanijjoloynatore.com',
        phone: '01760274280',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'Saiful Banijjoloy',
    contact: {
      phone: '01760-274280, 01350-274079',
      email: 'support@saifulbanijjoloynatore.com',
      address: 'Natore Herbal Wholesale Market, Natore, Bangladesh',
    },
    socialLinks: {
      whatsapp: '8801760274280',
      facebook: '',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'সাইফুল বাণিজ্যলয় নাটোর — সকল ভেষজ আইটেম, হালুয়া, চূর্ণ, আলকুশি ও খাঁটি মধু পাইকারি ও খুচরা! সারাদেশে ক্যাশ অন হোম ডেলিভারি। WhatsApp: 01760-274280',
    footerDescription: 'সাইফুল বাণিজ্যলয় নাটোর (Saiful Banijjoloy Natore) — নাটোরের বিশ্বস্ত ভেষজ ও আয়ুর্বেদিক পাইকারি ও খুচরা বাজার। আমাদের এখানে সকল প্রকার খাঁটি ভেষজ হালুয়া, চূর্ণ, বীজ, তেল ও মধু সারাদেশে ক্যাশ অন ডেলিভারিতে পাবেন।',
    metaTitle: 'Saiful Banijjoloy Natore | Pure Herbal, Ayurvedic Halua & Wholesale Market BD',
    metaDescription: 'Shop 100% pure Natore herbal halua, Ayurvedic powders, Indian Alkushi seeds, cold-pressed herbal oils, and raw honey at retail and wholesale prices. Nationwide Cash on Delivery.',
    deliveryChargeInsideDhaka: 70,
    deliveryChargeOutsideDhaka: 120,
    freeDeliveryThreshold: 2500,
    uiTemplates: {
      layout: 'v2',
      navbar: 'v2',
      hero: 'v2',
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
    const doc = await Category.create({
      name: cat.name,
      slug: cat.slug,
      image: cat.image,
      isActive: true,
    });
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
      tags: ['saiful-banijjoloy', 'herbal', 'natore', p.categorySlug],
      isNewArrival: p.flag === 'new',
      isFeatured: p.flag === 'featured',
      isFlashSale: p.flag === 'flash',
      isPublished: true,
    });
  }
  console.log('Seeded 30 products (10 New Arrival, 10 Featured, 10 Flash Sale).');

  // 5. Seed 6 Brands
  await Brand.deleteMany({});
  for (const b of brandsData) {
    await Brand.create({
      name: b.name,
      slug: b.slug,
      image: b.image,
      isActive: true,
    });
  }
  console.log('Seeded 6 brands.');

  // 6. Seed 5 FAQs
  await FAQ.deleteMany({});
  await FAQ.insertMany(faqsData);
  console.log('Seeded 5 FAQs.');

  await mongoose.disconnect();
  console.log('Saiful Banijjoloy Natore seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
