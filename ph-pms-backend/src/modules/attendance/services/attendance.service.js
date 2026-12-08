import { Attendance } from '../models/attendance.model.js';
import { pagination } from '../../../utils/pagination.js';
export async function list(filters={},q={}){const {page,limit,skip}=pagination(q); const [data,total]=await Promise.all([Attendance.find(filters).sort({createdAt:-1}).skip(skip).limit(limit).lean(),Attendance.countDocuments(filters)]); return {data,meta:{page,limit,total,pages:Math.ceil(total/limit)}}}
export async function get(id){const item=await Attendance.findById(id); if(!item){const e=new Error('Attendance not found');e.statusCode=404;throw e} return item}
export async function create(data,user){return Attendance.create({...data,createdBy:user?._id})}
export async function update(id,data){const item=await Attendance.findByIdAndUpdate(id,data,{new:true,runValidators:true}); if(!item){const e=new Error('Attendance not found');e.statusCode=404;throw e} return item}
export async function remove(id){const item=await Attendance.findByIdAndDelete(id); if(!item){const e=new Error('Attendance not found');e.statusCode=404;throw e} return item}
