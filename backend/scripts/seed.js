/**
 * Seed script — creates initial admin user and sample inventory data.
 * Usage: node scripts/seed.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Item = require('../models/Item');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/computer_inventory');
    console.log('Connected to MongoDB');

    // ── Admin user ──────────────────────────────────────────────────────────
    const existingAdmin = await User.findOne({ username: 'admin' });
    if (!existingAdmin) {
      const admin = new User({
        username: 'admin',
        password: 'admin123',
        role: 'Admin',
        isActive: true,
      });
      await admin.save();
      console.log('Admin user created  → username: admin / password: admin123');
    } else {
      console.log('Admin user already exists — skipping.');
    }

    // ── Sample technician ───────────────────────────────────────────────────
    const existingTech = await User.findOne({ username: 'technician' });
    if (!existingTech) {
      const tech = new User({
        username: 'technician',
        password: 'tech123',
        role: 'Technician',
        isActive: true,
      });
      await tech.save();
      console.log('Technician user created  → username: technician / password: tech123');
    } else {
      console.log('Technician user already exists — skipping.');
    }

    // ── Sample inventory items ───────────────────────────────────────────────
    const sampleItems = [
      {
        itemId: 'ITEM-LAPTOP01',
        serialNumber: 'SN-DL-0001',
        model: 'Latitude 5520',
        brand: 'Dell',
        category: 'Laptop',
        status: 'Available',
        dateAcquired: new Date('2023-01-15'),
      },
      {
        itemId: 'ITEM-LAPTOP02',
        serialNumber: 'SN-HP-0002',
        model: 'EliteBook 840 G9',
        brand: 'HP',
        category: 'Laptop',
        status: 'Available',
        dateAcquired: new Date('2023-03-20'),
      },
      {
        itemId: 'ITEM-DESKTOP01',
        serialNumber: 'SN-DL-DESK-001',
        model: 'OptiPlex 7090',
        brand: 'Dell',
        category: 'Desktop',
        status: 'In-Use',
        dateAcquired: new Date('2022-06-10'),
      },
      {
        itemId: 'ITEM-MONITOR01',
        serialNumber: 'SN-LG-MON-001',
        model: '27UL500-W',
        brand: 'LG',
        category: 'Monitor',
        status: 'Available',
        dateAcquired: new Date('2022-09-05'),
      },
      {
        itemId: 'ITEM-SERVER01',
        serialNumber: 'SN-HPE-SRV-001',
        model: 'ProLiant DL380 Gen10',
        brand: 'HPE',
        category: 'Server',
        status: 'Maintenance',
        dateAcquired: new Date('2020-11-01'),
      },
      {
        itemId: 'ITEM-PRINTER01',
        serialNumber: 'SN-HP-PRN-001',
        model: 'LaserJet Pro M404dn',
        brand: 'HP',
        category: 'Printer',
        status: 'Available',
        dateAcquired: new Date('2021-04-18'),
      },
      {
        itemId: 'ITEM-OLD01',
        serialNumber: 'SN-IBM-001',
        model: 'ThinkPad T430',
        brand: 'Lenovo',
        category: 'Laptop',
        status: 'Retired',
        dateAcquired: new Date('2018-02-14'),
      },
      {
        itemId: 'ITEM-MOUSE01',
        serialNumber: 'SN-LOG-MS-001',
        model: 'MX Master 3',
        brand: 'Logitech',
        category: 'Mouse',
        status: 'Available',
        dateAcquired: new Date('2023-07-22'),
      },
    ];

    let createdCount = 0;
    for (const itemData of sampleItems) {
      const exists = await Item.findOne({ itemId: itemData.itemId });
      if (!exists) {
        await new Item(itemData).save();
        createdCount++;
      }
    }
    console.log(`Sample items: ${createdCount} created, ${sampleItems.length - createdCount} already existed.`);

    console.log('\nSeed completed successfully!');
    console.log('─────────────────────────────────────────');
    console.log('Login credentials:');
    console.log('  Admin      → admin / admin123');
    console.log('  Technician → technician / tech123');
    console.log('─────────────────────────────────────────');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

seed();
