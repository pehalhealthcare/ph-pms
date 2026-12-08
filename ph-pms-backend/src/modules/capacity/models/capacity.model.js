import mongoose from 'mongoose';

const capacitySchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      index: true,
      default: null,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      index: true,
      default: null,
    },
    period: {
      type: String,
      enum: ['DAILY', 'WEEKLY', 'MONTHLY'],
      default: 'MONTHLY',
    },
    adjustmentType: {
      type: String,
      enum: ['ADD_CAPACITY', 'REDUCE_CAPACITY', 'ONE_TIME', 'SNAPSHOT'],
      default: 'ADD_CAPACITY',
    },
    adjustmentHours: {
      type: Number,
      default: 0,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: null,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
    approvalStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'REJECTED'],
      default: 'APPROVED',
    },
    date: {
      type: Date,
      default: Date.now,
    },
    nominalWorkingHours: {
      type: Number,
      default: 176,
    },
    leaveHours: {
      type: Number,
      default: 0,
    },
    holidayHours: {
      type: Number,
      default: 0,
    },
    netNominalHours: {
      type: Number,
      default: 176,
    },
    netEffectiveHours: {
      type: Number,
      default: 160,
    },
    allocatedHours: {
      type: Number,
      default: 0,
    },
    availableHours: {
      type: Number,
      default: 160,
    },
    utilizationPercent: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['OPTIMAL', 'HIGH', 'OVERALLOCATED', 'BENCH'],
      default: 'OPTIMAL',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const Capacity = mongoose.model('Capacity', capacitySchema);
