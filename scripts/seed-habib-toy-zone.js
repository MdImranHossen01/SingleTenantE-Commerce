const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env.habib-toy-zone');
const envContent = fs.readFileSync(envPath, 'utf8');
const mongoMatch = envContent.match(/^MONGODB_URI=(.*)$/m);
if (!mongoMatch || !mongoMatch[1]) {
  throw new Error('MONGODB_URI not found in .env.habib-toy-zone');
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
    ratings: { type: Number, default: 4.8 },
    numReviews: { type: Number, default: 12 },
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

const categoriesData = [
  {
    name: 'Kids Ride-Ons',
    slug: 'kids-ride-ons',
    image: '/assets/images/cagetory/ArongCategory/D-Dept-Thumb-KIDS-Sum26-08-07-2026-SM.webp',
  },
  {
    name: 'Baby Gear',
    slug: 'baby-gear',
    image: '/assets/images/products/homeappliance/baby_high_chair.webp',
  },
  {
    name: 'Kids Gadgets',
    slug: 'kids-gadgets',
    image: '/assets/images/cagetory/gadget.2b0fcbdc.webp',
  },
  {
    name: 'Gifts Crafts',
    slug: 'gifts-crafts',
    image: '/assets/images/cagetory/ArongCategory/d-gift-crafts-dept-thumb-10-09-2025-sm.webp',
  },
  {
    name: 'Kids Active',
    slug: 'kids-active',
    image: '/assets/images/cagetory/sport.9e051f78.webp',
  },
];

const productsData = [
  // Category 1: Kids Ride-Ons (6 products)
  {
    name: 'Junior Balance Toy Bike',
    slug: 'junior-balance-toy-bike',
    categorySlug: 'kids-ride-ons',
    price: 4200,
    purchasePrice: 3100,
    sku: 'TZ-RO-001',
    stock: 18,
    image: '/assets/images/products/cycle/product-balance-bike.webp',
    description: 'Lightweight no-pedal balance bike designed for toddlers aged 2 to 5 years. Helps develop coordination, balance, and confidence safely indoors and outdoors.',
    flag: 'new',
  },
  {
    name: 'Kids BMX Freestyle Cycle',
    slug: 'kids-bmx-freestyle-cycle',
    categorySlug: 'kids-ride-ons',
    price: 8900,
    purchasePrice: 6800,
    sku: 'TZ-RO-002',
    stock: 12,
    image: '/assets/images/products/cycle/product-kids-bmx.webp',
    description: 'Durable steel-frame kids BMX ride-on bicycle with training wheel compatibility, comfortable padded saddle, and dual safety handbrakes.',
    flag: 'new',
  },
  {
    name: 'Princess Pink Kids Bike',
    slug: 'princess-pink-kids-bike',
    categorySlug: 'kids-ride-ons',
    price: 7800,
    purchasePrice: 5900,
    sku: 'TZ-RO-003',
    stock: 15,
    image: '/assets/images/products/cycle/product-girls-bike.webp',
    description: 'Charming pastel kids bicycle featuring a front basket, full chain guard for safety, and smooth-rolling tires for neighborhood fun.',
    flag: 'featured',
  },
  {
    name: 'Smart Electric Kick Scooter',
    slug: 'smart-electric-kick-scooter',
    categorySlug: 'kids-ride-ons',
    price: 12500,
    purchasePrice: 9500,
    sku: 'TZ-RO-004',
    stock: 10,
    image: '/assets/images/products/cycle/product-smart-escooter.webp',
    description: 'Fun and safe foldable kick scooter with bright LED deck lights, speed-limited motor assist, and anti-slip footplate for juniors.',
    flag: 'featured',
  },
  {
    name: 'Foldable Junior Ride Scooter',
    slug: 'foldable-junior-ride-scooter',
    categorySlug: 'kids-ride-ons',
    price: 5600,
    salePrice: 4490,
    purchasePrice: 3600,
    discountRate: 20,
    sku: 'TZ-RO-005',
    stock: 22,
    image: '/assets/images/products/cycle/product-folding-escooter.webp',
    description: 'Compact one-click folding scooter with adjustable T-bar handlebar height, smooth PU wheels, and rear fender brake.',
    flag: 'flash',
  },
  {
    name: 'All-Terrain Kids Adventure Scooter',
    slug: 'all-terrain-kids-adventure-scooter',
    categorySlug: 'kids-ride-ons',
    price: 9800,
    salePrice: 8200,
    purchasePrice: 6900,
    discountRate: 16,
    sku: 'TZ-RO-006',
    stock: 9,
    image: '/assets/images/products/cycle/product-offroad-escooter.webp',
    description: 'Sturdy wide-tire ride-on scooter built for park paths and driveways with shock-absorbing suspension and ergonomic grips.',
    flag: 'flash',
  },

  // Category 2: Baby Gear (6 products)
  {
    name: 'Soft Silicone Baby Teether Toy Set',
    slug: 'soft-silicone-baby-teether-toy-set',
    categorySlug: 'baby-gear',
    price: 650,
    purchasePrice: 380,
    sku: 'TZ-BG-001',
    stock: 45,
    image: '/assets/images/products/homeappliance/baby_teethers.webp',
    description: 'BPA-free food-grade silicone teething toys in playful shapes to soothe sore gums and stimulate infant sensory development.',
    flag: 'new',
  },
  {
    name: 'Convertible Baby Play & High Chair',
    slug: 'convertible-baby-play-high-chair',
    categorySlug: 'baby-gear',
    price: 5400,
    purchasePrice: 3900,
    sku: 'TZ-BG-002',
    stock: 14,
    image: '/assets/images/products/homeappliance/baby_high_chair.webp',
    description: 'Multi-stage baby dining and play chair with removable toy tray, 5-point safety harness, and easy-wipe cushion.',
    flag: 'new',
  },
  {
    name: 'Foldable Infant Splash Bath Tub',
    slug: 'foldable-infant-splash-bath-tub',
    categorySlug: 'baby-gear',
    price: 2200,
    purchasePrice: 1450,
    sku: 'TZ-BG-003',
    stock: 25,
    image: '/assets/images/products/homeappliance/baby_bath_tub.webp',
    description: 'Non-slip foldable baby bath tub with temperature-sensitive drain plug, turning bath time into a joyful play routine.',
    flag: 'featured',
  },
  {
    name: 'Silicone Baby Play & Feeding Set',
    slug: 'silicone-baby-play-feeding-set',
    categorySlug: 'baby-gear',
    price: 1350,
    purchasePrice: 850,
    sku: 'TZ-BG-004',
    stock: 30,
    image: '/assets/images/products/technology/silicone-baby-feeding-set.webp',
    description: 'Colorful suction bowl, divided plate, bib, and soft-tip spoon designed for mess-free toddler mealtime.',
    flag: 'featured',
  },
  {
    name: 'Animal Suction Bowl & Spoon Combo',
    slug: 'animal-suction-bowl-spoon-combo',
    categorySlug: 'baby-gear',
    price: 1150,
    salePrice: 890,
    purchasePrice: 650,
    discountRate: 23,
    sku: 'TZ-BG-005',
    stock: 35,
    image: '/assets/images/products/homeappliance/suction_feeding_set.webp',
    description: 'Fun non-slip suction dining kit that keeps bowls anchored to high-chair trays while toddlers learn independent eating.',
    flag: 'flash',
  },
  {
    name: 'Cute Silicone Pacifier & Toy Clip',
    slug: 'cute-silicone-pacifier-toy-clip',
    categorySlug: 'baby-gear',
    price: 490,
    salePrice: 380,
    purchasePrice: 240,
    discountRate: 22,
    sku: 'TZ-BG-006',
    stock: 60,
    image: '/assets/images/products/medicin and medical device/Silicone Baby Pacifiers.webp',
    description: 'Orthodontic ultra-soft silicone pacifiers with playful pastel colors and protective travel case.',
    flag: 'flash',
  },

  // Category 3: Kids Gadgets (6 products)
  {
    name: 'Kids Learning & Drawing Tablet',
    slug: 'kids-learning-drawing-tablet',
    categorySlug: 'kids-gadgets',
    price: 6800,
    purchasePrice: 4900,
    sku: 'TZ-KG-001',
    stock: 16,
    image: '/assets/images/products/gadget/aura_lite_tablet.webp',
    description: 'Kid-friendly educational tablet preloaded with interactive math, phonics, and creative drawing apps with parental controls.',
    flag: 'new',
  },
  {
    name: 'Kids Karaoke Bluetooth Mic',
    slug: 'kids-karaoke-bluetooth-mic',
    categorySlug: 'kids-gadgets',
    price: 1450,
    purchasePrice: 920,
    sku: 'TZ-KG-002',
    stock: 28,
    image: '/assets/images/products/gadget/vocal_pro_mic.webp',
    description: 'Wireless karaoke microphone with fun voice-changer effects, built-in speaker, and rechargeable battery for family sing-alongs.',
    flag: 'new',
  },
  {
    name: 'Colorful RGB Kids Night Light',
    slug: 'colorful-rgb-kids-night-light',
    categorySlug: 'kids-gadgets',
    price: 1250,
    purchasePrice: 780,
    sku: 'TZ-KG-003',
    stock: 32,
    image: '/assets/images/products/technology/smart_motion_sensor_night_light.webp',
    description: 'Gentle glow bedtime night light with tap-to-change colors and auto timer to help kids sleep comfortably.',
    flag: 'featured',
  },
  {
    name: 'Mini Echo Party Kids Speaker',
    slug: 'mini-echo-party-kids-speaker',
    categorySlug: 'kids-gadgets',
    price: 1950,
    purchasePrice: 1300,
    sku: 'TZ-KG-004',
    stock: 20,
    image: '/assets/images/products/gadget/echo_pulse_speaker.webp',
    description: 'Portable Bluetooth story and music speaker with volume-safe audio output and colorful LED ring.',
    flag: 'featured',
  },
  {
    name: 'Junior Study & Play RGB Lamp',
    slug: 'junior-study-play-rgb-lamp',
    categorySlug: 'kids-gadgets',
    price: 2100,
    salePrice: 1690,
    purchasePrice: 1250,
    discountRate: 20,
    sku: 'TZ-KG-005',
    stock: 24,
    image: '/assets/images/products/technology/modern_rgb_desk_lamp.webp',
    description: 'Eye-care study desk lamp with playful RGB ambient base light, flexible neck, and USB charging port.',
    flag: 'flash',
  },
  {
    name: 'DIY Kids Robotics & Sensor Starter Kit',
    slug: 'diy-kids-robotics-sensor-starter-kit',
    categorySlug: 'kids-gadgets',
    price: 2850,
    salePrice: 2290,
    purchasePrice: 1750,
    discountRate: 20,
    sku: 'TZ-KG-006',
    stock: 15,
    image: '/assets/images/products/technology/electronics_component_starter_pack.webp',
    description: 'Hands-on STEM science and electronics learning kit for curious young builders to create LED circuits and mini alarms.',
    flag: 'flash',
  },

  // Category 4: Gifts Crafts (6 products)
  {
    name: 'Kids Adventure School & Toy Backpack',
    slug: 'kids-adventure-school-toy-backpack',
    categorySlug: 'gifts-crafts',
    price: 1850,
    purchasePrice: 1200,
    sku: 'TZ-GC-001',
    stock: 26,
    image: '/assets/images/products/gadget/urban_explorer_backpack.webp',
    description: 'Spacious water-resistant kids backpack with padded straps and dual side pockets for school, picnics, and toy storage.',
    flag: 'new',
  },
  {
    name: 'STEM Breadboard Mini Builder Kit',
    slug: 'stem-breadboard-mini-builder-kit',
    categorySlug: 'gifts-crafts',
    price: 1650,
    purchasePrice: 1050,
    sku: 'TZ-GC-002',
    stock: 20,
    image: '/assets/images/products/technology/solderless_breadboard_kit.webp',
    description: 'Safe solderless science craft kit allowing kids ages 8+ to build blinking light projects without heat or tools.',
    flag: 'new',
  },
  {
    name: 'Soft Cotton Baby Gift Swaddle Set',
    slug: 'soft-cotton-baby-gift-swaddle-set',
    categorySlug: 'gifts-crafts',
    price: 1490,
    purchasePrice: 950,
    sku: 'TZ-GC-003',
    stock: 30,
    image: '/assets/images/products/homeappliance/muslin_swaddles.webp',
    description: 'Breathable 100% cotton muslin wrap gift pack with cute prints — ideal newborn birthday or baby shower present.',
    flag: 'featured',
  },
  {
    name: 'Junior 37-in-1 Science Experiment Pack',
    slug: 'junior-37-in-1-science-experiment-pack',
    categorySlug: 'gifts-crafts',
    price: 3200,
    purchasePrice: 2300,
    sku: 'TZ-GC-004',
    stock: 14,
    image: '/assets/images/products/technology/sensor_module_pack_37_in_1.webp',
    description: 'Complete educational gift box featuring 37 interactive modules for school science fairs and creative STEM play.',
    flag: 'featured',
  },
  {
    name: 'Rainbow LED Room Decor Strip',
    slug: 'rainbow-led-room-decor-strip',
    categorySlug: 'gifts-crafts',
    price: 1290,
    salePrice: 950,
    purchasePrice: 680,
    discountRate: 26,
    sku: 'TZ-GC-005',
    stock: 38,
    image: '/assets/images/products/technology/rgbic_smart_led_strip_light.webp',
    description: 'Music-sync color-changing LED strip light to decorate kids bedrooms, gaming corners, and birthday party setups.',
    flag: 'flash',
  },
  {
    name: 'Baby Care Essentials Gift Box',
    slug: 'baby-care-essentials-gift-box',
    categorySlug: 'gifts-crafts',
    price: 1100,
    salePrice: 850,
    purchasePrice: 600,
    discountRate: 23,
    sku: 'TZ-GC-006',
    stock: 25,
    image: '/assets/images/products/homeappliance/baby_grooming_kit.webp',
    description: 'Adorable 8-piece baby grooming & care gift set packed in a travel pouch with rounded safety scissors and soft brush.',
    flag: 'flash',
  },

  // Category 5: Kids Active (6 products)
  {
    name: 'Kids Festive Yellow Play Outfit',
    slug: 'kids-festive-yellow-play-outfit',
    categorySlug: 'kids-active',
    price: 1650,
    purchasePrice: 1100,
    sku: 'TZ-KA-001',
    stock: 20,
    image: '/assets/images/products/arong/kids-lemon-yellow-festive-kameez-set.webp',
    description: 'Bright and breathable cotton kids outfit crafted for birthday parties, family outings, and all-day active comfort.',
    flag: 'new',
  },
  {
    name: 'Junior Explorer Olive Utility Shirt',
    slug: 'junior-explorer-olive-utility-shirt',
    categorySlug: 'kids-active',
    price: 1250,
    purchasePrice: 820,
    sku: 'TZ-KA-002',
    stock: 24,
    image: '/assets/images/products/arong/kids-olive-green-utility-shirt.webp',
    description: 'Soft cotton utility shirt with double pockets for little adventurers on outdoor trips and weekend playdates.',
    flag: 'new',
  },
  {
    name: 'Kids Wireless Story Headphones',
    slug: 'kids-wireless-story-headphones',
    categorySlug: 'kids-active',
    price: 2250,
    purchasePrice: 1550,
    sku: 'TZ-KA-003',
    stock: 18,
    image: '/assets/images/products/technology/active-noise-cancelling-headphones.webp',
    description: 'Cushioned foldable wireless headphones for kids with soft earpads, long battery life, and clear voice mic for online classes.',
    flag: 'featured',
  },
  {
    name: 'Kids Activity & Step Tracker Watch',
    slug: 'kids-activity-step-tracker-watch',
    categorySlug: 'kids-active',
    price: 1890,
    purchasePrice: 1250,
    sku: 'TZ-KA-004',
    stock: 22,
    image: '/assets/images/products/technology/smart-fitness-tracker-band.webp',
    description: 'Splash-resistant kids smart activity band with step counter, alarm reminders, and soft silicone strap.',
    flag: 'featured',
  },
  {
    name: 'Junior Sports Knit Sneakers',
    slug: 'junior-sports-knit-sneakers',
    categorySlug: 'kids-active',
    price: 1950,
    salePrice: 1490,
    purchasePrice: 1100,
    discountRate: 24,
    sku: 'TZ-KA-005',
    stock: 25,
    image: '/assets/images/products/sneakers/featured_8_knit_sneaker_prism_1778541637121.webp',
    description: 'Ultra-lightweight breathable knit sneakers with cushioned sole for running, playground games, and school sports.',
    flag: 'flash',
  },
  {
    name: 'Kids Fun Sun-Shield Shades',
    slug: 'kids-fun-sun-shield-shades',
    categorySlug: 'kids-active',
    price: 690,
    salePrice: 490,
    purchasePrice: 320,
    discountRate: 29,
    sku: 'TZ-KA-006',
    stock: 40,
    image: '/assets/images/products/technology/sport-polarized-sunglasses.webp',
    description: 'Lightweight UV-protected outdoor sunglasses designed for beach trips in Cox’s Bazar and sunny playground adventures.',
    flag: 'flash',
  },
];

const brandsData = [
  { name: 'Toy Zone', slug: 'toy-zone', image: '/assets/images/cagetory/ArongCategory/D-Dept-Thumb-KIDS-Sum26-08-07-2026-SM.webp' },
  { name: 'Habib & Sons', slug: 'habib-and-sons', image: '/assets/images/cagetory/ArongCategory/d-gift-crafts-dept-thumb-10-09-2025-sm.webp' },
  { name: 'FunRider', slug: 'funrider', image: '/assets/images/products/cycle/product-balance-bike.webp' },
  { name: 'KidSmart', slug: 'kidsmart', image: '/assets/images/cagetory/gadget.2b0fcbdc.webp' },
  { name: 'LittleJoy', slug: 'littlejoy', image: '/assets/images/products/homeappliance/baby_teethers.webp' },
  { name: 'JuniorPlay', slug: 'juniorplay', image: '/assets/images/cagetory/sport.9e051f78.webp' },
];

const faqsData = [
  {
    question: 'Do you deliver toys outside Cox’s Bazar?',
    answer: 'Yes! Toy Zone (Habib & Sons) delivers all over Bangladesh including Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, and Cox’s Bazar within 2–4 working days.',
    order: 1,
  },
  {
    question: 'Are your baby & kids toys safe and non-toxic?',
    answer: 'All our baby gear, teethers, and kids toys are sourced from trusted suppliers using child-safe, BPA-free, and durable materials.',
    order: 2,
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We support Cash on Delivery (COD) nationwide as well as bKash, Nagad, and Rocket digital payments.',
    order: 3,
  },
  {
    question: 'Can I return or exchange a damaged or wrong toy?',
    answer: 'Yes, if you receive a damaged, defective, or wrong item, please contact us on WhatsApp (+880 1786-111150) within 48 hours of delivery for a quick replacement.',
    order: 4,
  },
  {
    question: 'Where is your physical showroom located?',
    answer: 'You can visit us at A B C Road, Bazar Ghata, Cox’s Bazar, Bangladesh (4700), or order directly online anytime.',
    order: 5,
  },
];

async function run() {
  console.log('Connecting to Toy Zone MongoDB...');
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
    { email: 'habibrahman77farm@gmail.com' },
    {
      $set: {
        name: 'Habib Rahman',
        email: 'habibrahman77farm@gmail.com',
        phone: '01786111150',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'Toy Zone',
    contact: {
      phone: '01786111150',
      email: 'habibrahman77farm@gmail.com',
      address: "A B C Road, Bazar Ghata, Cox's Bazar, Bangladesh, 4700",
    },
    socialLinks: {
      whatsapp: '8801786111150',
      facebook: 'https://www.facebook.com/habibandsonscox',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to Toy Zone (Habib & Sons) — Cox’s Bazar’s Favorite Kids Toy, Ride-On & Baby Gift Store! Nationwide Cash on Delivery Available.',
    footerDescription: 'Toy Zone (by Habib & Sons) is your trusted destination in Cox’s Bazar and across Bangladesh for safe, fun, and educational kids toys, ride-on bikes, baby gear, and gift items.',
    metaTitle: 'Toy Zone | Kids Toys, Ride-Ons & Baby Gift Store in Bangladesh',
    metaDescription: 'Shop quality kids toys, balance bikes, ride-ons, baby care gear, and educational gifts at Toy Zone (Habib & Sons), A B C Road, Bazar Ghata, Cox’s Bazar. Fast nationwide delivery.',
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
  const categoryMap = {};
  for (const cat of categoriesData) {
    const doc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $set: { name: cat.name, slug: cat.slug, image: cat.image, isActive: true } },
      { upsert: true, new: true }
    );
    categoryMap[cat.slug] = doc._id;
  }
  console.log('Seeded 5 categories.');

  // 4. Seed 30 Products
  for (const p of productsData) {
    const catId = categoryMap[p.categorySlug];
    await Product.findOneAndUpdate(
      { slug: p.slug },
      {
        $set: {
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
          tags: ['toy-zone', p.categorySlug, 'kids'],
          isNewArrival: p.flag === 'new',
          isFeatured: p.flag === 'featured',
          isFlashSale: p.flag === 'flash',
          isPublished: true,
        },
      },
      { upsert: true, new: true }
    );
  }
  console.log('Seeded 30 products (10 New Arrival, 10 Featured, 10 Flash Sale).');

  // 5. Seed Brands
  for (const b of brandsData) {
    await Brand.findOneAndUpdate(
      { slug: b.slug },
      { $set: { name: b.name, slug: b.slug, image: b.image, isActive: true } },
      { upsert: true, new: true }
    );
  }
  console.log('Seeded 6 brands.');

  // 6. Seed FAQs
  await FAQ.deleteMany({});
  await FAQ.insertMany(faqsData);
  console.log('Seeded 5 FAQs.');

  await mongoose.disconnect();
  console.log('Toy Zone seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
