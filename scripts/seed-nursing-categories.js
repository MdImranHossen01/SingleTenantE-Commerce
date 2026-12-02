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
    name: 'Surgical Items',
    slug: 'surgical-items',
    image: '/assets/images/cagetory/nursing/b7c514f4-4e70-456b-99d1-a1007290.webp',
    subs: [
      {
        name: 'Surgical Instruments',
        children: ['Surgical Scissors', 'Artery Forceps', 'Scalpel & Blades', 'Needle Holders', 'Tissue Forceps', 'Retractors & Probes'],
      },
      {
        name: 'Sterile Disposables',
        children: ['Disposable Syringes', 'IV Cannula & Sets', 'Surgical Gloves', 'Sterile Drapes', 'Catheters & Tubes', 'Specimen Containers'],
      },
      {
        name: 'Suture & Closure',
        children: ['Absorbable Sutures', 'Non-Absorbable Sutures', 'Skin Staplers', 'Staple Removers', 'Wound Closure Strips', 'Suture Removal Kits'],
      },
      {
        name: 'OT & Clinical Kits',
        children: ['Minor Surgery Kits', 'Dressing Procedure Kits', 'Delivery & Maternity Kits', 'Biopsy Kits', 'Sterilization Pouches', 'Kidney Trays & Bowls'],
      },
      {
        name: 'PPE & Protection',
        children: ['Surgical Face Masks', 'N95 Respirators', 'Isolation Gowns', 'Face Shields', 'Shoe & Head Covers', 'Nitrile Exam Gloves'],
      },
      {
        name: 'Clinical Furniture',
        children: ['IV Drip Stands', 'Instrument Trolleys', 'Bedside Lockers', 'Examination Couches', 'Overbed Tables', 'Foot Steps & Stools'],
      },
    ],
  },
  {
    name: 'Diagnostic Devices',
    slug: 'diagnostic-devices',
    image: '/assets/images/cagetory/nursing/cab91d3e-0d50-4874-9ee4-62435af7.webp',
    subs: [
      {
        name: 'Blood Pressure Monitors',
        children: ['Digital Upper Arm BP', 'Wrist BP Monitors', 'Aneroid Sphygmomanometers', 'Mercurial BP Machines', 'Replacement BP Cuffs', 'Bluetooth Smart BP'],
      },
      {
        name: 'Pulse Oximeters',
        children: ['Fingertip Oximeters', 'Pediatric Oximeters', 'OLED Display Oximeters', 'Handheld Oximeters', 'Rechargeable Oximeters', 'Oximeter Probes'],
      },
      {
        name: 'Thermometers',
        children: ['Infrared Forehead', 'Digital Oral Thermometers', 'Ear Tympanic Thermometers', 'Flexible Tip Digital', 'Baby Bath Thermometers', 'Mercury-Free Clinical'],
      },
      {
        name: 'Diabetes & Glucose',
        children: ['Blood Glucose Meters', 'Test Strips Packs', 'Sterile Lancets', 'Lancing Devices', 'Insulin Cooler Cases', 'Ketone Test Strips'],
      },
      {
        name: 'Stethoscopes & ENT',
        children: ['Cardiology Stethoscopes', 'Dual-Head Stethoscopes', 'Pediatric Stethoscopes', 'Otoscopes & Light Sets', 'Tuning Forks & Hammers', 'Penlights & Loupes'],
      },
      {
        name: 'Weighing & Fitness',
        children: ['Digital Body Scales', 'Smart BMI Scales', 'Baby Weighing Scales', 'Height Measuring Stadiometers', 'Handgrip Dynamometers', 'Body Fat Analyzers'],
      },
    ],
  },
  {
    name: 'Respiratory Care',
    slug: 'respiratory-care',
    image: '/assets/images/cagetory/nursing/5b677e27-ac4e-4b6e-897d-bd78bed9.webp',
    subs: [
      {
        name: 'Nebulizers',
        children: ['Compressor Nebulizers', 'Ultrasonic Mesh Nebulizers', 'Portable USB Nebulizers', 'Pediatric Character Nebulizers', 'Nebulizer Mask Kits', 'Air Filters & Tubing'],
      },
      {
        name: 'Oxygen Therapy',
        children: ['Oxygen Concentrators', 'Portable Oxygen Cylinders', 'Oxygen Regulators & Flowmeters', 'Nasal Oxygen Cannulas', 'Non-Rebreather Masks', 'Humidifier Bottles'],
      },
      {
        name: 'CPAP & BiPAP',
        children: ['Auto CPAP Machines', 'BiPAP Ventilators', 'Full Face CPAP Masks', 'Nasal Pillow Masks', 'CPAP Heated Tubing', 'Replacement Cushions'],
      },
      {
        name: 'Suction Machines',
        children: ['Electric Phlegm Suction', 'Portable Suction Units', 'Manual Foot Suction', 'Suction Catheters', 'Collection Jars & Lids', 'Bacterial Suction Filters'],
      },
      {
        name: 'Breathing & Spirometry',
        children: ['Incentive Spirometers', 'Peak Flow Meters', 'Asthma Spacer Chambers', 'Steam Inhalers', 'Nasal Irrigators', 'Chest Physiotherapy Aids'],
      },
      {
        name: 'Air Quality & Humidifiers',
        children: ['Medical Air Purifiers', 'Cool Mist Humidifiers', 'Warm Mist Vaporizers', 'HEPA Replacement Filters', 'Hygrometers & Monitors', 'Aroma Wellness Diffusers'],
      },
    ],
  },
  {
    name: 'Mobility & Orthopedic',
    slug: 'mobility-orthopedic',
    image: '/assets/images/cagetory/nursing/e599fc4f-41c3-4f19-b469-611e7b32.webp',
    subs: [
      {
        name: 'Wheelchairs',
        children: ['Folding Steel Wheelchairs', 'Lightweight Aluminum', 'Reclining High-Back', 'Commode Wheelchairs', 'Electric Power Wheelchairs', 'Wheelchair Cushions'],
      },
      {
        name: 'Walkers & Canes',
        children: ['Folding Aluminum Walkers', 'Rollator Walkers', 'Quad Walking Canes', 'Adjustable Walking Sticks', 'Underarm Crutches', 'Elbow Forearm Crutches'],
      },
      {
        name: 'Hospital Beds & Mattresses',
        children: ['Manual Crank Beds', 'Electric ICU Home Beds', 'Air Anti-Bedsore Mattresses', 'Water Bed Mattresses', 'Bed Safety Side Rails', 'Patient Transfer Boards'],
      },
      {
        name: 'Orthopedic Braces',
        children: ['Lumbar Back Belts', 'Knee Support Braces', 'Cervical Neck Collars', 'Wrist & Thumb Splints', 'Ankle Stabilizers', 'Arm Slings & Immobilizers'],
      },
      {
        name: 'Bathroom & Toilet Safety',
        children: ['Bedside Commode Chairs', 'Raised Toilet Seats', 'Shower Chairs & Benches', 'Anti-Slip Bath Mats', 'Wall Grab Safety Bars', 'Male & Female Urinals'],
      },
      {
        name: 'Physiotherapy & Rehab',
        children: ['TENS Pain Relief Units', 'Hot & Cold Gel Packs', 'Exercise Resistance Bands', 'Pedal Exercisers', 'Posture Correctors', 'Orthopedic Seat Cushions'],
      },
    ],
  },
  {
    name: 'Wound & Hygiene',
    slug: 'wound-hygiene',
    image: '/assets/images/cagetory/nursing/dd0f7353-e1c6-4c56-a246-a795de06.webp',
    subs: [
      {
        name: 'Bandages & Dressings',
        children: ['Sterile Gauze Pads', 'Crepe Elastic Bandages', 'Waterproof Film Dressings', 'Hydrocolloid Wound Pads', 'Cotton Wool Rolls', 'Adhesive Band-Aids'],
      },
      {
        name: 'Medical Tapes',
        children: ['Micropore Paper Tape', 'Silk Surgical Tape', 'Transpore Plastic Tape', 'Zinc Oxide Plaster', 'Kinesiology Sports Tape', 'Cohesive Self-Adherent Wrap'],
      },
      {
        name: 'Antiseptics & Disinfectants',
        children: ['Povidone-Iodine Solutions', 'Chlorhexidine Washes', 'Isopropyl Alcohol Swabs', 'Hand Sanitizer Gels', 'Surface Disinfectant Sprays', 'Hydrogen Peroxide Solutions'],
      },
      {
        name: 'Adult & Patient Hygiene',
        children: ['Adult Diapers Tape', 'Adult Pull-Up Pants', 'Waterproof Underpads', 'No-Rinse Bath Wipes', 'Bed Bath Dry Shampoo', 'Barrier Skin Creams'],
      },
      {
        name: 'First Aid Kits',
        children: ['Home First Aid Kits', 'Travel Emergency Kits', 'Office & Factory Kits', 'Burn Relief Kits', 'Car Emergency Medical Kits', 'Empty First Aid Boxes'],
      },
      {
        name: 'Ostomy & Continence',
        children: ['Colostomy Bags', 'Ostomy Base Plates', 'Skin Barrier Pastes', 'Urine Drainage Bags', 'Condom Catheters', 'Bedpans & Wash Basins'],
      },
    ],
  },
  {
    name: 'Nursing Services',
    slug: 'nursing-services',
    image: '/assets/images/cagetory/nursing/e5c1ebf7-8b84-4cf3-a728-595b8a5e.webp',
    subs: [
      {
        name: 'Elderly Home Care',
        children: ['12-Hour Day Caregiver', '24-Hour Live-In Caregiver', 'Dementia & Alzheimer Care', 'Companionship & Mobility', 'Medication Reminder Support', 'Daily Hygiene & Feeding'],
      },
      {
        name: 'Skilled Home Nursing',
        children: ['Post-Surgery Nursing', 'IV Injection & Cannulation', 'Wound Dressing at Home', 'Catheter & NG Tube Care', 'Tracheostomy Nursing', 'Vitals & Sugar Monitoring'],
      },
      {
        name: 'Bedridden & Palliative',
        children: ['Bedsore Prevention Care', 'Stroke Recovery Care', 'Paralysis Patient Support', 'Cancer Palliative Care', 'End-of-Life Comfort Care', 'Night Shift Patient Attendant'],
      },
      {
        name: 'Hospital Attendant',
        children: ['ICU Ward Attendant', 'Cabin Patient Companion', 'Emergency Night Attendant', 'Post-Discharge Escort', 'Dialysis Session Support', 'Diagnostic Visit Escort'],
      },
      {
        name: 'Mother & Baby Care',
        children: ['Newborn Baby Nanny', 'Postnatal Mother Care', 'C-Section Recovery Nurse', 'Twin Baby Caregiver', 'Lactation & Feeding Support', 'Premature Baby Nursing'],
      },
      {
        name: 'Home Therapy & Diagnostics',
        children: ['Home Physiotherapy', 'Stroke Rehab Therapy', 'Doctor Home Visit', 'Home Blood Sample Collection', 'Home ECG & Vitals Check', 'Medical Equipment Rental'],
      },
    ],
  },
];

async function seed() {
  try {
    console.log('Connecting to new-live-nursing MongoDB...');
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

    console.log(`\n🎉 Seeded new-live-nursing categories successfully!`);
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
