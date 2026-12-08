import mongoose from 'mongoose';
const schema=new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId },
  leaveType: { type: String },
  startDate: { type: Date },
  endDate: { type: Date },
  days: { type: Number },
  reason: { type: String },
  status: { type: String },
  approvedBy: { type: mongoose.Schema.Types.ObjectId },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt:{type:Date,default:Date.now},
  updatedAt:{type:Date,default:Date.now}
},{timestamps:true});
export const Leave=mongoose.model('Leave',schema);
