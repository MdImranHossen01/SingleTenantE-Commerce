const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Read .env.new-live-nursing to get MONGODB_URI for new-live-nursing
const envPath = path.join(__dirname, '../.env.new-live-nursing');
let mongodbUri = '';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const match = envContent.match(/^MONGODB_URI=(.*)$/m);
  if (match && match[1]) {
    mongodbUri = match[1].trim().replace(/^['"]|['"]$/g, '');
  }
}

if (!mongodbUri) {
  console.error('❌ MONGODB_URI not found in .env.new-live-nursing');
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
    numReviews: { type: Number, default: 12 },
    views: { type: Number, default: 40 },
    totalSales: { type: Number, default: 8 },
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

const IMG_BASE = '/assets/images/products/medicin and medical device';

// Map all 49 clean product images to the 6 seeded parent categories (+ matching sub/child hints)
const productCatalog = [
  // ── 1. Surgical Items (9 products) ─────────────────────────────────────────
  { file: 'Stainless Steel Surgical Scissors.webp', parentSlug: 'surgical-items', subHint: 'surgical-instruments', price: 850, salePrice: 690, section: 'flash' },
  { file: 'Hemostatic Forceps.webp', parentSlug: 'surgical-items', subHint: 'surgical-instruments', price: 780, salePrice: 640, section: 'featured' },
  { file: 'Surgical Scalpel Set.webp', parentSlug: 'surgical-items', subHint: 'surgical-instruments', price: 950, salePrice: 790, section: 'new' },
  { file: 'Suture Needle Holder.webp', parentSlug: 'surgical-items', subHint: 'suture-and-closure', price: 1150, salePrice: 950, section: 'featured' },
  { file: 'Medical Retractors.webp', parentSlug: 'surgical-items', subHint: 'surgical-instruments', price: 1450, salePrice: 1250, section: 'none' },
  { file: 'Clinical LED Headlight (Surgeon).webp', parentSlug: 'surgical-items', subHint: 'ot-and-clinical-kits', price: 3800, salePrice: 3250, section: 'flash' },
  { file: 'Disposable Surgical Gown.webp', parentSlug: 'surgical-items', subHint: 'ppe-and-protection', price: 420, salePrice: 350, section: 'none' },
  { file: 'Surgical Face Masks Pack.webp', parentSlug: 'surgical-items', subHint: 'ppe-and-protection', price: 280, salePrice: 220, section: 'new' },
  { file: 'Nitrile Gloves Box.webp', parentSlug: 'surgical-items', subHint: 'ppe-and-protection', price: 750, salePrice: 620, section: 'flash' },

  // ── 2. Diagnostic Devices (8 products) ─────────────────────────────────────
  { file: 'Digital Blood Pressure Monitor.webp', parentSlug: 'diagnostic-devices', subHint: 'blood-pressure-monitors', price: 3200, salePrice: 2650, section: 'flash' },
  { file: 'Fingertip Pulse Oximeter.webp', parentSlug: 'diagnostic-devices', subHint: 'pulse-oximeters', price: 1450, salePrice: 1150, section: 'flash' },
  { file: 'Forehead Thermometer.webp', parentSlug: 'diagnostic-devices', subHint: 'thermometers', price: 1650, salePrice: 1350, section: 'featured' },
  { file: 'Glucometer Kit.webp', parentSlug: 'diagnostic-devices', subHint: 'diabetes-and-glucose', price: 1850, salePrice: 1550, section: 'flash' },
  { file: 'Dual-Head Stethoscope.webp', parentSlug: 'diagnostic-devices', subHint: 'stethoscopes-and-ent', price: 2400, salePrice: 1990, section: 'featured' },
  { file: 'Insulin Pen Injector.webp', parentSlug: 'diagnostic-devices', subHint: 'diabetes-and-glucose', price: 2100, salePrice: 1850, section: 'new' },
  { file: 'Cardiology Medicine Vials.webp', parentSlug: 'diagnostic-devices', subHint: 'stethoscopes-and-ent', price: 1250, salePrice: 1090, section: 'none' },
  { file: 'Amoxicillin Antibiotic Bottle.webp', parentSlug: 'diagnostic-devices', subHint: 'weighing-and-fitness', price: 520, salePrice: 460, section: 'none' },

  // ── 3. Respiratory Care (8 products) ───────────────────────────────────────
  { file: 'Asthma Inhaler (Albuterol).webp', parentSlug: 'respiratory-care', subHint: 'breathing-and-spirometry', price: 650, salePrice: 540, section: 'flash' },
  { file: 'Premium Cough Syrup.webp', parentSlug: 'respiratory-care', subHint: 'breathing-and-spirometry', price: 320, salePrice: 270, section: 'new' },
  { file: 'Antihistamine Blister Pack.webp', parentSlug: 'respiratory-care', subHint: 'air-quality-and-humidifiers', price: 180, salePrice: 150, section: 'none' },
  { file: 'Effervescent Vitamin C Tube.webp', parentSlug: 'respiratory-care', subHint: 'air-quality-and-humidifiers', price: 480, salePrice: 390, section: 'featured' },
  { file: 'Sundarbans Wild Honey Jar.webp', parentSlug: 'respiratory-care', subHint: 'breathing-and-spirometry', price: 950, salePrice: 820, section: 'featured' },
  { file: 'Apple Cider Vinegar Bottle.webp', parentSlug: 'respiratory-care', subHint: 'air-quality-and-humidifiers', price: 780, salePrice: 680, section: 'new' },
  { file: 'Omega-3 Fish Oil Softgels.webp', parentSlug: 'respiratory-care', subHint: 'oxygen-therapy', price: 1350, salePrice: 1150, section: 'featured' },
  { file: 'Multivitamin Gummy Bears.webp', parentSlug: 'respiratory-care', subHint: 'nebulizers', price: 890, salePrice: 760, section: 'none' },

  // ── 4. Mobility & Orthopedic (8 products) ──────────────────────────────────
  { file: 'Foldable Wheelchair.webp', parentSlug: 'mobility-orthopedic', subHint: 'wheelchairs', price: 11500, salePrice: 9800, section: 'flash' },
  { file: 'Aluminum Crutches.webp', parentSlug: 'mobility-orthopedic', subHint: 'walkers-and-canes', price: 1950, salePrice: 1650, section: 'featured' },
  { file: 'Ergonomic Walking Cane.webp', parentSlug: 'mobility-orthopedic', subHint: 'walkers-and-canes', price: 1150, salePrice: 950, section: 'new' },
  { file: 'Cervical Neck Collar.webp', parentSlug: 'mobility-orthopedic', subHint: 'orthopedic-braces', price: 780, salePrice: 650, section: 'flash' },
  { file: 'Orthopedic Knee Sleeve.webp', parentSlug: 'mobility-orthopedic', subHint: 'orthopedic-braces', price: 850, salePrice: 690, section: 'featured' },
  { file: 'Pain Relief Gel Tube.webp', parentSlug: 'mobility-orthopedic', subHint: 'physiotherapy-and-rehab', price: 340, salePrice: 290, section: 'none' },
  { file: 'Pregnancy Support Pillow.webp', parentSlug: 'mobility-orthopedic', subHint: 'hospital-beds-and-mattresses', price: 2450, salePrice: 2050, section: 'new' },
  { file: 'Post-Pregnancy Belly Band.webp', parentSlug: 'mobility-orthopedic', subHint: 'orthopedic-braces', price: 1250, salePrice: 1050, section: 'none' },

  // ── 5. Wound & Hygiene (8 products) ────────────────────────────────────────
  { file: 'Home First Aid Kit Box.webp', parentSlug: 'wound-hygiene', subHint: 'first-aid-kits', price: 1650, salePrice: 1350, section: 'flash' },
  { file: 'Medical Bandages Roll.webp', parentSlug: 'wound-hygiene', subHint: 'bandages-and-dressings', price: 240, salePrice: 190, section: 'none' },
  { file: 'Alcohol Prep Pads Box.webp', parentSlug: 'wound-hygiene', subHint: 'antiseptics-and-disinfectants', price: 320, salePrice: 260, section: 'new' },
  { file: 'Advanced Healing Ointment.webp', parentSlug: 'wound-hygiene', subHint: 'antiseptics-and-disinfectants', price: 460, salePrice: 390, section: 'featured' },
  { file: 'Antacid Chewable Tablets.webp', parentSlug: 'wound-hygiene', subHint: 'first-aid-kits', price: 220, salePrice: 185, section: 'none' },
  { file: 'Organic Baby Wipes.webp', parentSlug: 'wound-hygiene', subHint: 'adult-and-patient-hygiene', price: 290, salePrice: 240, section: 'none' },
  { file: 'Organic Bamboo Diapers.webp', parentSlug: 'wound-hygiene', subHint: 'adult-and-patient-hygiene', price: 1150, salePrice: 980, section: 'none' },
  { file: 'Diaper Rash Cream.webp', parentSlug: 'wound-hygiene', subHint: 'adult-and-patient-hygiene', price: 480, salePrice: 410, section: 'none' },

  // ── 6. Nursing Services & Mother/Baby Care (8 products) ────────────────────
  { file: 'Electric Breast Pump Kit.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 4200, salePrice: 3650, section: 'new' },
  { file: 'Bamboo Breast Pads.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 620, salePrice: 520, section: 'none' },
  { file: 'Maternity Stretch Mark Cream.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 890, salePrice: 750, section: 'none' },
  { file: 'Glass Baby Bottle.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 740, salePrice: 620, section: 'none' },
  { file: 'Infant Formula Milk Tin.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 1850, salePrice: 1650, section: 'new' },
  { file: 'Organic Baby Cereal.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 540, salePrice: 470, section: 'none' },
  { file: 'Baby Shampoo & Wash.webp', parentSlug: 'nursing-services', subHint: 'elderly-home-care', price: 490, salePrice: 420, section: 'none' },
  { file: 'Silicone Baby Pacifiers.webp', parentSlug: 'nursing-services', subHint: 'mother-and-baby-care', price: 360, salePrice: 295, section: 'none' },
];

async function seed() {
  try {
    console.log('Connecting to new-live-nursing MongoDB...');
    await mongoose.connect(mongodbUri);
    console.log('✅ Connected successfully.');

    const allCategories = await Category.find({}).lean();
    if (allCategories.length === 0) {
      throw new Error('No categories found in DB! Run scripts/seed-nursing-categories.js first.');
    }

    const byId = new Map(allCategories.map((c) => [c._id.toString(), c]));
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

    const docs = [];
    let flashCount = 0;
    let newCount = 0;
    let featuredCount = 0;

    productCatalog.forEach((item, idx) => {
      const parentCat = bySlug.get(item.parentSlug);
      if (!parentCat) {
        throw new Error(`Parent category not found for slug: ${item.parentSlug}`);
      }

      const subCats = childrenByParent.get(parentCat._id.toString()) || [];
      let chosenSub =
        subCats.find((s) => s.slug.includes(item.subHint)) ||
        subCats[idx % Math.max(1, subCats.length)];

      const childCats = chosenSub ? childrenByParent.get(chosenSub._id.toString()) || [] : [];
      const chosenChild = childCats.length > 0 ? childCats[idx % childCats.length] : null;

      const categoryIds = [parentCat._id];
      if (chosenSub) categoryIds.push(chosenSub._id);
      if (chosenChild) categoryIds.push(chosenChild._id);

      const name = item.file.replace(/\.webp$/i, '');
      const slug = slugify(name);
      const imagePath = encodeURI(`${IMG_BASE}/${item.file}`);
      const discountRate = item.salePrice
        ? Math.round(((item.price - item.salePrice) / item.price) * 100)
        : 0;

      const isFlashSale = item.section === 'flash';
      const isNewArrival = item.section === 'new';
      const isFeatured = item.section === 'featured';

      if (isFlashSale) flashCount++;
      if (isNewArrival) newCount++;
      if (isFeatured) featuredCount++;

      docs.push({
        name,
        slug,
        description: `Certified medical-grade ${name} supplied by New Live Nursing Care Giver. Quality-checked for safe clinical and home healthcare use with fast delivery across Bangladesh.`,
        price: item.price,
        salePrice: item.salePrice,
        purchasePrice: Math.round((item.salePrice || item.price) * 0.65),
        discountRate,
        sku: `NLN-${String(idx + 1).padStart(3, '0')}`,
        stock: 20 + ((idx * 7) % 60),
        categories: categoryIds,
        tags: [
          parentCat.name.toLowerCase(),
          ...(chosenSub ? [chosenSub.name.toLowerCase()] : []),
          ...(chosenChild ? [chosenChild.name.toLowerCase()] : []),
          'medical wellness',
          'new live nursing',
        ],
        images: [imagePath],
        attributes: [
          { key: 'Category', value: parentCat.name },
          ...(chosenSub ? [{ key: 'Sub Category', value: chosenSub.name }] : []),
          { key: 'Grade', value: 'Clinical / Home Care' },
          { key: 'Warranty / Quality', value: '100% Authentic & Verified' },
        ],
        isFlashSale,
        isNewArrival,
        isFeatured,
        isPublished: true,
        ratings: Number((4.5 + ((idx % 5) * 0.1)).toFixed(1)),
        numReviews: 5 + ((idx * 3) % 28),
        views: 45 + idx * 11,
        totalSales: 6 + ((idx * 5) % 35),
      });
    });

    await Product.insertMany(docs);

    console.log(`\n🎉 Seeded ${docs.length} products into new-live-nursing successfully!`);
    console.log(`   - Flash Sale  : ${flashCount}`);
    console.log(`   - New Arrival : ${newCount}`);
    console.log(`   - Featured    : ${featuredCount}`);
    console.log(`   - Regular     : ${docs.length - flashCount - newCount - featuredCount}`);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
