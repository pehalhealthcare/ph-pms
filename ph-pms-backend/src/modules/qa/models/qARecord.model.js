import mongoose from 'mongoose';
const schema=new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId },
  releaseId: { type: mongoose.Schema.Types.ObjectId },
  buildNumber: { type: String },
  environment: { type: String },
  status: { type: String },
  summary: { type: String },
  testedBy: { type: String },
  testedAt: { type: Date },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt:{type:Date,default:Date.now},
  updatedAt:{type:Date,default:Date.now}
},{timestamps:true});
export const QARecord=mongoose.model('QARecord',schema);
