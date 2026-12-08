import mongoose from 'mongoose'; import { env } from './env.js';
export async function connectDatabase(){mongoose.set('strictQuery',true); await mongoose.connect(env.MONGO_URI,{maxPoolSize:20,serverSelectionTimeoutMS:10000}); console.log('MongoDB connected');}
export async function disconnectDatabase(){await mongoose.disconnect()}
