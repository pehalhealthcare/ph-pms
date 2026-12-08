import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    role: {
      type: String,
      trim: true,
      default: 'Developer',
    },
    allocationType: {
      type: String,
      enum: ['FULL_TIME', 'PART_TIME', 'HOURLY', 'CONTRACT'],
      default: 'FULL_TIME',
    },
    billingType: {
      type: String,
      enum: ['BILLABLE', 'INTERNAL', 'NON_BILLABLE', 'SHADOW'],
      default: 'BILLABLE',
    },
    monthlyCost: {
      type: Number,
      min: 0,
      default: 0,
    },
    workingDays: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    },
    activityType: {
      type: String,
      enum: ['ALLOCATION', 'LEAVE', 'MEETING', 'TRAINING', 'OTHER'],
      default: 'ALLOCATION',
    },
    taskActivity: {
      type: String,
      trim: true,
      default: '',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: null,
    },
    allocatedHours: {
      type: Number,
      default: 0,
    },
    allocationPercent: {
      type: Number,
      required: true,
      min: 1,
      max: 200,
      default: 100,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PLANNED', 'PENDING_APPROVAL', 'REJECTED', 'COMPLETED', 'RELEASED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    // Over-allocation Override Approval Workflow (RES-Resource Allocation Engine)
    isOverAllocationOverride: {
      type: Boolean,
      default: false,
    },
    projectedUtilizationPercent: {
      type: Number,
      default: 0,
    },
    overrideJustification: {
      type: String,
      trim: true,
      default: '',
    },
    overrideImpactAssessment: {
      type: String,
      trim: true,
      default: '',
    },
    overrideStatus: {
      type: String,
      enum: ['NONE', 'PENDING', 'APPROVED', 'REJECTED'],
      default: 'NONE',
    },
    approvalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Approval',
      default: null,
    },
    overrideApprovedBy: {
      type: String,
      default: null,
    },
    overrideApprovedAt: {
      type: Date,
      default: null,
    },
    overrideDecisionComments: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const Allocation = mongoose.model('Allocation', schema);
