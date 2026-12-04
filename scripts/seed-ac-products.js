const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Read .env.ac-servicing-dhaka to get MONGODB_URI
const envPath = path.join(__dirname, '../.env.ac-servicing-dhaka');
let mongodbUri = '';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const match = envContent.match(/^MONGODB_URI=(.*)$/m);
  if (match && match[1]) {
    mongodbUri = match[1].trim().replace(/^['"]|['"]$/g, '');
  }
}

if (!mongodbUri) {
  console.error('❌ MONGODB_URI not found in .env.ac-servicing-dhaka');
  process.exit(1);
}

const CategorySchema = new mongoose.Schema({
  name: String,
  slug: String,
  parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
});
const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);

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
    stock: { type: Number, required: true, default: 25 },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true }],
    tags: [{ type: String }],
    images: [{ type: String }],
    attributes: [{ key: { type: String }, value: { type: String } }],
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isFlashSale: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    ratings: { type: Number, default: 4.8 },
    numReviews: { type: Number, default: 16 },
    views: { type: Number, default: 70 },
    totalSales: { type: Number, default: 12 },
  },
  { timestamps: true }
);
const Product = mongoose.models.Product || mongoose.model('Product', ProductSchema);

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const IMG_BASE = '/assets/images/products/AC';

// 20 curated AC units, services, spare parts & accessories
// Exactly 10 Flash Sale, 10 Featured, 10 New Arrival!
const productCatalog = [
  // ── 1. Air Conditioners (4) ────────────────────────────────────────────────
  {
    name: '1.5 Ton Inverter Split Air Conditioner',
    file: '3a232cae-dcbb-43e7-9d2e-e80d9f98.webp',
    parentSlug: 'air-conditioners',
    subHint: 'inverter-split-ac',
    price: 72000,
    salePrice: 66500,
    isFlashSale: true,  // Flash #1
    isFeatured: true,   // Featured #1
    isNewArrival: true, // New #1
    description:
      'Energy-efficient 1.5 Ton DC Inverter Split AC engineered for Bangladesh summers. Features up to 60% electricity savings, eco-friendly R32 refrigerant, copper condenser, whisper-quiet sleep mode, and fast turbo cooling. Includes official compressor warranty and Dhaka home delivery.',
  },
  {
    name: '2 Ton Heavy-Duty Non-Inverter Split AC',
    file: '0f2b8bfe-1e07-43c1-9f7c-df54da4e.webp',
    parentSlug: 'air-conditioners',
    subHint: 'non-inverter-split-ac',
    price: 78000,
    salePrice: 73500,
    isFlashSale: true,  // Flash #2
    isFeatured: true,   // Featured #2
    isNewArrival: false,
    description:
      'Powerful 2 Ton tropicalized Split Air Conditioner (Indoor + Outdoor complete set) ideal for large living rooms, offices, and showrooms. Built with 100% pure copper coils, anti-corrosive blue-fin coating, and rapid 4-way air swing for uniform room cooling.',
  },
  {
    name: '4-Way Ceiling Cassette Air Conditioner (3 Ton)',
    file: '72f99276-43d5-473b-9573-d93faa44.webp',
    parentSlug: 'air-conditioners',
    subHint: 'commercial-and-cassette-ac',
    price: 165000,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: true,   // Featured #3
    isNewArrival: true, // New #2
    description:
      'Commercial-grade 3 Ton 4-Way Ceiling Cassette AC delivering 360-degree uniform airflow for corporate offices, restaurants, clinics, and showrooms. Features built-in drain pump, low-noise fan assembly, and sleek flush ceiling design.',
  },
  {
    name: '1 Ton Portable Room Air Conditioner',
    file: '207a1678-f561-4eb2-b1d4-a170bfb0.webp',
    parentSlug: 'air-conditioners',
    subHint: 'window-and-portable-ac',
    price: 46500,
    salePrice: 42900,
    isFlashSale: true,  // Flash #3
    isFeatured: false,
    isNewArrival: true, // New #3
    description:
      'Compact 1 Ton standing Portable Air Conditioner with smooth 360° caster wheels—no permanent wall drilling required. Combines cooling, dehumidifying, and fan modes with digital touch controls and easy window exhaust kit.',
  },

  // ── 2. AC Servicing & Cleaning (4) ─────────────────────────────────────────
  {
    name: 'Split AC Jet Wash Deep Cleaning Service',
    file: '576edea5-711e-4133-a62f-ebb7593e.webp',
    parentSlug: 'ac-servicing-cleaning',
    subHint: 'deep-cleaning-and-jet-wash',
    price: 1500,
    salePrice: 1200,
    isFlashSale: true,  // Flash #4
    isFeatured: true,   // Featured #4
    isNewArrival: false,
    description:
      'Same-day professional Split AC Deep Cleaning with high-pressure jet wash and mess-free waterproof service cover bag. Removes stubborn dust, mold, and bacteria from evaporator coils, filters, blower wheel, and drain line—boosting cooling performance and lowering electricity bills across Dhaka.',
  },
  {
    name: 'AC Foam Wash & Master Overhaul Service',
    file: 'da6c4cf5-7c14-47dc-996c-69d8d63b.webp',
    parentSlug: 'ac-servicing-cleaning',
    subHint: 'deep-cleaning-and-jet-wash',
    price: 2200,
    salePrice: 1850,
    isFlashSale: true,  // Flash #5
    isFeatured: true,   // Featured #5
    isNewArrival: true, // New #4
    description:
      'Complete anti-bacterial Foam Wash & Master Overhaul for 1 to 2 Ton Split ACs. Uses specialized coil-safe foaming cleaner plus high-pressure flushing of both indoor and outdoor units, drain pipe clearing, and full cooling-temperature & ampere check.',
  },
  {
    name: 'Split AC Installation & Shifting Service',
    file: 'd8245ce6-3027-4421-ad09-39d5a035.webp',
    parentSlug: 'ac-servicing-cleaning',
    subHint: 'ac-installation-and-shifting',
    price: 3000,
    salePrice: 2500,
    isFlashSale: false,
    isFeatured: true,   // Featured #6
    isNewArrival: false,
    description:
      'Expert Split AC Installation, Uninstallation, or Complete Shifting anywhere in Dhaka. Performed by trained technicians with spirit-level precision mounting, proper vacuuming, flare-nut sealing, leak testing, and post-installation cooling verification.',
  },
  {
    name: 'Outdoor AC Condenser Pressure Wash Service',
    file: '19c11438-3d00-49d0-aa33-dba231f7.webp',
    parentSlug: 'ac-servicing-cleaning',
    subHint: 'deep-cleaning-and-jet-wash',
    price: 1000,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #5
    description:
      'Dedicated high-pressure wash for outdoor AC condenser coils, fan blades, and compressor compartment. Clears trapped city dust and debris to prevent compressor overheating, reduce power draw, and restore peak summer cooling.',
  },

  // ── 3. Gas Refill & Repair (4) ─────────────────────────────────────────────
  {
    name: 'R32 Inverter AC Full Gas Recharge Service',
    file: 'abc19e5b-b474-4ea9-be06-904f2c2d.webp',
    parentSlug: 'gas-refill-repair',
    subHint: 'ac-gas-recharge',
    price: 4200,
    salePrice: 3650,
    isFlashSale: true,  // Flash #6
    isFeatured: true,   // Featured #7
    isNewArrival: false,
    description:
      '100% pure R32 refrigerant full gas recharge for 1–2 Ton Inverter Split ACs. Includes system pressure check, vacuuming before charging, calibrated manifold PSI verification, and 30-day service warranty across Dhaka.',
  },
  {
    name: 'R410A Split AC Full Gas Refill Service',
    file: '66f75715-5818-4f45-a980-d9822a88.webp',
    parentSlug: 'gas-refill-repair',
    subHint: 'ac-gas-recharge',
    price: 4600,
    salePrice: 4100,
    isFlashSale: true,  // Flash #7
    isFeatured: false,
    isNewArrival: true, // New #6
    description:
      'Genuine R410A eco-refrigerant complete refill using digital manifold gauges for accurate superheat and subcooling balance. Ideal for restoring weak cooling on 1.5 Ton and 2 Ton Split & Inverter air conditioners.',
  },
  {
    name: 'AC Copper Pipe Leak Detection & Brazing Service',
    file: '939c9ef3-6cb2-4c9e-87ee-aba73915.webp',
    parentSlug: 'gas-refill-repair',
    subHint: 'cooling-and-leak-repair',
    price: 1800,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
    description:
      'Precision nitrogen pressure testing and electronic leak detection to locate pinhole leaks in copper tubing, flare joints, or coils, followed by durable silver-alloy brazing so your AC stops losing gas.',
  },
  {
    name: 'Inverter AC PCB Diagnostic & Repair Service',
    file: 'ede1d6c5-5397-4cf7-8f1a-6ba7c58e.webp',
    parentSlug: 'gas-refill-repair',
    subHint: 'pcb-and-electrical-repair',
    price: 3500,
    salePrice: 2950,
    isFlashSale: true,  // Flash #8
    isFeatured: true,   // Featured #8
    isNewArrival: false,
    description:
      'Component-level diagnostic and repair service for indoor and outdoor Inverter AC PCB boards (Gree, Daikin, General, Midea, LG, Samsung, Walton). Fixes power-surge faults, error codes, IPM failures, and sensor issues at a fraction of new board cost.',
  },

  // ── 4. AC Spare Parts (4) ──────────────────────────────────────────────────
  {
    name: '1.5 Ton Rotary AC Compressor Unit',
    file: 'c76837e6-bc20-4620-8338-1f8f4020.webp',
    parentSlug: 'ac-spare-parts',
    subHint: 'compressors',
    price: 15500,
    salePrice: 14200,
    isFlashSale: true,  // Flash #9
    isFeatured: true,   // Featured #9
    isNewArrival: false,
    description:
      'Brand-new heavy-duty 1.5 Ton Rotary AC Compressor built for high-ambient tropical climates. Compatible with R32/R410A/R22 systems (model-matched on order), featuring sealed copper terminals, low vibration, and reliable long-life cooling.',
  },
  {
    name: 'Universal Split AC Inverter PCB Control Board',
    file: 'c44d5bf4-3ce5-4c7e-acee-271f4b75.webp',
    parentSlug: 'ac-spare-parts',
    subHint: 'pcb-and-control-boards',
    price: 4800,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #7
    description:
      'High-reliability Split AC Inverter PCB Control Board with heavy aluminum heatsink, surge protection, and plug-and-play sensor/motor connectors. Tested for stable compressor frequency modulation and fan control.',
  },
  {
    name: 'Copper Blue-Fin AC Evaporator Coil (1.5 Ton)',
    file: 'c356ad12-7d8a-4430-849e-b761070a.webp',
    parentSlug: 'ac-spare-parts',
    subHint: 'coils-and-heat-exchangers',
    price: 6800,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #8
    description:
      'Genuine 100% pure copper indoor evaporator coil with hydrophilic anti-corrosion blue aluminum fins. Maximizes heat transfer efficiency and resists moisture oxidation for rapid, long-lasting cooling.',
  },
  {
    name: 'Outdoor AC Condenser Fan Motor & Blade Set',
    file: '8836bd68-894b-4366-a4d4-15f2d6f6.webp',
    parentSlug: 'ac-spare-parts',
    subHint: 'motors-fans-and-blowers',
    price: 3400,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
    description:
      'Complete outdoor condenser fan motor paired with balanced 3-blade axial fan propeller. Features copper-wound thermally protected stator and sealed bearings for quiet, continuous heat dissipation.',
  },

  // ── 5. AC Accessories & Installation (4) ───────────────────────────────────
  {
    name: 'Insulated AC Copper Pipe Roll (10 Feet)',
    file: 'c914e6cf-5624-4c45-be00-9e0255cf.webp',
    parentSlug: 'ac-accessories-installation',
    subHint: 'copper-pipes-and-insulation',
    price: 2600,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #9
    description:
      '10-foot pre-insulated thick-gauge pure copper refrigerant pipe set (1/4" & 1/2" or 3/8") with precision flared brass nuts and weather-resistant foam insulation sleeve—ready for leak-free Split AC installation.',
  },
  {
    name: 'Heavy-Duty Powder-Coated Outdoor AC Wall Bracket',
    file: '4f3cb5e3-6518-4233-ab8f-188a3bb2.webp',
    parentSlug: 'ac-accessories-installation',
    subHint: 'brackets-and-stands',
    price: 1150,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
    description:
      'Rust-proof white powder-coated steel outdoor AC wall mounting bracket pair with reinforced diagonal cross-brace and heavy-duty stainless anchor bolts. Supports 1 Ton to 2.5 Ton outdoor condenser units up to 120 kg.',
  },
  {
    name: 'Universal Digital Split AC Remote Control',
    file: 'b1a59ff8-1168-463f-b7bb-f2ef26e9.webp',
    parentSlug: 'ac-accessories-installation',
    subHint: 'remotes-and-smart-controls',
    price: 550,
    salePrice: 450,
    isFlashSale: true,  // Flash #10
    isFeatured: false,
    isNewArrival: false,
    description:
      '1000-in-1 Universal Digital AC Remote Control compatible with Gree, General, Daikin, Midea, Haier, LG, Samsung, Walton, and more. Features crisp backlit LCD screen, auto-code search, timer, and fast cooling shortcuts.',
  },
  {
    name: '5kVA Automatic AC Voltage Stabilizer',
    file: '1a3976b0-7421-4c92-8edd-b3cc7fc1.webp',
    parentSlug: 'ac-accessories-installation',
    subHint: 'stabilizers-and-protection',
    price: 6900,
    salePrice: 6250,
    isFlashSale: false,
    isFeatured: true,   // Featured #10
    isNewArrival: true, // New #10
    description:
      'Wall-mountable 5kVA Automatic Voltage Stabilizer designed to protect 1.5 Ton and 2 Ton air conditioners from voltage fluctuations and power surges. Features digital input/output voltage display, intelligent time-delay start, and high/low voltage cut-off.',
  },
];

async function seed() {
  try {
    console.log('Connecting to ac-servicing-dhaka MongoDB...');
    await mongoose.connect(mongodbUri);
    console.log('✅ Connected successfully.');

    const allCategories = await Category.find({}).lean();
    if (allCategories.length === 0) {
      throw new Error('No categories found in DB! Run scripts/seed-ac-categories.js first.');
    }

    const bySlug = new Map(allCategories.map((c) => [c.slug, c]));
    const childrenByParent = new Map();
    for (const c of allCategories) {
      if (c.parentCategory) {
        const pid = c.parentCategory.toString();
        if (!childrenByParent.has(pid)) childrenByParent.set(pid, []);
        childrenByParent.get(pid).push(c);
      }
    }

    const deleted = await Product.deleteMany({});
    console.log(`Cleared ${deleted.deletedCount} existing products.`);

    let flashCount = 0;
    let featuredCount = 0;
    let newCount = 0;
    let discountedCount = 0;

    const docs = productCatalog.map((item, idx) => {
      const parentCat = bySlug.get(item.parentSlug);
      if (!parentCat) {
        throw new Error(`Parent category not found: ${item.parentSlug}`);
      }

      const subCats = childrenByParent.get(parentCat._id.toString()) || [];
      const chosenSub =
        subCats.find((s) => s.slug.includes(item.subHint)) ||
        subCats[idx % Math.max(1, subCats.length)];

      const childCats = chosenSub ? childrenByParent.get(chosenSub._id.toString()) || [] : [];
      const chosenChild = childCats.length > 0 ? childCats[idx % childCats.length] : null;

      const categoryIds = [parentCat._id];
      if (chosenSub) categoryIds.push(chosenSub._id);
      if (chosenChild) categoryIds.push(chosenChild._id);

      const hasDiscount = typeof item.salePrice === 'number' && item.salePrice < item.price;
      const discountRate = hasDiscount
        ? Math.round(((item.price - item.salePrice) / item.price) * 100)
        : 0;

      if (item.isFlashSale) flashCount++;
      if (item.isFeatured) featuredCount++;
      if (item.isNewArrival) newCount++;
      if (hasDiscount) discountedCount++;

      return {
        name: item.name,
        slug: slugify(item.name),
        description: item.description,
        price: item.price,
        ...(hasDiscount ? { salePrice: item.salePrice, discountRate } : {}),
        purchasePrice: Math.round((item.salePrice || item.price) * 0.72),
        sku: `ASD-${String(idx + 1).padStart(3, '0')}`,
        stock: 20 + ((idx * 5) % 40),
        categories: categoryIds,
        tags: [
          parentCat.name.toLowerCase(),
          ...(chosenSub ? [chosenSub.name.toLowerCase()] : []),
          ...(chosenChild ? [chosenChild.name.toLowerCase()] : []),
          'ac service dhaka',
          'same day service',
        ],
        images: [encodeURI(`${IMG_BASE}/${item.file}`)],
        attributes: [
          { key: 'Category', value: parentCat.name },
          ...(chosenSub ? [{ key: 'Sub Category', value: chosenSub.name }] : []),
          { key: 'Service Area', value: 'All Over Dhaka' },
          { key: 'Warranty', value: 'Service & Authenticity Guaranteed' },
        ],
        isFlashSale: item.isFlashSale,
        isFeatured: item.isFeatured,
        isNewArrival: item.isNewArrival,
        isPublished: true,
        ratings: Number((4.7 + ((idx % 3) * 0.1)).toFixed(1)),
        numReviews: 10 + ((idx * 4) % 35),
        views: 85 + idx * 14,
        totalSales: 12 + ((idx * 5) % 45),
      };
    });

    await Product.insertMany(docs);

    console.log(`\n🎉 Seeded ${docs.length} products/services into ac-servicing-dhaka successfully!`);
    console.log(`   - Flash Sale  : ${flashCount}`);
    console.log(`   - Featured    : ${featuredCount}`);
    console.log(`   - New Arrival : ${newCount}`);
    console.log(`   - Discounted  : ${discountedCount}`);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
