import mongoose from 'mongoose';

const { Schema } = mongoose;

const projectCounterSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

export const ProjectCounter = mongoose.model('ProjectCounter', projectCounterSchema);
