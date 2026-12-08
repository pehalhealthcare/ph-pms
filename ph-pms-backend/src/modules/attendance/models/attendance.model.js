import mongoose from 'mongoose';
const schema=new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId },
  date: { type: Date },
  checkIn: { type: String },
  checkOut: { type: String },
  status: { type: String },
  source: { type: String },
  remarks: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt:{type:Date,default:Date.now},
  updatedAt:{type:Date,default:Date.now}
},{timestamps:true});
export const Attendance=mongoose.model('Attendance',schema);
