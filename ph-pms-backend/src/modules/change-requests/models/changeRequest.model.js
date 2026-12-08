import mongoose from 'mongoose';

const { Schema } = mongoose;

const changeRequestSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    crId: {
      type: String,
      trim: true,
      index: true, // e.g. PHT-2026-AICMS-001-CR-003
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    requirementId: {
      type: Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
    },
    originalScopeReference: {
      type: String,
      default: 'Baseline V1',
    },
    reason: {
      type: String,
      required: true,
    },
    businessImpact: {
      type: String,
      default: null,
    },
    technicalImpact: {
      type: String,
      default: null,
    },
    estimatedHours: {
      type: Number,
      min: 0,
      default: 0,
    },
    estimatedCost: {
      type: Number,
      min: 0,
      default: 0,
    },
    timelineImpactDays: {
      type: Number,
      default: 0,
    },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
    },
    paymentRequired: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'SUBMITTED',
        'UNDER_EVALUATION',
        'COMMERCIAL_APPROVAL_PENDING',
        'APPROVED',
        'REJECTED',
        'IMPLEMENTED',
      ],
      default: 'SUBMITTED',
      index: true,
    },
    requestedBy: {
      type: String,
      default: 'Client',
    },
    approverId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    approvalDate: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const ChangeRequest = mongoose.model('ChangeRequest', changeRequestSchema);
