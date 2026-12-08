import mongoose from 'mongoose';

const { Schema } = mongoose;

const clientContactSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'General',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 150,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },
    whatsapp: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },
    reportsTo: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    isBilling: {
      type: Boolean,
      default: false,
    },
    escalationLevel: {
      type: Number,
      default: 1,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

clientContactSchema.index({ organizationId: 1, clientId: 1 });

export const ClientContact =
  mongoose.models.ClientContact ||
  mongoose.model('ClientContact', clientContactSchema);
