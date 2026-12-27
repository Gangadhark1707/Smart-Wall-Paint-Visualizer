const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User.model');

async function seedAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env to run seed');
  }

  await connectDB();

  const existing = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      existing.isActive = true;
      await existing.save();
      console.log(`[Seed] Updated existing user ${existing.email} to admin role`);
    } else {
      console.log(`[Seed] Admin account ${existing.email} already exists`);
    }
    await disconnectDB();
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await User.create({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL.toLowerCase(),
    passwordHash,
    role: 'admin',
    isActive: true
  });

  console.log(`[Seed] Created initial admin account: ${env.ADMIN_EMAIL.toLowerCase()}`);
  await disconnectDB();
}

seedAdmin().catch(async (err) => {
  console.error('[Seed] Failed:', err.message);
  try {
    await disconnectDB();
  } catch {
    // ignore
  }
  process.exit(1);
});
