import mongoose from 'mongoose';

const { Schema } = mongoose;

const resourceSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    designationId: {
      type: Schema.Types.ObjectId,
      ref: 'Designation',
      default: null,
    },
    primarySkill: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    secondarySkills: {
      type: [String],
      default: [],
    },
    skillsMatrix: [
      {
        skill: { type: String, required: true, trim: true },
        level: { type: Number, min: 1, max: 5, default: 3 }, // 1-Beginner to 5-Expert
        experienceMonths: { type: Number, default: 12 },
        lastUsed: { type: Date, default: null },
      },
    ],
    certifications: [
      {
        name: { type: String, required: true, trim: true },
        issuer: { type: String, trim: true, default: '' },
        issueDate: { type: Date, default: null },
        credentialId: { type: String, trim: true, default: '' },
      },
    ],
    languages: {
      type: [String],
      default: ['English'],
    },
    employmentType: {
      type: String,
      enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'FREELANCER', 'INTERN', 'CONSULTANT'],
      default: 'FULL_TIME',
    },
    workMode: {
      type: String,
      enum: ['ONSITE', 'HYBRID', 'REMOTE'],
      default: 'HYBRID',
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    timeZone: {
      type: String,
      trim: true,
      default: 'Asia/Kolkata',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    alternatePhone: {
      type: String,
      trim: true,
      default: '',
    },
    aboutMe: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    reportingManagerName: {
      type: String,
      trim: true,
      default: '',
    },
    dateOfJoining: {
      type: Date,
      default: null,
    },
    workingHoursPerDay: {
      type: Number,
      min: 1,
      max: 24,
      default: 8,
    },
    workingDaysPerWeek: {
      type: Number,
      min: 1,
      max: 7,
      default: 5,
    },
    workingDays: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    },
    monthlyCapacityHours: {
      type: Number,
      min: 1,
      default: 160,
    },
    availabilityPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    currentAllocationPercent: {
      type: Number,
      min: 0,
      default: 0,
    },
    allocationStatus: {
      type: String,
      enum: ['GREEN', 'AMBER', 'RED'], // <=80% Green, 81-100% Amber, >100% Red
      default: 'GREEN',
    },
    hourlyCost: {
      type: Number,
      min: 0,
      default: 0,
    },
    billingRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    activeProjectsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ON_LEAVE', 'BENCH', 'INACTIVE'],
      default: 'BENCH',
      index: true,
    },
    benchSince: {
      type: Date,
      default: null,
    },
    benchReason: {
      type: String,
      trim: true,
      default: '',
    },
    availableFrom: {
      type: Date,
      default: null,
    },
    expectedAllocationDate: {
      type: Date,
      default: null,
    },
    noticePeriodDays: {
      type: Number,
      min: 0,
      default: 30,
    },
    availabilityNotes: {
      type: String,
      trim: true,
      default: '',
    },
    documents: [
      {
        name: { type: String, required: true, trim: true },
        type: { type: String, trim: true, default: 'PDF' },
        url: { type: String, trim: true, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    preferences: {
      allowOverAllocation: { type: Boolean, default: false },
      emailNotifications: { type: Boolean, default: true },
      autoAcceptTasks: { type: Boolean, default: false },
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

resourceSchema.pre('save', function (next) {
  const pct = Number(this.currentAllocationPercent || 0);
  if (pct > 100) {
    this.allocationStatus = 'RED';
  } else if (pct > 80) {
    this.allocationStatus = 'AMBER';
  } else {
    this.allocationStatus = 'GREEN';
  }
  this.availabilityPercent = Math.max(0, 100 - pct);
  if (this.workingHoursPerDay && this.workingDaysPerWeek && !this.isModified('monthlyCapacityHours')) {
    this.monthlyCapacityHours = Math.round(this.workingHoursPerDay * this.workingDaysPerWeek * 4.33);
  }
  next();
});

export const Resource = mongoose.model('Resource', resourceSchema);
