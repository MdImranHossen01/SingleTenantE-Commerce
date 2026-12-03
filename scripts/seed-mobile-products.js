const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Read .env.bestpricemobileshop to get MONGODB_URI
const envPath = path.join(__dirname, '../.env.bestpricemobileshop');
let mongodbUri = '';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const match = envContent.match(/^MONGODB_URI=(.*)$/m);
  if (match && match[1]) {
    mongodbUri = match[1].trim().replace(/^['"]|['"]$/g, '');
  }
}

if (!mongodbUri) {
  console.error('❌ MONGODB_URI not found in .env.bestpricemobileshop');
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
    numReviews: { type: Number, default: 14 },
    views: { type: Number, default: 60 },
    totalSales: { type: Number, default: 10 },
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

const IMG_BASE = '/assets/images/products/Mobile and accessories';

// 25 curated mobile & accessory products:
// Exactly 10 Flash Sale, 10 Featured, 10 New Arrival, and 10 Discounted!
const productCatalog = [
  // ── 1. Smartphones (5 products) ────────────────────────────────────────────
  {
    name: 'iPhone 16 Pro Max Desert Titanium 256GB',
    file: '1d868a69-ea59-451c-b8df-24e2614e.webp',
    parentSlug: 'smartphones',
    subHint: 'apple-iphone',
    price: 168000,
    salePrice: 158500, // Discounted #1
    isFlashSale: true,  // Flash #1
    isFeatured: true,   // Featured #1
    isNewArrival: true, // New #1
  },
  {
    name: 'Samsung Galaxy S24 Ultra Titanium Gray 256GB',
    file: '438df38a-4754-45b7-8a8e-a018fa79.webp',
    parentSlug: 'smartphones',
    subHint: 'samsung-galaxy',
    price: 132000,
    salePrice: 121900, // Discounted #2
    isFlashSale: true,  // Flash #2
    isFeatured: true,   // Featured #2
    isNewArrival: false,
  },
  {
    name: 'Google Pixel 9 Pro Obsidian 256GB',
    file: '2196abe4-085a-428d-a048-8f75ad12.webp',
    parentSlug: 'smartphones',
    subHint: 'oneplus-and-google-pixel',
    price: 118000,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: true,   // Featured #3
    isNewArrival: true, // New #2
  },
  {
    name: 'iPhone 15 Pro Max Natural Titanium 256GB',
    file: '24064ebb-e297-4747-9fdc-912a97c2.webp',
    parentSlug: 'smartphones',
    subHint: 'apple-iphone',
    price: 146000,
    salePrice: 138000, // Discounted #3
    isFlashSale: true,  // Flash #3
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'iPhone 15 Pro Blue Titanium 128GB',
    file: '2c58c129-e6a0-42fa-ac13-e2864c10.webp',
    parentSlug: 'smartphones',
    subHint: 'apple-iphone',
    price: 128000,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #3
  },

  // ── 2. Audio & Earbuds (4 products) ────────────────────────────────────────
  {
    name: 'AirPods Pro 2nd Gen USB-C ANC',
    file: 'd59e4325-8f76-4709-8cf5-04017401.webp',
    parentSlug: 'audio-earbuds',
    subHint: 'tws-earbuds',
    price: 27500,
    salePrice: 24900, // Discounted #4
    isFlashSale: true, // Flash #4
    isFeatured: true,  // Featured #4
    isNewArrival: false,
  },
  {
    name: 'Sony WH-1000XM5 Wireless ANC Headphones',
    file: '6a5b79fd-cf44-4fc3-a473-54f7f2d1.webp',
    parentSlug: 'audio-earbuds',
    subHint: 'over-ear-headphones',
    price: 38500,
    salePrice: 34900, // Discounted #5
    isFlashSale: true, // Flash #5
    isFeatured: true,  // Featured #5
    isNewArrival: false,
  },
  {
    name: 'Samsung Galaxy Buds 3 Pro Silver',
    file: '2c521edc-ac3c-4219-888b-36666c08.webp',
    parentSlug: 'audio-earbuds',
    subHint: 'tws-earbuds',
    price: 21500,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: true,   // Featured #6
    isNewArrival: true, // New #4
  },
  {
    name: 'JBL Flip 6 Portable Waterproof Speaker',
    file: 'c0c33a28-6e86-4405-a9be-bb7b8711.webp',
    parentSlug: 'audio-earbuds',
    subHint: 'bluetooth-speakers',
    price: 13800,
    salePrice: 11900, // Discounted #6
    isFlashSale: true, // Flash #6
    isFeatured: false,
    isNewArrival: false,
  },

  // ── 3. Smartwatches & Wearables (4 products) ───────────────────────────────
  {
    name: 'Apple Watch Ultra 2 Titanium 49mm',
    file: '7215c5cf-f86f-4f2c-a16d-6afd8d21.webp',
    parentSlug: 'smartwatches-wearables',
    subHint: 'apple-watch',
    price: 94500,
    salePrice: 88900, // Discounted #7
    isFlashSale: true,  // Flash #7
    isFeatured: true,   // Featured #7
    isNewArrival: true, // New #5
  },
  {
    name: 'Samsung Galaxy Watch 7 Classic Leather',
    file: 'd3c42d4f-d9a3-4b4f-9dff-4fcdc9d8.webp',
    parentSlug: 'smartwatches-wearables',
    subHint: 'samsung-and-android-watches',
    price: 34500,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: true,   // Featured #8
    isNewArrival: true, // New #6
  },
  {
    name: 'Xiaomi Smart Band 9 Pro AMOLED',
    file: '3e9daa78-dcb5-4b3f-94b8-40d618e6.webp',
    parentSlug: 'smartwatches-wearables',
    subHint: 'fitness-trackers',
    price: 6800,
    salePrice: 5950, // Discounted #8
    isFlashSale: true, // Flash #8
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Amazfit GTR 4 Chronograph Smartwatch',
    file: '414b2341-6975-4a8e-a325-3f539948.webp',
    parentSlug: 'smartwatches-wearables',
    subHint: 'bluetooth-calling-watches',
    price: 18900,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #7
  },

  // ── 4. Chargers & Power Banks (4 products) ─────────────────────────────────
  {
    name: 'Anker 65W 3-Port GaN Fast Charger',
    file: '9e0acdac-aeec-4cd3-9bf7-be81a557.webp',
    parentSlug: 'chargers-power-banks',
    subHint: 'fast-wall-chargers',
    price: 4200,
    salePrice: 3650, // Discounted #9
    isFlashSale: true, // Flash #9
    isFeatured: true,  // Featured #9
    isNewArrival: false,
  },
  {
    name: 'Baseus 20000mAh 65W PD Power Bank',
    file: 'c1372bfc-ce3e-48f1-8b02-87142792.webp',
    parentSlug: 'chargers-power-banks',
    subHint: 'power-banks',
    price: 4850,
    salePrice: 4190, // Discounted #10
    isFlashSale: true, // Flash #10
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Apple MagSafe 15W Wireless Charger',
    file: '2a059df3-5720-48cd-b579-be5d8ddf.webp',
    parentSlug: 'chargers-power-banks',
    subHint: 'wireless-chargers',
    price: 5200,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: true,   // Featured #10
    isNewArrival: true, // New #8
  },
  {
    name: 'UGREEN 100W Braided USB-C Fast Cable',
    file: '459d9515-0dd6-472a-84fe-28f6573a.webp',
    parentSlug: 'chargers-power-banks',
    subHint: 'charging-and-data-cables',
    price: 950,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },

  // ── 5. Cases & Accessories (8 products) ────────────────────────────────────
  {
    name: 'Carbon Fiber MagSafe Armor Case',
    file: '2188d7cd-b2df-469e-9511-cab21205.webp',
    parentSlug: 'cases-accessories',
    subHint: 'phone-cases-and-covers',
    price: 1850,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #9
  },
  {
    name: 'Ultra-Slim Aramid Fiber MagSafe Case',
    file: 'f0331bf0-9b1e-4db9-89db-b49e5388.webp',
    parentSlug: 'cases-accessories',
    subHint: 'phone-cases-and-covers',
    price: 2250,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: '9H Privacy Tempered Glass with Tray',
    file: '06678928-17d3-4e7d-9cf6-d85128d1.webp',
    parentSlug: 'cases-accessories',
    subHint: 'screen-and-camera-guards',
    price: 750,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Full-Edge 9H Anti-Spy Screen Protector',
    file: '521ebc23-ce4a-4684-b657-aae807bd.webp',
    parentSlug: 'cases-accessories',
    subHint: 'screen-and-camera-guards',
    price: 890,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Aluminum Foldable Desk Phone Stand',
    file: 'eb87b2a0-0424-4ece-92bc-c4de45ab.webp',
    parentSlug: 'cases-accessories',
    subHint: 'stands-mounts-and-grips',
    price: 1450,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: true, // New #10
  },
  {
    name: 'Heavy-Duty CNC Aluminum Hinge Stand',
    file: 'cb92a2e8-3a41-4dce-a810-13841228.webp',
    parentSlug: 'cases-accessories',
    subHint: 'stands-mounts-and-grips',
    price: 1650,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Magnetic RGB Mobile Cooling Fan',
    file: '095a03cc-599b-4946-82dd-62564525.webp',
    parentSlug: 'cases-accessories',
    subHint: 'gaming-and-cooling',
    price: 2150,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
  {
    name: 'Semiconductor Pro Mobile Gaming Cooler',
    file: 'f2b63ea0-88f0-49f2-a534-f54a5411.webp',
    parentSlug: 'cases-accessories',
    subHint: 'gaming-and-cooling',
    price: 2650,
    salePrice: undefined,
    isFlashSale: false,
    isFeatured: false,
    isNewArrival: false,
  },
];

async function seed() {
  try {
    console.log('Connecting to bestpricemobileshop MongoDB...');
    await mongoose.connect(mongodbUri);
    console.log('✅ Connected successfully.');

    const allCategories = await Category.find({}).lean();
    if (allCategories.length === 0) {
      throw new Error('No categories found in DB! Run scripts/seed-mobile-categories.js first.');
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
        description: `100% authentic ${item.name} with official warranty from Best Price Mobile Shop. Quality-verified original gadget with fast cash-on-delivery across Bangladesh.`,
        price: item.price,
        ...(hasDiscount ? { salePrice: item.salePrice, discountRate } : {}),
        purchasePrice: Math.round((item.salePrice || item.price) * 0.8),
        sku: `BPM-${String(idx + 1).padStart(3, '0')}`,
        stock: 15 + ((idx * 5) % 45),
        categories: categoryIds,
        tags: [
          parentCat.name.toLowerCase(),
          ...(chosenSub ? [chosenSub.name.toLowerCase()] : []),
          ...(chosenChild ? [chosenChild.name.toLowerCase()] : []),
          'best price mobile shop',
          'official warranty',
        ],
        images: [encodeURI(`${IMG_BASE}/${item.file}`)],
        attributes: [
          { key: 'Category', value: parentCat.name },
          ...(chosenSub ? [{ key: 'Sub Category', value: chosenSub.name }] : []),
          { key: 'Authenticity', value: '100% Genuine & Sealed' },
          { key: 'Warranty', value: 'Official Warranty Included' },
        ],
        isFlashSale: item.isFlashSale,
        isFeatured: item.isFeatured,
        isNewArrival: item.isNewArrival,
        isPublished: true,
        ratings: Number((4.6 + ((idx % 4) * 0.1)).toFixed(1)),
        numReviews: 8 + ((idx * 4) % 32),
        views: 75 + idx * 17,
        totalSales: 10 + ((idx * 6) % 40),
      };
    });

    await Product.insertMany(docs);

    console.log(`\n🎉 Seeded ${docs.length} products into bestpricemobileshop successfully!`);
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
