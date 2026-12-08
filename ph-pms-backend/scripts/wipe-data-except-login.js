import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ph_pms');
  const db = mongoose.connection.db;

  const toEmpty = [
    'clients',
    'clientcontacts',
    'clientactivities',
    'projects',
    'projectstatushistories',
    'projectmembers',
    'projectcounters',
    'tasks',
    'subtasks',
    'taskdependencies',
    'sprints',
    'milestones',
    'bugs',
    'qarecords',
    'testcases',
    'testruns',
    'timesheets',
    'attendances',
    'leaves',
    'approvals',
    'resources',
    'employees',
    'allocations',
    'capacities',
    'brds',
    'requirements',
    'changerequests',
    'stories',
    'risks',
    'issues',
    'documents',
    'documentrecords',
    'media',
    'notifications',
    'auditlogs',
    'bankdetails',
    'integrations'
  ];

  for (const col of toEmpty) {
    try {
      const res = await db.collection(col).deleteMany({});
      console.log(`Cleared ${col}: deleted ${res.deletedCount}`);
    } catch (err) {
      // collection may not exist yet
    }
  }

  // Remove dummy users, keep admin
  const userRes = await db.collection('users').deleteMany({ email: { $ne: 'admin@pehalhealthcare.com' } });
  console.log(`Cleared dummy users: deleted ${userRes.deletedCount}`);

  // Clear old expired refresh tokens
  await db.collection('refreshtokens').deleteMany({});
  console.log('Cleared refresh tokens');

  console.log('\n--- Active collections with data ---');
  const collections = await db.listCollections().toArray();
  for (const c of collections) {
    const count = await db.collection(c.name).countDocuments();
    if (count > 0) {
      console.log(`${c.name}: ${count}`);
    }
  }

  await mongoose.disconnect();
  console.log('\nData wipe complete. Only admin login preserved.');
}

run().catch((err) => {
  console.error('Error during wipe:', err);
  process.exit(1);
});
