const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env.bismillah-electronics-26');
const envContent = fs.readFileSync(envPath, 'utf8');
const mongoMatch = envContent.match(/^MONGODB_URI=(.*)$/m);
if (!mongoMatch || !mongoMatch[1]) {
  throw new Error('MONGODB_URI not found in .env.bismillah-electronics-26');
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
    numReviews: { type: Number, default: 14 },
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
    name: 'Air Conditioners',
    slug: 'air-conditioners',
    image: '/assets/images/cagetory/AC/32863835-b252-4f00-a970-57a94cc4.webp',
  },
  {
    name: 'Kitchen Appliances',
    slug: 'kitchen-appliances',
    image: '/assets/images/cagetory/elctriccooker/2f9a94d5-f878-418f-89bc-9ac35291.webp',
  },
  {
    name: 'Home Care',
    slug: 'home-care',
    image: '/assets/images/products/homeappliance/robot_vacuum.webp',
  },
  {
    name: 'Smart Lighting',
    slug: 'smart-lighting',
    image: '/assets/images/products/technology/smart_wifi_led_bulb_e27.webp',
  },
  {
    name: 'Power Gadgets',
    slug: 'power-gadgets',
    image: '/assets/images/products/technology/smart_power_strip_4_outlet.webp',
  },
];

// 30 products total: 6 per category -> 10 New Arrival, 10 Featured, 10 Flash Sale
const productsData = [
  // Category 1: Air Conditioners (6 products)
  {
    name: 'Walton Inverna 1.5 Ton Inverter AC',
    slug: 'walton-inverna-1-5-ton-inverter-ac',
    categorySlug: 'air-conditioners',
    brand: 'Walton',
    price: 68500,
    purchasePrice: 59000,
    sku: 'BE-AC-001',
    stock: 12,
    image: '/assets/images/products/AC/0f2b8bfe-1e07-43c1-9f7c-df54da4e.webp',
    description: 'Walton Inverna 1.5 Ton smart inverter split AC with ultra-low power consumption, turbo cooling, frost clean, and 10-year compressor warranty.',
    flag: 'new',
  },
  {
    name: 'Marcel 1.5 Ton Intelligent Inverter AC',
    slug: 'marcel-1-5-ton-intelligent-inverter-ac',
    categorySlug: 'air-conditioners',
    brand: 'Marcel',
    price: 64900,
    purchasePrice: 55500,
    sku: 'BE-AC-002',
    stock: 10,
    image: '/assets/images/products/AC/19c11438-3d00-49d0-aa33-dba231f7.webp',
    description: 'Marcel 1.5 Ton split inverter air conditioner engineered with R-32 eco refrigerant, copper condenser, and wide voltage operation for Bangladesh homes.',
    flag: 'new',
  },
  {
    name: 'Minister 1.5 Ton Super Saver Inverter AC',
    slug: 'minister-1-5-ton-super-saver-inverter-ac',
    categorySlug: 'air-conditioners',
    brand: 'Minister',
    price: 62500,
    purchasePrice: 53500,
    sku: 'BE-AC-003',
    stock: 9,
    image: '/assets/images/products/AC/1a3976b0-7421-4c92-8edd-b3cc7fc1.webp',
    description: 'Minister Super Saver 1.5 Ton inverter split AC with fast 30-second cool-down, anti-dust filter, silent sleep mode, and official brand warranty.',
    flag: 'featured',
  },
  {
    name: 'Singer Green Inverter 1.5 Ton Split AC',
    slug: 'singer-green-inverter-1-5-ton-split-ac',
    categorySlug: 'air-conditioners',
    brand: 'Singer',
    price: 69900,
    purchasePrice: 60500,
    sku: 'BE-AC-004',
    stock: 8,
    image: '/assets/images/products/AC/207a1678-f561-4eb2-b1d4-a170bfb0.webp',
    description: 'Singer Green Inverter 1.5 Ton AC delivering up to 60% energy savings, golden fin anti-corrosion protection, and whisper-quiet operation.',
    flag: 'featured',
  },
  {
    name: 'Konka 1 Ton Smart Inverter Split AC',
    slug: 'konka-1-ton-smart-inverter-split-ac',
    categorySlug: 'air-conditioners',
    brand: 'Konka',
    price: 54500,
    salePrice: 48900,
    purchasePrice: 44500,
    discountRate: 10,
    sku: 'BE-AC-005',
    stock: 11,
    image: '/assets/images/products/AC/3a232cae-dcbb-43e7-9d2e-e80d9f98.webp',
    description: 'Konka 1 Ton inverter split AC ideal for bedrooms with 4D airflow, auto-restart after power outage, and high-efficiency rotary compressor.',
    flag: 'flash',
  },
  {
    name: 'Vision 2 Ton Heavy Duty Inverter AC',
    slug: 'vision-2-ton-heavy-duty-inverter-ac',
    categorySlug: 'air-conditioners',
    brand: 'Vision',
    price: 82000,
    salePrice: 74500,
    purchasePrice: 67500,
    discountRate: 9,
    sku: 'BE-AC-006',
    stock: 6,
    image: '/assets/images/products/AC/4f3cb5e3-6518-4233-ab8f-188a3bb2.webp',
    description: 'Vision 2 Ton heavy-duty inverter air conditioner built for large living rooms and offices with rapid cooling and 100% pure copper tubing.',
    flag: 'flash',
  },

  // Category 2: Kitchen Appliances (6 products)
  {
    name: 'Walton Multi-Function Digital Rice Cooker',
    slug: 'walton-multi-function-digital-rice-cooker',
    categorySlug: 'kitchen-appliances',
    brand: 'Walton',
    price: 4250,
    purchasePrice: 3300,
    sku: 'BE-KA-001',
    stock: 28,
    image: '/assets/images/products/cooker-electronics/1b085625-a54e-4bda-b21a-97f884db.webp',
    description: 'Walton 2.8L automatic rice cooker with non-stick inner pot, steamer basket, auto keep-warm mode, and durable stainless steel lid.',
    flag: 'new',
  },
  {
    name: 'Vision Smart Touch Digital Air Fryer',
    slug: 'vision-smart-touch-digital-air-fryer',
    categorySlug: 'kitchen-appliances',
    brand: 'Vision',
    price: 7800,
    purchasePrice: 6100,
    sku: 'BE-KA-002',
    stock: 20,
    image: '/assets/images/products/homeappliance/digital_air_fryer.webp',
    description: 'Vision 5.5L oil-free digital air fryer with rapid 360-degree hot air circulation, 8 preset cooking programs, and dishwasher-safe non-stick basket.',
    flag: 'new',
  },
  {
    name: 'Singer Heavy Duty Glass Jar Blender',
    slug: 'singer-heavy-duty-glass-jar-blender',
    categorySlug: 'kitchen-appliances',
    brand: 'Singer',
    price: 4650,
    purchasePrice: 3600,
    sku: 'BE-KA-003',
    stock: 25,
    image: '/assets/images/products/homeappliance/glass_blender.webp',
    description: 'Singer 750W high-speed kitchen blender with thickened glass jar, stainless steel 6-blade assembly, and multi-speed pulse control for spices and smoothies.',
    flag: 'featured',
  },
  {
    name: 'Marcel Stainless Steel Electric Kettle 1.8L',
    slug: 'marcel-stainless-steel-electric-kettle-1-8l',
    categorySlug: 'kitchen-appliances',
    brand: 'Marcel',
    price: 1650,
    purchasePrice: 1150,
    sku: 'BE-KA-004',
    stock: 40,
    image: '/assets/images/products/homeappliance/electric_kettle.webp',
    description: 'Marcel 1.8L rapid-boil electric kettle crafted from food-grade 304 stainless steel with boil-dry protection and 360-degree cordless base.',
    flag: 'featured',
  },
  {
    name: 'Konka 2-Slice Pop-Up Bread Toaster',
    slug: 'konka-2-slice-pop-up-bread-toaster',
    categorySlug: 'kitchen-appliances',
    brand: 'Konka',
    price: 2850,
    salePrice: 2290,
    purchasePrice: 1800,
    discountRate: 20,
    sku: 'BE-KA-005',
    stock: 30,
    image: '/assets/images/products/homeappliance/bread_toaster.webp',
    description: 'Konka compact 2-slice electric toaster with 6 browning control levels, cancel/reheat buttons, and removable crumb tray for quick breakfasts.',
    flag: 'flash',
  },
  {
    name: 'Minister Electric Multi-Purpose Food Chopper',
    slug: 'minister-electric-multi-purpose-food-chopper',
    categorySlug: 'kitchen-appliances',
    brand: 'Minister',
    price: 3200,
    salePrice: 2590,
    purchasePrice: 2050,
    discountRate: 19,
    sku: 'BE-KA-006',
    stock: 24,
    image: '/assets/images/products/homeappliance/food_chopper.webp',
    description: 'Minister electric meat and vegetable chopper with dual stainless steel blades, 2L durable bowl, and one-touch safety operation.',
    flag: 'flash',
  },

  // Category 3: Home Care (6 products)
  {
    name: 'Walton Smart HEPA Air Purifier',
    slug: 'walton-smart-hepa-air-purifier',
    categorySlug: 'home-care',
    brand: 'Walton',
    price: 14500,
    purchasePrice: 11800,
    sku: 'BE-HC-001',
    stock: 15,
    image: '/assets/images/products/homeappliance/air_purifier.webp',
    description: 'True HEPA-13 air purifier capturing 99.97% of dust, allergens, and smoke with real-time air quality sensor and quiet night mode.',
    flag: 'new',
  },
  {
    name: 'Singer Auto Smart Robot Vacuum Cleaner',
    slug: 'singer-auto-smart-robot-vacuum-cleaner',
    categorySlug: 'home-care',
    brand: 'Singer',
    price: 21500,
    purchasePrice: 17500,
    sku: 'BE-HC-002',
    stock: 10,
    image: '/assets/images/products/homeappliance/robot_vacuum.webp',
    description: 'Intelligent robotic floor cleaner with strong suction, anti-drop sensors, slim under-furniture design, and automatic docking recharge.',
    flag: 'new',
  },
  {
    name: 'Vision Handheld Steam Garment Steamer',
    slug: 'vision-handheld-steam-garment-steamer',
    categorySlug: 'home-care',
    brand: 'Vision',
    price: 3650,
    purchasePrice: 2750,
    sku: 'BE-HC-003',
    stock: 26,
    image: '/assets/images/products/homeappliance/garment_steamer.webp',
    description: 'Fast 30-second heat-up handheld garment steamer safe for cotton, silk, and panjabi fabrics with detachable water tank and continuous steam.',
    flag: 'featured',
  },
  {
    name: 'Konka Ultrasonic Cool Mist Humidifier',
    slug: 'konka-ultrasonic-cool-mist-humidifier',
    categorySlug: 'home-care',
    brand: 'Konka',
    price: 3900,
    purchasePrice: 2950,
    sku: 'BE-HC-004',
    stock: 22,
    image: '/assets/images/products/homeappliance/mist_humidifier.webp',
    description: 'Whisper-quiet ultrasonic room humidifier ideal for air-conditioned bedrooms with adjustable mist control and automatic shut-off.',
    flag: 'featured',
  },
  {
    name: 'Marcel Rechargeable Lint & Fabric Shaver',
    slug: 'marcel-rechargeable-lint-fabric-shaver',
    categorySlug: 'home-care',
    brand: 'Marcel',
    price: 1250,
    salePrice: 950,
    purchasePrice: 700,
    discountRate: 24,
    sku: 'BE-HC-005',
    stock: 45,
    image: '/assets/images/products/homeappliance/fabric_shaver.webp',
    description: 'Rechargeable electric fabric shaver that safely removes lint and fuzz from sweaters, blankets, and upholstery in seconds.',
    flag: 'flash',
  },
  {
    name: 'Minister Electric Induction Hot Plate Cooker',
    slug: 'minister-electric-induction-hot-plate-cooker',
    categorySlug: 'home-care',
    brand: 'Minister',
    price: 4950,
    salePrice: 4190,
    purchasePrice: 3450,
    discountRate: 15,
    sku: 'BE-HC-006',
    stock: 19,
    image: '/assets/images/products/cooker-electronics/1f74281a-c7db-4a38-9db4-40800123.webp',
    description: 'Minister 2000W crystal-glass electric induction cooker with digital LED timer, child safety lock, and rapid energy-efficient heating.',
    flag: 'flash',
  },

  // Category 4: Smart Lighting (6 products)
  {
    name: 'Walton Smart Wi-Fi LED Bulb E27',
    slug: 'walton-smart-wifi-led-bulb-e27',
    categorySlug: 'smart-lighting',
    brand: 'Walton',
    price: 890,
    purchasePrice: 620,
    sku: 'BE-SL-001',
    stock: 60,
    image: '/assets/images/products/technology/smart_wifi_led_bulb_e27.webp',
    description: 'App-controlled 12W smart Wi-Fi LED bulb with adjustable warm-to-cool white and RGB color modes, scheduling, and voice assistant support.',
    flag: 'new',
  },
  {
    name: 'Vision Modern Touch RGB Desk Lamp',
    slug: 'vision-modern-touch-rgb-desk-lamp',
    categorySlug: 'smart-lighting',
    brand: 'Vision',
    price: 2150,
    purchasePrice: 1550,
    sku: 'BE-SL-002',
    stock: 32,
    image: '/assets/images/products/technology/modern_rgb_desk_lamp.webp',
    description: 'Eye-care foldable LED study and office desk lamp with stepless dimming, touch control base, and ambient RGB accent light.',
    flag: 'new',
  },
  {
    name: 'Marcel Smart Touch Wi-Fi Wall Switch',
    slug: 'marcel-smart-touch-wifi-wall-switch',
    categorySlug: 'smart-lighting',
    brand: 'Marcel',
    price: 1850,
    purchasePrice: 1320,
    sku: 'BE-SL-003',
    stock: 35,
    image: '/assets/images/products/technology/smart_wifi_light_switch.webp',
    description: 'Tempered glass smart touch wall switch with mobile app remote control, timer schedules, and overload safety protection.',
    flag: 'featured',
  },
  {
    name: 'Konka Waterproof Outdoor LED Floodlight',
    slug: 'konka-waterproof-outdoor-led-floodlight',
    categorySlug: 'smart-lighting',
    brand: 'Konka',
    price: 2950,
    purchasePrice: 2150,
    sku: 'BE-SL-004',
    stock: 24,
    image: '/assets/images/products/technology/smart_outdoor_floodlight.webp',
    description: 'IP66 weatherproof high-lumen outdoor LED floodlight with aluminum heat sink ideal for gates, shops, rooftops, and courtyards.',
    flag: 'featured',
  },
  {
    name: 'Singer Motion Sensor Auto Night Light',
    slug: 'singer-motion-sensor-auto-night-light',
    categorySlug: 'smart-lighting',
    brand: 'Singer',
    price: 750,
    salePrice: 590,
    purchasePrice: 410,
    discountRate: 21,
    sku: 'BE-SL-005',
    stock: 50,
    image: '/assets/images/products/technology/smart_motion_sensor_night_light.webp',
    description: 'Auto-sensing warm LED night light with PIR motion detection for hallways, stairs, and bedrooms with low power consumption.',
    flag: 'flash',
  },
  {
    name: 'Minister RGBIC Smart Ambient LED Strip',
    slug: 'minister-rgbic-smart-ambient-led-strip',
    categorySlug: 'smart-lighting',
    brand: 'Minister',
    price: 1650,
    salePrice: 1290,
    purchasePrice: 920,
    discountRate: 22,
    sku: 'BE-SL-006',
    stock: 38,
    image: '/assets/images/products/technology/rgbic_smart_led_strip_light.webp',
    description: '5-meter smart RGBIC LED strip light with music sync, mobile app controller, and strong adhesive backing for TV and ceiling decor.',
    flag: 'flash',
  },

  // Category 5: Power Gadgets (6 products)
  {
    name: 'Walton 4-Outlet Smart Surge Power Strip',
    slug: 'walton-4-outlet-smart-surge-power-strip',
    categorySlug: 'power-gadgets',
    brand: 'Walton',
    price: 1950,
    purchasePrice: 1420,
    sku: 'BE-PG-001',
    stock: 42,
    image: '/assets/images/products/technology/smart_power_strip_4_outlet.webp',
    description: 'Heavy-duty 4-outlet universal surge protector power strip with 3 fast USB charging ports, fire-retardant body, and master overload switch.',
    flag: 'new',
  },
  {
    name: 'Vision Smart Wi-Fi Energy Monitor Plug',
    slug: 'vision-smart-wifi-energy-monitor-plug',
    categorySlug: 'power-gadgets',
    brand: 'Vision',
    price: 1350,
    purchasePrice: 950,
    sku: 'BE-PG-002',
    stock: 48,
    image: '/assets/images/products/technology/smart-wifi-plug-adapter.webp',
    description: '16A smart Wi-Fi socket plug that lets you turn appliances on/off remotely from your phone and track real-time electricity consumption.',
    flag: 'new',
  },
  {
    name: 'Marcel Universal Fast Travel Adapter',
    slug: 'marcel-universal-fast-travel-adapter',
    categorySlug: 'power-gadgets',
    brand: 'Marcel',
    price: 1450,
    purchasePrice: 1020,
    sku: 'BE-PG-003',
    stock: 36,
    image: '/assets/images/products/technology/universal_smart_travel_adapter.webp',
    description: 'All-in-one international travel power adapter supporting UK/EU/US/AU sockets with dual USB-C & USB-A fast charging safety fuse.',
    flag: 'featured',
  },
  {
    name: 'Singer Dual-Port Fast USB Wall Charger',
    slug: 'singer-dual-port-fast-usb-wall-charger',
    categorySlug: 'power-gadgets',
    brand: 'Singer',
    price: 1150,
    purchasePrice: 780,
    sku: 'BE-PG-004',
    stock: 55,
    image: '/assets/images/products/technology/smart_usb_wall_charger.webp',
    description: 'Compact 33W PD + QC3.0 dual-port fast wall charger with built-in over-voltage and temperature protection.',
    flag: 'featured',
  },
  {
    name: 'Konka 20000mAh Ultra-Slim Power Bank',
    slug: 'konka-20000mah-ultra-slim-power-bank',
    categorySlug: 'power-gadgets',
    brand: 'Konka',
    price: 2650,
    salePrice: 2150,
    purchasePrice: 1680,
    discountRate: 19,
    sku: 'BE-PG-005',
    stock: 30,
    image: '/assets/images/products/technology/ultra-slim-power-bank.webp',
    description: 'High-capacity 20000mAh slim lithium-polymer power bank with 22.5W two-way fast charging and digital battery percentage display.',
    flag: 'flash',
  },
  {
    name: 'Minister 64-in-1 Precision Electronics Tool Kit',
    slug: 'minister-64-in-1-precision-electronics-tool-kit',
    categorySlug: 'power-gadgets',
    brand: 'Minister',
    price: 1850,
    salePrice: 1450,
    purchasePrice: 1080,
    discountRate: 22,
    sku: 'BE-PG-006',
    stock: 34,
    image: '/assets/images/products/technology/precision_screwdriver_set_64_in_1.webp',
    description: 'Magnetic 64-in-1 precision screwdriver and electronics maintenance kit for repairing appliances, laptops, and household gadgets.',
    flag: 'flash',
  },
];

// 6 Client Brands (exact brands requested by client)
const brandsData = [
  { name: 'Walton', slug: 'walton', image: '/assets/images/products/AC/0f2b8bfe-1e07-43c1-9f7c-df54da4e.webp' },
  { name: 'Marcel', slug: 'marcel', image: '/assets/images/products/AC/19c11438-3d00-49d0-aa33-dba231f7.webp' },
  { name: 'Konka', slug: 'konka', image: '/assets/images/products/AC/3a232cae-dcbb-43e7-9d2e-e80d9f98.webp' },
  { name: 'Vision', slug: 'vision', image: '/assets/images/products/homeappliance/digital_air_fryer.webp' },
  { name: 'Minister', slug: 'minister', image: '/assets/images/products/AC/1a3976b0-7421-4c92-8edd-b3cc7fc1.webp' },
  { name: 'Singer', slug: 'singer', image: '/assets/images/products/AC/207a1678-f561-4eb2-b1d4-a170bfb0.webp' },
];

const faqsData = [
  {
    question: 'Are all products at Bismillah Electronics 100% genuine with official brand warranty?',
    answer: 'Yes! Bismillah Electronics (New Bismillah Electronics & Technology) is an authorized showroom and Walton Exclusive Distributor offering 100% authentic Walton, Marcel, Konka, Vision, Minister, and Singer appliances with official brand warranty cards.',
    order: 1,
  },
  {
    question: 'How fast is home delivery in Noakhali and across Bangladesh?',
    answer: 'We provide fast same-day or next-day delivery across Noakhali Sadar and nearby areas, and 2–4 business days nationwide delivery via trusted couriers.',
    order: 2,
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We accept Cash on Delivery (COD), bKash, Nagad, Rocket, and direct bank transfer. You can also visit our showroom directly for in-store purchase.',
    order: 3,
  },
  {
    question: 'Do you provide AC installation and after-sales warranty support?',
    answer: 'Yes, we assist with official brand AC installation and full after-sales warranty claims for Walton, Marcel, Konka, Vision, Minister, and Singer products.',
    order: 4,
  },
  {
    question: 'Where is Bismillah Electronics showroom located and how can I contact you?',
    answer: 'Visit us at Sonali Bank Songlogno, Main Road, Udoy Sadur Hat, Sadar, Noakhali. Call or WhatsApp us at 01830-001034 or 01625-992545.',
    order: 5,
  },
];

async function run() {
  console.log('Connecting to Bismillah Electronics MongoDB...');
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
    { email: 'support@bismillahelectronics26.com' },
    {
      $set: {
        name: 'Md. Sumon (Bismillah Electronics)',
        email: 'support@bismillahelectronics26.com',
        phone: '01830001034',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'Bismillah Electronics',
    contact: {
      phone: '01830-001034, 01625-992545',
      email: 'support@bismillahelectronics26.com',
      address: 'Sonali Bank Songlogno, Main Road, Udoy Sadur Hat, Sadar, Noakhali',
    },
    socialLinks: {
      whatsapp: '8801830001034',
      facebook: '',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to Bismillah Electronics (Walton Exclusive Distributor) — Genuine Walton, Marcel, Konka, Vision, Minister & Singer Home Appliances with Official Warranty! Call/WhatsApp: 01830-001034.',
    footerDescription: 'New Bismillah Electronics & Technology (M/S Bismillah Electronics) — Your trusted Walton Exclusive Distributor and multi-brand showroom at Udoy Sadur Hat, Sadar, Noakhali for genuine Walton, Marcel, Konka, Vision, Minister, and Singer home appliances.',
    metaTitle: 'Bismillah Electronics | Walton, Marcel, Konka, Vision, Minister & Singer Showroom Noakhali',
    metaDescription: 'Shop 100% authentic Walton, Marcel, Konka, Vision, Minister & Singer ACs, kitchen appliances, home care, and smart electronics at Bismillah Electronics, Udoy Sadur Hat, Sadar, Noakhali.',
    deliveryChargeInsideDhaka: 80,
    deliveryChargeOutsideDhaka: 150,
    freeDeliveryThreshold: 10000,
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

  // 3. Seed 5 Categories (clear stale demo categories first)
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

  // 4. Seed 30 Products (clear stale demo products first)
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
      tags: ['bismillah-electronics', p.brand.toLowerCase(), p.categorySlug],
      attributes: [{ key: 'Brand', value: p.brand }],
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
  console.log('Seeded 6 brands (Walton, Marcel, Konka, Vision, Minister, Singer).');

  // 6. Seed 5 FAQs
  await FAQ.deleteMany({});
  await FAQ.insertMany(faqsData);
  console.log('Seeded 5 FAQs.');

  await mongoose.disconnect();
  console.log('Bismillah Electronics seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
