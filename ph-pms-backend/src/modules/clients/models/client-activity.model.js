import mongoose from 'mongoose';

const { Schema } = mongoose;

const clientActivitySchema = new Schema(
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
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'ClientContact',
      default: null,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    type: {
      type: String,
      enum: ['Email', 'Meeting', 'Call', 'Note', 'Document Shared', 'WhatsApp', 'Task'],
      default: 'Note',
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    message: {
      type: String,
      trim: true,
      default: '',
    },
    channel: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'Internal',
    },
    direction: {
      type: String,
      enum: ['INBOUND', 'OUTBOUND'],
      default: 'OUTBOUND',
    },
    priority: {
      type: String,
      enum: ['Low', 'Normal', 'Medium', 'High', 'Urgent'],
      default: 'Normal',
    },
    status: {
      type: String,
      enum: ['Scheduled', 'Completed', 'Pending', 'Follow-up Required'],
      default: 'Completed',
    },
    followUpDate: {
      type: Date,
      default: null,
    },
    followUpOwner: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    performedByName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: 'Current User',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

clientActivitySchema.index({ organizationId: 1, clientId: 1, createdAt: -1 });

export const ClientActivity =
  mongoose.models.ClientActivity ||
  mongoose.model('ClientActivity', clientActivitySchema);
