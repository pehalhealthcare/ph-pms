import { Leave } from '../models/leave.model.js';
import { pagination } from '../../../utils/pagination.js';
export async function list(filters={},q={}){const {page,limit,skip}=pagination(q); const [data,total]=await Promise.all([Leave.find(filters).sort({createdAt:-1}).skip(skip).limit(limit).lean(),Leave.countDocuments(filters)]); return {data,meta:{page,limit,total,pages:Math.ceil(total/limit)}}}
export async function get(id){const item=await Leave.findById(id); if(!item){const e=new Error('Leave not found');e.statusCode=404;throw e} return item}
export async function create(data,user){return Leave.create({...data,createdBy:user?._id})}
export async function update(id,data){const item=await Leave.findByIdAndUpdate(id,data,{new:true,runValidators:true}); if(!item){const e=new Error('Leave not found');e.statusCode=404;throw e} return item}
export async function remove(id){const item=await Leave.findByIdAndDelete(id); if(!item){const e=new Error('Leave not found');e.statusCode=404;throw e} return item}
