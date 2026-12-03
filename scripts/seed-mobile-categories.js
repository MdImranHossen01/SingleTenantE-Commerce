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

const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const categoryTree = [
  {
    name: 'Smartphones',
    slug: 'smartphones',
    image: '/assets/images/cagetory/mobile/3015da22-b9fa-439f-93d8-4af38a41.webp',
    subs: [
      {
        name: 'Apple iPhone',
        children: ['iPhone 16 Series', 'iPhone 15 Series', 'iPhone 14 Series', 'iPhone 13 Series', 'Pre-Owned iPhones'],
      },
      {
        name: 'Samsung Galaxy',
        children: ['Galaxy S Series', 'Galaxy Z Fold & Flip', 'Galaxy A Series', 'Galaxy M Series', 'Galaxy F Series'],
      },
      {
        name: 'Xiaomi & Redmi',
        children: ['Xiaomi Flagship', 'Redmi Note Series', 'Redmi Budget Series', 'POCO Gaming Series', 'Xiaomi 5G Phones'],
      },
      {
        name: 'OnePlus & Google Pixel',
        children: ['OnePlus Flagship', 'OnePlus Nord Series', 'Pixel 9 Series', 'Pixel 8 Series', 'Pixel A Series'],
      },
      {
        name: 'Vivo, Oppo & Realme',
        children: ['Vivo V & X Series', 'Oppo Reno Series', 'Realme GT & Number', 'Tecno & Infinix', 'Gaming Smartphones'],
      },
    ],
  },
  {
    name: 'Audio & Earbuds',
    slug: 'audio-earbuds',
    image: '/assets/images/cagetory/mobile/93f0370c-5dc0-4957-b5b0-e6b83959.webp',
    subs: [
      {
        name: 'TWS Earbuds',
        children: ['Apple AirPods', 'Samsung Galaxy Buds', 'ANC Noise Cancelling', 'Gaming Low-Latency', 'Budget TWS Earbuds'],
      },
      {
        name: 'Over-Ear Headphones',
        children: ['Wireless ANC Headphones', 'Studio Monitor', 'Gaming Headsets', 'Foldable Travel', 'Wired Hi-Fi Headphones'],
      },
      {
        name: 'Neckbands & Earphones',
        children: ['Magnetic Neckbands', 'Sport Waterproof', 'Type-C Wired Earphones', '3.5mm Wired Earphones', 'Lightning Earphones'],
      },
      {
        name: 'Bluetooth Speakers',
        children: ['Portable Mini Speakers', 'Waterproof Outdoor', 'Party Bass Speakers', 'Smart Home Speakers', 'Desktop Soundbars'],
      },
      {
        name: 'Microphones & Vlogging',
        children: ['Wireless Collar Mics', 'Type-C Lavalier Mics', 'Lightning Vlogging Mics', 'USB Condenser Mics', 'Podcast Audio Kits'],
      },
    ],
  },
  {
    name: 'Smartwatches & Wearables',
    slug: 'smartwatches-wearables',
    image: '/assets/images/cagetory/mobile/e14a4c91-6393-4e39-be17-c9601101.webp',
    subs: [
      {
        name: 'Apple Watch',
        children: ['Watch Ultra Series', 'Watch Series 10', 'Watch Series 9', 'Watch SE', 'Watch Chargers & Docks'],
      },
      {
        name: 'Samsung & Android Watches',
        children: ['Galaxy Watch Ultra', 'Galaxy Watch Classic', 'Google Pixel Watch', 'OnePlus Watch', 'Amazfit & Huawei'],
      },
      {
        name: 'Bluetooth Calling Watches',
        children: ['AMOLED Calling Watches', 'Rugged Outdoor Watches', 'Slim Fashion Watches', 'Budget Smartwatches', 'Kids GPS Watches'],
      },
      {
        name: 'Fitness Trackers',
        children: ['Xiaomi Smart Bands', 'Samsung Galaxy Fit', 'Heart Rate Trackers', 'Sleep & SpO2 Bands', 'Smart Rings'],
      },
      {
        name: 'Watch Straps & Protection',
        children: ['Silicone Sport Bands', 'Milanese Metal Straps', 'Leather Watch Straps', 'Nylon Trail Loops', 'Watch Screen Guards'],
      },
    ],
  },
  {
    name: 'Chargers & Power Banks',
    slug: 'chargers-power-banks',
    image: '/assets/images/cagetory/mobile/5dd4ff3a-a567-4b1b-ad38-95b31d22.webp',
    subs: [
      {
        name: 'Fast Wall Chargers',
        children: ['Apple 20W & 35W PD', 'Samsung 25W & 45W', '65W-100W GaN Chargers', 'Multi-Port Desktop', 'Universal Travel Adapters'],
      },
      {
        name: 'Power Banks',
        children: ['10,000mAh Compact', '20,000mAh Fast Charge', 'MagSafe Magnetic', 'Laptop PD Power Banks', 'Solar Outdoor Power'],
      },
      {
        name: 'Wireless Chargers',
        children: ['MagSafe 15W Pads', '3-in-1 Charging Stands', 'Foldable Travel Pads', 'Desk Wireless Docks', 'Car Wireless Mounts'],
      },
      {
        name: 'Charging & Data Cables',
        children: ['USB-C to USB-C PD', 'USB-C to Lightning', 'Braided Heavy-Duty', '3-in-1 Multi Cables', 'Display & OTG Cables'],
      },
      {
        name: 'Car & Power Strips',
        children: ['Fast Car Chargers', 'Multi-Port Car Adapters', 'Surge Power Strips', 'USB Desktop Hubs', 'Smart Wi-Fi Plugs'],
      },
    ],
  },
  {
    name: 'Cases & Accessories',
    slug: 'cases-accessories',
    image: '/assets/images/cagetory/mobile/4f51375a-a26c-4d1e-82b8-b547c96d.webp',
    subs: [
      {
        name: 'Phone Cases & Covers',
        children: ['MagSafe Clear Cases', 'Silicone & Leather Cases', 'Carbon Fiber Armor', 'Shockproof Rugged', 'Wallet & Kickstand'],
      },
      {
        name: 'Screen & Camera Guards',
        children: ['Tempered Glass 9H', 'Privacy Anti-Spy Glass', 'Matte Gaming Glass', 'UV Curved Screen Guard', 'Sapphire Camera Rings'],
      },
      {
        name: 'Stands, Mounts & Grips',
        children: ['Aluminum Desk Stands', 'MagSafe Ring Holders', 'Car Dashboard Mounts', 'Bike & Moto Mounts', 'Flexible Bed Holders'],
      },
      {
        name: 'Gaming & Cooling',
        children: ['Magnetic Phone Coolers', 'Mobile Gaming Triggers', 'Bluetooth Controllers', 'Finger Sleeves', 'RGB Gaming Stands'],
      },
      {
        name: 'Storage & Content Gear',
        children: ['MicroSD Memory Cards', 'Type-C Flash Drives', 'Smartphone Gimbals', 'Tripods & Selfie Sticks', 'LED Ring Lights'],
      },
    ],
  },
];

async function seed() {
  try {
    console.log('Connecting to bestpricemobileshop MongoDB...');
    await mongoose.connect(mongodbUri);
    console.log('✅ Connected successfully.');

    const deleted = await Category.deleteMany({});
    console.log(`Cleared ${deleted.deletedCount} existing categories.`);

    let parentCount = 0;
    let subCount = 0;
    let childCount = 0;

    for (const parent of categoryTree) {
      const parentDoc = await Category.create({
        name: parent.name,
        slug: parent.slug,
        image: parent.image,
        parentCategory: null,
        isActive: true,
      });
      parentCount++;

      for (const sub of parent.subs) {
        const subSlug = `${parent.slug}-${slugify(sub.name)}`;
        const subDoc = await Category.create({
          name: sub.name,
          slug: subSlug,
          parentCategory: parentDoc._id,
          isActive: true,
        });
        subCount++;

        const childDocs = sub.children.map((childName) => ({
          name: childName,
          slug: `${subSlug}-${slugify(childName)}`,
          parentCategory: subDoc._id,
          isActive: true,
        }));

        await Category.insertMany(childDocs);
        childCount += childDocs.length;
      }
    }

    console.log(`\n🎉 Seeded bestpricemobileshop categories successfully!`);
    console.log(`   - Parent Categories : ${parentCount}`);
    console.log(`   - Sub Categories    : ${subCount}`);
    console.log(`   - Child Categories  : ${childCount}`);
    console.log(`   - Total Categories  : ${parentCount + subCount + childCount}`);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
