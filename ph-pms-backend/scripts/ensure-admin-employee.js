import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ph_pms');
  const db = mongoose.connection.db;

  const admin = await db.collection('users').findOne({ email: 'admin@pehalhealthcare.com' });
  if (!admin) {
    console.error('Admin user not found!');
    process.exit(1);
  }

  const existingEmp = await db.collection('employees').findOne({ userId: admin._id });
  if (!existingEmp) {
    const res = await db.collection('employees').insertOne({
      employeeCode: 'EMP-0001',
      userId: admin._id,
      organizationId: admin.organizationId,
      firstName: 'PH PMS',
      lastName: 'Admin',
      displayName: 'PH PMS Admin',
      email: admin.email,
      status: 'ACTIVE',
      employmentType: 'FULL_TIME',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });
    console.log('Created Admin Employee record:', res.insertedId);

    await db.collection('users').updateOne(
      { _id: admin._id },
      { $set: { employeeId: res.insertedId } }
    );
    console.log('Updated admin user with employeeId');
  } else {
    console.log('Admin employee already exists:', existingEmp._id);
  }

  await mongoose.disconnect();
}

run().catch(console.error);
