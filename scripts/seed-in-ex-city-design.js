const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const envPath = path.join(__dirname, '../.env.in-ex-city-design');
const envContent = fs.readFileSync(envPath, 'utf8');

function getEnv(key) {
  const m = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m && m[1] ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

const mongodbUri = getEnv('MONGODB_URI');
if (!mongodbUri) {
  throw new Error('MONGODB_URI not found in .env.in-ex-city-design');
}

async function uploadLogoToR2() {
  const logoLocalPath = 'C:/Users/IMRAN/Downloads/891290561_1563866225758252_38656.webp';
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

  const key = 'in-ex-city-design/logo.webp';
  await s3.send(
    new PutObjectCommand({
      Bucket: getEnv('R2_BUCKET_NAME'),
      Key: key,
      Body: fs.readFileSync(logoLocalPath),
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  const url = `${getEnv('NEXT_PUBLIC_R2_PUBLIC_URL').replace(/\/$/, '')}/${key}`;
  console.log('Uploaded In-Ex City Design logo to R2:', url);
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
    ratings: { type: Number, default: 4.9 },
    numReviews: { type: Number, default: 16 },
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

// 5 Concise Categories (1-2 words max) for Interior Products
const categoriesData = [
  {
    name: 'Wall Decor',
    slug: 'wall-decor',
    image: '/assets/images/cagetory/clocks.webp',
  },
  {
    name: 'Home Textiles',
    slug: 'home-textiles',
    image: '/assets/images/cagetory/ArongCategory/D-HD-Dept-Thumb-EID2-Full-Launch-23-04-2026-SM.webp',
  },
  {
    name: 'Lighting Decor',
    slug: 'lighting-decor',
    image: '/assets/images/cagetory/accessories_decor.webp',
  },
  {
    name: 'Smart Living',
    slug: 'smart-living',
    image: '/assets/images/products/homeappliance/air_purifier.webp',
  },
  {
    name: 'Gift Accents',
    slug: 'gift-accents',
    image: '/assets/images/cagetory/gift_items.webp',
  },
];

// 30 Products (6 per category: 2 new, 2 featured, 2 flash => 10 New, 10 Featured, 10 Flash)
const productsData = [
  // Category 1: Wall Decor (6)
  {
    name: 'Minimalist Nordic Silent Wall Clock',
    slug: 'inex-minimalist-nordic-wall-clock',
    categorySlug: 'wall-decor',
    price: 2450,
    purchasePrice: 1650,
    sku: 'INEX-WD-001',
    stock: 20,
    image: '/assets/images/cagetory/clocks.webp',
    description: 'Modern silent-sweep Nordic wall clock crafted with brushed metallic rim and minimalist dial, ideal for living rooms and executive offices.',
    flag: 'new',
  },
  {
    name: 'Curated Living Room Accent Set',
    slug: 'inex-curated-living-room-accent-set',
    categorySlug: 'wall-decor',
    price: 4200,
    purchasePrice: 2950,
    sku: 'INEX-WD-002',
    stock: 14,
    image: '/assets/images/ArongSections/D-Left-Living-Box-Banner1_24-02-2026-SM.webp',
    description: 'Designer-curated warm neutral living room decor ensemble blending soft organic textures and timeless architectural elegance.',
    flag: 'new',
  },
  {
    name: 'Artisan Dining Table Styling Decor',
    slug: 'inex-artisan-dining-table-decor',
    categorySlug: 'wall-decor',
    price: 3850,
    purchasePrice: 2700,
    sku: 'INEX-WD-003',
    stock: 16,
    image: '/assets/images/ArongSections/D-Right-Dining-box-banner1-22-07-2025-SM.webp',
    description: 'Refined dining table centerpiece and decorative accents designed to bring warmth and cohesive luxury to modern dining spaces.',
    flag: 'featured',
  },
  {
    name: 'Architectural Decorative Showpiece Set',
    slug: 'inex-architectural-showpiece-set',
    categorySlug: 'wall-decor',
    price: 3200,
    purchasePrice: 2200,
    sku: 'INEX-WD-004',
    stock: 18,
    image: '/assets/images/cagetory/accessories_decor.webp',
    description: 'Sculptural modern decorative showpieces crafted to elevate console tables, bookshelves, and reception desks.',
    flag: 'featured',
  },
  {
    name: 'Warm Neutral Ceramic Vase & Decor Set',
    slug: 'inex-warm-neutral-ceramic-vase-set',
    categorySlug: 'wall-decor',
    price: 2900,
    salePrice: 2250,
    discountRate: 22,
    purchasePrice: 1650,
    sku: 'INEX-WD-005',
    stock: 22,
    image: '/assets/images/cagetory/giftshop/391fd0ff-876b-4ff1-8fea-915dd90a.webp',
    description: 'Matte ceramic centerpiece vase set with organic curved silhouettes that pair seamlessly with dried botanicals and neutral interiors.',
    flag: 'flash',
  },
  {
    name: 'Executive Office Wall & Desk Frame Set',
    slug: 'inex-executive-office-frame-set',
    categorySlug: 'wall-decor',
    price: 2600,
    salePrice: 1990,
    discountRate: 23,
    purchasePrice: 1450,
    sku: 'INEX-WD-006',
    stock: 25,
    image: '/assets/images/cagetory/giftshop/4b121c14-87d2-4a33-a500-53b4fece.webp',
    description: 'Sleek contemporary wall art and desk frame trio designed to give workspaces a polished, inspiring studio atmosphere.',
    flag: 'flash',
  },

  // Category 2: Home Textiles (6)
  {
    name: 'Ivory White Applique Luxury Bedcover',
    slug: 'inex-ivory-white-applique-bedcover',
    categorySlug: 'home-textiles',
    price: 4800,
    purchasePrice: 3450,
    sku: 'INEX-HT-001',
    stock: 15,
    image: '/assets/images/products/arong/ivory-white-applique-bedcover.webp',
    description: 'Handcrafted ivory white cotton bedcover featuring delicate tonal applique artistry for serene, hotel-inspired bedrooms.',
    flag: 'new',
  },
  {
    name: 'Sage Green Floral Designer Bedcover',
    slug: 'inex-sage-green-floral-bedcover',
    categorySlug: 'home-textiles',
    price: 4400,
    purchasePrice: 3150,
    sku: 'INEX-HT-002',
    stock: 18,
    image: '/assets/images/products/arong/sage-green-floral-bedcover.webp',
    description: 'Calming sage green floral cotton bedcover tailored for soft texture, breathable comfort, and botanical bedroom aesthetics.',
    flag: 'new',
  },
  {
    name: 'Emerald Silk Embroidered Cushion Cover',
    slug: 'inex-emerald-silk-cushion-cover',
    categorySlug: 'home-textiles',
    price: 1250,
    purchasePrice: 820,
    sku: 'INEX-HT-003',
    stock: 32,
    image: '/assets/images/products/arong/emerald-silk-embroidered-cushion-cover.webp',
    description: 'Rich emerald silk decorative cushion cover accented with fine embroidery to add a jewel-toned focal point to neutral sofas.',
    flag: 'featured',
  },
  {
    name: 'Terracotta Applique Sofa Cushion Cover',
    slug: 'inex-terracotta-applique-cushion-cover',
    categorySlug: 'home-textiles',
    price: 1150,
    purchasePrice: 760,
    sku: 'INEX-HT-004',
    stock: 30,
    image: '/assets/images/products/arong/terracotta-applique-cushion-cover.webp',
    description: 'Earthy terracotta hand-applique cushion cover crafted to complement warm neutral interiors, wooden furniture, and linen drapes.',
    flag: 'featured',
  },
  {
    name: 'Mustard Jute Woven Textured Cushion Cover',
    slug: 'inex-mustard-jute-cushion-cover',
    categorySlug: 'home-textiles',
    price: 1100,
    salePrice: 850,
    discountRate: 23,
    purchasePrice: 620,
    sku: 'INEX-HT-005',
    stock: 36,
    image: '/assets/images/products/arong/mustard-jute-cushion-cover.webp',
    description: 'Tactile mustard-gold jute blend cushion cover bringing organic warmth and handcrafted texture to living rooms and lounges.',
    flag: 'flash',
  },
  {
    name: 'Indigo Block-Print Cotton Bedcover',
    slug: 'inex-indigo-block-print-bedcover',
    categorySlug: 'home-textiles',
    price: 3950,
    salePrice: 3090,
    discountRate: 22,
    purchasePrice: 2350,
    sku: 'INEX-HT-006',
    stock: 20,
    image: '/assets/images/products/arong/indigo-blue-block-print-bedcover.webp',
    description: 'Artisanal indigo blue hand-block printed cotton bedcover combining crisp geometric motifs with soft everyday durability.',
    flag: 'flash',
  },

  // Category 3: Lighting Decor (6)
  {
    name: 'Warm Ambient Crystal Bedside Lamp',
    slug: 'inex-crystal-bedside-table-lamp',
    categorySlug: 'lighting-decor',
    price: 3450,
    purchasePrice: 2450,
    sku: 'INEX-LD-001',
    stock: 18,
    image: '/assets/images/cagetory/accessories_decor.webp',
    description: 'Elegant golden crystal-base bedside table lamp with soft fabric shade that casts a warm, cozy glow across bedrooms and lounges.',
    flag: 'new',
  },
  {
    name: 'Ultrasonic Ambient LED Mist Humidifier',
    slug: 'inex-ambient-led-mist-humidifier',
    categorySlug: 'lighting-decor',
    price: 2250,
    purchasePrice: 1550,
    sku: 'INEX-LD-002',
    stock: 26,
    image: '/assets/images/products/homeappliance/mist_humidifier.webp',
    description: 'Whisper-quiet aroma diffuser and mist humidifier with soft warm ambient lighting for calm, spa-like home and office spaces.',
    flag: 'new',
  },
  {
    name: 'Crimson Nakshi Kantha Accent Cushion',
    slug: 'inex-crimson-nakshi-kantha-cushion',
    categorySlug: 'lighting-decor',
    price: 1350,
    purchasePrice: 900,
    sku: 'INEX-LD-003',
    stock: 28,
    image: '/assets/images/products/arong/crimson-nakshi-kantha-cushion-cover.webp',
    description: 'Hand-stitched crimson Nakshi Kantha decorative pillow cover adding vibrant heritage character to contemporary seating corners.',
    flag: 'featured',
  },
  {
    name: 'Indigo Block-Print Lounge Cushion',
    slug: 'inex-indigo-block-print-cushion',
    categorySlug: 'lighting-decor',
    price: 1050,
    purchasePrice: 690,
    sku: 'INEX-LD-004',
    stock: 34,
    image: '/assets/images/products/arong/indigo-block-print-cushion-cover.webp',
    description: 'Crisp indigo block-printed cushion cover designed for layered sofa styling and relaxed reading nooks.',
    flag: 'featured',
  },
  {
    name: 'Mustard Handloom Textured Bedcover',
    slug: 'inex-mustard-handloom-bedcover',
    categorySlug: 'lighting-decor',
    price: 4100,
    salePrice: 3190,
    discountRate: 22,
    purchasePrice: 2450,
    sku: 'INEX-LD-005',
    stock: 16,
    image: '/assets/images/products/arong/mustard-yellow-handloom-bedcover.webp',
    description: 'Warm ochre-mustard handloom woven bedcover that pairs beautifully with warm pendant lighting and wooden bedside furniture.',
    flag: 'flash',
  },
  {
    name: 'Crimson Nakshi Heritage Bedcover',
    slug: 'inex-crimson-nakshi-bedcover',
    categorySlug: 'lighting-decor',
    price: 5400,
    salePrice: 4190,
    discountRate: 22,
    purchasePrice: 3250,
    sku: 'INEX-LD-006',
    stock: 12,
    image: '/assets/images/products/arong/crimson-red-nakshi-kantha-bedcover.webp',
    description: 'Statement crimson Nakshi Kantha embroidered bedcover crafted by skilled artisans for luxurious master suites.',
    flag: 'flash',
  },

  // Category 4: Smart Living (6)
  {
    name: 'HEPA Smart Room Air Purifier',
    slug: 'inex-hepa-smart-air-purifier',
    categorySlug: 'smart-living',
    price: 11500,
    purchasePrice: 8400,
    sku: 'INEX-SL-001',
    stock: 12,
    image: '/assets/images/products/homeappliance/air_purifier.webp',
    description: 'Sleek minimalist HEPA air purifier engineered for modern apartments and executive offices—removes dust, allergens, and odors silently.',
    flag: 'new',
  },
  {
    name: 'Smart Autonomous Robot Vacuum Cleaner',
    slug: 'inex-smart-robot-vacuum',
    categorySlug: 'smart-living',
    price: 18500,
    purchasePrice: 13800,
    sku: 'INEX-SL-002',
    stock: 10,
    image: '/assets/images/products/homeappliance/robot_vacuum.webp',
    description: 'Low-profile smart robot vacuum with automated navigation and quiet suction to keep wooden, tile, and carpeted interiors spotless.',
    flag: 'new',
  },
  {
    name: 'Acoustic Minimalist Home Soundbar',
    slug: 'inex-acoustic-home-soundbar',
    categorySlug: 'smart-living',
    price: 7800,
    purchasePrice: 5600,
    sku: 'INEX-SL-003',
    stock: 15,
    image: '/assets/images/products/gadget/soundwave_soundbar.webp',
    description: 'Slim architectural Bluetooth soundbar that blends seamlessly beneath wall-mounted TVs for immersive living room audio.',
    flag: 'featured',
  },
  {
    name: 'Echo Pulse Designer Desk Speaker',
    slug: 'inex-echo-pulse-desk-speaker',
    categorySlug: 'smart-living',
    price: 3600,
    purchasePrice: 2550,
    sku: 'INEX-SL-004',
    stock: 22,
    image: '/assets/images/products/gadget/echo_pulse_speaker.webp',
    description: 'Compact woven-fabric wireless speaker delivering rich 360-degree room sound for study desks, bedrooms, and studios.',
    flag: 'featured',
  },
  {
    name: 'Modern Matte Electric Kettle',
    slug: 'inex-modern-matte-electric-kettle',
    categorySlug: 'smart-living',
    price: 2400,
    salePrice: 1850,
    discountRate: 23,
    purchasePrice: 1350,
    sku: 'INEX-SL-005',
    stock: 28,
    image: '/assets/images/products/homeappliance/electric_kettle.webp',
    description: 'Minimalist fast-boil stainless steel electric kettle designed to complement sleek contemporary kitchen countertops and office pantries.',
    flag: 'flash',
  },
  {
    name: 'Handheld Garment & Drapery Steamer',
    slug: 'inex-garment-drapery-steamer',
    categorySlug: 'smart-living',
    price: 3100,
    salePrice: 2390,
    discountRate: 23,
    purchasePrice: 1750,
    sku: 'INEX-SL-006',
    stock: 24,
    image: '/assets/images/products/homeappliance/garment_steamer.webp',
    description: 'Quick-heat vertical steamer ideal for refreshing linen curtains, bedcovers, upholstery, and everyday wardrobe essentials.',
    flag: 'flash',
  },

  // Category 5: Gift Accents (6)
  {
    name: 'Luxury Housewarming Interior Gift Box',
    slug: 'inex-housewarming-interior-gift-box',
    categorySlug: 'gift-accents',
    price: 3600,
    purchasePrice: 2500,
    sku: 'INEX-GA-001',
    stock: 20,
    image: '/assets/images/cagetory/gift_items.webp',
    description: 'Thoughtfully curated housewarming gift set featuring timeless tabletop decor and warm neutral accents in signature gift packaging.',
    flag: 'new',
  },
  {
    name: 'Designer Tabletop Decor Showcase Piece',
    slug: 'inex-tabletop-decor-showcase-piece',
    categorySlug: 'gift-accents',
    price: 2850,
    purchasePrice: 1950,
    sku: 'INEX-GA-002',
    stock: 22,
    image: '/assets/images/cagetory/giftshop/5a38e70c-d477-47e2-8192-c3d8969c.webp',
    description: 'Refined sculptural desk and coffee-table centerpiece crafted to add artistic balance to home and corporate interiors.',
    flag: 'new',
  },
  {
    name: 'Handcrafted Artisanal Home Gift Hamper',
    slug: 'inex-artisanal-home-gift-hamper',
    categorySlug: 'gift-accents',
    price: 4500,
    purchasePrice: 3200,
    sku: 'INEX-GA-003',
    stock: 15,
    image: '/assets/images/cagetory/ArongCategory/d-gift-crafts-dept-thumb-10-09-2025-sm.webp',
    description: 'Curated artisan craft hamper ideal for weddings, corporate gifting, and new apartment celebrations.',
    flag: 'featured',
  },
  {
    name: 'Studio Desk Organizer & Decor Duo',
    slug: 'inex-studio-desk-organizer-duo',
    categorySlug: 'gift-accents',
    price: 2150,
    purchasePrice: 1450,
    sku: 'INEX-GA-004',
    stock: 26,
    image: '/assets/images/cagetory/giftshop/6cc27c3b-0a3e-4e58-bb62-032480ad.webp',
    description: 'Clean architectural desk organizer and decorative accent duo for clutter-free executive tables and creative workspaces.',
    flag: 'featured',
  },
  {
    name: 'Curated Home Fragrance & Decor Bundle',
    slug: 'inex-home-fragrance-decor-bundle',
    categorySlug: 'gift-accents',
    price: 2750,
    salePrice: 2150,
    discountRate: 22,
    purchasePrice: 1550,
    sku: 'INEX-GA-005',
    stock: 24,
    image: '/assets/images/cagetory/giftshop/b9cfcc9e-8fcf-4a5c-a672-ffe7c370.webp',
    description: 'Harmonious tabletop decor bundle combining calming aesthetics with warm ambient styling for bedrooms and reception lounges.',
    flag: 'flash',
  },
  {
    name: 'Complete Living Room Styling Combo',
    slug: 'inex-living-room-styling-combo',
    categorySlug: 'gift-accents',
    price: 5900,
    salePrice: 4590,
    discountRate: 22,
    purchasePrice: 3500,
    sku: 'INEX-GA-006',
    stock: 14,
    image: '/assets/images/cagetory/combo_packages.webp',
    description: 'Value-packed interior styling combo curated by In-Ex City Design experts to refresh your living space effortlessly.',
    flag: 'flash',
  },
];

const bannersData = [
  {
    title: 'In-Ex City Design — Your Dream, Our Design',
    image: '/assets/images/Banner/banner-home-living-decor.webp',
    link: '/shop',
    primaryBtnText: 'Shop Interior',
    primaryBtnLink: '/shop',
    order: 1,
    isActive: true,
  },
  {
    title: 'Curated Living & Office Decor',
    image: '/assets/images/ArongSections/D-Left-Living-Box-Banner1_24-02-2026-SM.webp',
    link: '/shop',
    primaryBtnText: 'Explore Decor',
    primaryBtnLink: '/shop',
    order: 2,
    isActive: true,
  },
  {
    title: 'Artisan Dining & Home Accents',
    image: '/assets/images/ArongSections/D-Right-Dining-box-banner1-22-07-2025-SM.webp',
    link: '/shop',
    primaryBtnText: 'Shop Now',
    primaryBtnLink: '/shop',
    order: 3,
    isActive: true,
  },
];

const brandsData = [
  { name: 'In-Ex Studio', slug: 'in-ex-studio', image: '/assets/images/cagetory/accessories_decor.webp' },
  { name: 'Nordic Loom', slug: 'nordic-loom', image: '/assets/images/cagetory/ArongCategory/D-HD-Dept-Thumb-EID2-Full-Launch-23-04-2026-SM.webp' },
  { name: 'City Lighting', slug: 'city-lighting', image: '/assets/images/cagetory/clocks.webp' },
  { name: 'Aura Living', slug: 'aura-living', image: '/assets/images/products/homeappliance/air_purifier.webp' },
  { name: 'Artisan Home', slug: 'artisan-home', image: '/assets/images/cagetory/ArongCategory/d-gift-crafts-dept-thumb-10-09-2025-sm.webp' },
  { name: 'Urban Craft', slug: 'urban-craft', image: '/assets/images/cagetory/gift_items.webp' },
];

const faqsData = [
  {
    question: 'What interior products does In-Ex City Design offer?',
    answer: 'We offer curated home and office interior products including designer bedside & table lamps, wall clocks, decorative showpieces, luxury bedcovers & cushion covers, smart living appliances, and housewarming gift accents.',
    order: 1,
  },
  {
    question: 'Where is your office / showroom located in Dhaka?',
    answer: 'You can visit us at 159/1/B, West Kafrul (Mollapara), Agargaon Taltala, Sherbangla Nagar, Dhaka-1207, or order online anytime for doorstep delivery.',
    order: 2,
  },
  {
    question: 'Do you also provide home & office interior design consultation?',
    answer: 'Yes! Alongside our curated interior product store, In-Ex City Design offers complete residential and office interior design solutions. Contact us on WhatsApp (+880 1711-480745) to discuss your space.',
    order: 3,
  },
  {
    question: 'How are fragile decor items and lamps packed for delivery?',
    answer: 'Every lamp, ceramic vase, clock, and fragile showpiece is bubble-wrapped and double-boxed with protective cushioning for safe nationwide delivery across Bangladesh.',
    order: 4,
  },
  {
    question: 'What payment methods and return policy do you offer?',
    answer: 'We accept Cash on Delivery (COD) nationwide as well as bKash, Nagad, and bank transfer. If any item arrives damaged, message us on WhatsApp (+880 1711-480745) within 48 hours for a prompt replacement.',
    order: 5,
  },
];

async function run() {
  const logoUrl = await uploadLogoToR2();

  console.log('Connecting to In-Ex City Design MongoDB...');
  await mongoose.connect(mongodbUri);
  console.log('Connected!');

  // 1. Seed Super Admin & Client Admin
  await User.updateOne(
    { email: 'imranshuvo101@gmail.com' },
    { $set: { name: 'Imran Shuvo', email: 'imranshuvo101@gmail.com', role: 'super_admin' } },
    { upsert: true }
  );
  await User.updateOne(
    { email: 'umar.sohel@gmail.com' },
    {
      $set: {
        name: 'Umar Sohel',
        email: 'umar.sohel@gmail.com',
        phone: '01711480745',
        role: 'admin',
      },
    },
    { upsert: true }
  );
  console.log('Seeded Super Admin & Client Admin users.');

  // 2. Seed GlobalSettings
  const settingsPayload = {
    brandName: 'In-Ex City Design',
    ...(logoUrl ? { logoUrl } : {}),
    contact: {
      phone: '01711480745',
      email: 'umar.sohel@gmail.com',
      address: '159/1/B, West Kafrul (Mollapara), Agargaon Taltala, Sherbangla Nagar, Dhaka, Bangladesh, 1207',
    },
    socialLinks: {
      whatsapp: '8801711480745',
      facebook: 'https://www.facebook.com/inexcitydesign',
    },
    floatingContact: {
      showWhatsapp: true,
      showPhone: true,
      showMessenger: false,
    },
    marqueeText: 'Welcome to In-Ex City Design — Your Dream, Our Design! Curated Interior Decor, Lamps, Wall Art, Home Textiles & Smart Living Essentials Delivered Nationwide.',
    footerDescription: 'In-Ex City Design (Sherbangla Nagar, Dhaka) brings architectural elegance to your home and office with curated interior decor, designer lamps, luxury textiles, smart living essentials, and custom interior styling.',
    metaTitle: 'In-Ex City Design | Luxury Home & Office Interior Products in Dhaka, Bangladesh',
    metaDescription: 'Shop designer bedside lamps, wall decor, showpieces, luxury bedcovers, cushions, and smart living essentials at In-Ex City Design (inexcitydesign.com), Sherbangla Nagar, Dhaka. Fast nationwide delivery.',
    deliveryChargeInsideDhaka: 80,
    deliveryChargeOutsideDhaka: 150,
    freeDeliveryThreshold: 3000,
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
      tags: ['in-ex-city-design', p.categorySlug, 'interior'],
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
  console.log('In-Ex City Design seeding completed successfully!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
