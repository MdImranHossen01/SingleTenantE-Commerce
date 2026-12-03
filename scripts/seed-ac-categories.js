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
    name: 'Air Conditioners',
    slug: 'air-conditioners',
    image: '/assets/images/cagetory/AC/344bb835-cc37-4311-ac7a-f0e35a60.webp',
    subs: [
      {
        name: 'Inverter Split AC',
        children: ['1 Ton Inverter AC', '1.5 Ton Inverter AC', '2 Ton Inverter AC', '2.5 Ton Inverter AC', 'Wi-Fi Smart Inverter'],
      },
      {
        name: 'Non-Inverter Split AC',
        children: ['1 Ton Non-Inverter', '1.5 Ton Non-Inverter', '2 Ton Non-Inverter', 'Heavy Duty Tropical', 'Budget Split AC'],
      },
      {
        name: 'Commercial & Cassette AC',
        children: ['4-Way Cassette AC', 'Ceiling Suspended AC', 'Floor Standing AC', 'Ducted Central AC', 'VRF / VRV Systems'],
      },
      {
        name: 'Window & Portable AC',
        children: ['1 Ton Window AC', '1.5 Ton Window AC', 'Portable Room AC', 'Air Coolers', 'Dehumidifiers'],
      },
      {
        name: 'Top AC Brands',
        children: ['Gree Air Conditioners', 'General & Daikin', 'Midea & Haier', 'Samsung & LG', 'Walton & Minister'],
      },
    ],
  },
  {
    name: 'AC Servicing & Cleaning',
    slug: 'ac-servicing-cleaning',
    image: '/assets/images/cagetory/AC/7d9bd7fb-264b-49d0-ace6-6063b4d4.webp',
    subs: [
      {
        name: 'Deep Cleaning & Jet Wash',
        children: ['Split AC Jet Wash', 'Foam & Jet Deep Clean', 'Master Overhaul Wash', 'Outdoor Condenser Wash', 'Cassette AC Jet Wash'],
      },
      {
        name: 'AC Installation & Shifting',
        children: ['New Split AC Install', 'AC Uninstallation', 'Complete AC Shifting', 'Outdoor Unit Relocation', 'Commercial AC Setup'],
      },
      {
        name: 'Annual Maintenance (AMC)',
        children: ['Home Annual Plan', 'Office Monthly AMC', 'Corporate Building AMC', 'Restaurant & Shop AMC', 'Pre-Summer Tune-Up'],
      },
      {
        name: 'Water Leak & Drainage',
        children: ['Indoor Water Leak Fix', 'Drain Pipe Flushing', 'Drain Pan Replacement', 'Condensate Pump Setup', 'Anti-Mold Treatment'],
      },
      {
        name: 'Filter & Air Quality',
        children: ['Filter Deep Sanitization', 'Anti-Bacterial Coil Spray', 'Odor Removal Service', 'Airflow Balancing', 'Blower Wheel Cleaning'],
      },
    ],
  },
  {
    name: 'Gas Refill & Repair',
    slug: 'gas-refill-repair',
    image: '/assets/images/cagetory/AC/da272924-22db-4ca1-a35d-af6bbca1.webp',
    subs: [
      {
        name: 'AC Gas Recharge',
        children: ['R32 Full Gas Refill', 'R410A Full Gas Refill', 'R22 Gas Refill', 'Gas Top-Up Service', 'Vacuuming & Pressure Test'],
      },
      {
        name: 'Cooling & Leak Repair',
        children: ['Nitrogen Leak Detection', 'Copper Brazing & Weld', 'Evaporator Leak Fix', 'Condenser Coil Repair', 'Flare Nut Replacement'],
      },
      {
        name: 'PCB & Electrical Repair',
        children: ['Inverter PCB Repair', 'Non-Inverter PCB Fix', 'Display Board Repair', 'Capacitor Replacement', 'Power Surge Recovery'],
      },
      {
        name: 'Compressor & Motor Repair',
        children: ['Compressor Replacement', 'Overload Protector Fix', 'Indoor Blower Motor Fix', 'Outdoor Fan Motor Fix', 'Vibration & Noise Fix'],
      },
      {
        name: 'Inspection & Diagnostics',
        children: ['Same-Day Inspection', 'Error Code Diagnosis', 'Ampere & Cooling Check', 'Thermostat Calibration', 'Emergency 24/7 Repair'],
      },
    ],
  },
  {
    name: 'AC Spare Parts',
    slug: 'ac-spare-parts',
    image: '/assets/images/cagetory/AC/9e56acb2-b776-4130-82bc-97cd8164.webp',
    subs: [
      {
        name: 'Compressors',
        children: ['1 Ton Rotary Compressor', '1.5 Ton Rotary Compressor', '2 Ton Rotary Compressor', 'Inverter DC Compressors', 'Scroll Compressors'],
      },
      {
        name: 'PCB & Control Boards',
        children: ['Universal AC PCB Kit', 'Inverter Outdoor PCB', 'Indoor Main PCB Board', 'LED Display Sensors', 'Temperature Thermistors'],
      },
      {
        name: 'Coils & Heat Exchangers',
        children: ['Indoor Evaporator Coils', 'Outdoor Condenser Coils', '4-Way Reversing Valves', 'Capillary Tubes', 'Service Brass Valves'],
      },
      {
        name: 'Motors, Fans & Blowers',
        children: ['Indoor Blower Wheels', 'Outdoor Fan Blades', 'DC Inverter Fan Motors', 'Swing Stepper Motors', 'Fan Bearings & Bushings'],
      },
      {
        name: 'Capacitors & Electricals',
        children: ['Dual Run Capacitors', 'Fan Start Capacitors', 'Magnetic Contactors', 'Terminal Blocks', 'Wiring Harnesses'],
      },
    ],
  },
  {
    name: 'AC Accessories & Installation',
    slug: 'ac-accessories-installation',
    image: '/assets/images/cagetory/AC/32863835-b252-4f00-a970-57a94cc4.webp',
    subs: [
      {
        name: 'Copper Pipes & Insulation',
        children: ['1/4 & 3/8 Copper Rolls', '1/4 & 1/2 Copper Rolls', 'Foam Pipe Insulation', 'Wrapping Tape Rolls', 'PVC Drain Hoses'],
      },
      {
        name: 'Brackets & Stands',
        children: ['Heavy-Duty Wall Brackets', 'Floor Rubber Stands', 'Anti-Vibration Pads', 'Indoor Mounting Plates', 'Anchor Bolts & Fasteners'],
      },
      {
        name: 'Remotes & Smart Controls',
        children: ['Universal AC Remotes', 'Original Brand Remotes', 'Wi-Fi Smart IR Controllers', 'Wall Remote Holders', 'Digital Room Thermostats'],
      },
      {
        name: 'Stabilizers & Protection',
        children: ['3kVA AC Voltage Stabilizer', '5kVA Heavy Duty Stabilizer', 'AC Circuit Breakers', 'Voltage Protector Plugs', 'Weatherproof Isolators'],
      },
      {
        name: 'Covers & Maintenance Kits',
        children: ['AC Jet Wash Service Bags', 'Outdoor Waterproof Covers', 'Indoor Dust Covers', 'Coil Cleaning Foam Cans', 'Manifold Gauge Sets'],
      },
    ],
  },
];

async function seed() {
  try {
    console.log('Connecting to ac-servicing-dhaka MongoDB...');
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

    console.log(`\n🎉 Seeded ac-servicing-dhaka categories successfully!`);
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
