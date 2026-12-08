import mongoose from 'mongoose';

const dailyEntrySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, trim: true, default: 'General / Internal' },
    sprintId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    sprintName: { type: String, trim: true, default: '' },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    taskTitle: { type: String, trim: true, default: '' },
    workType: {
      type: String,
      enum: [
        'Development',
        'Code Review',
        'Testing',
        'Bug Fixing',
        'Meeting',
        'Documentation',
        'Support',
        'Training',
        'Design',
        'Other',
      ],
      default: 'Development',
    },
    startTime: { type: String, trim: true, default: '' }, // HH:mm
    endTime: { type: String, trim: true, default: '' }, // HH:mm
    hours: { type: Number, required: true, min: 0.25, max: 24 },
    billable: { type: Boolean, default: true },
    description: { type: String, trim: true, default: '' },
    attachmentName: { type: String, trim: true, default: '' },
    attachmentUrl: { type: String, trim: true, default: '' },
    source: {
      type: String,
      enum: ['MANUAL', 'TIMER', 'WEEKLY_GRID', 'COPY'],
      default: 'MANUAL',
    },
  },
  { timestamps: true }
);

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: 'System' },
    byUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    fromStatus: { type: String, default: '' },
    toStatus: { type: String, default: '' },
    comments: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const schema = new mongoose.Schema(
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
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    weekKey: { type: String, trim: true, index: true }, // Monday YYYY-MM-DD
    weekNumber: { type: Number },
    year: { type: Number, default: () => new Date().getFullYear() },
    weekStart: { type: Date },
    weekEnd: { type: Date },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'LOCKED'],
      default: 'DRAFT',
      index: true,
    },
    expectedHours: { type: Number, default: 40 },
    totalHours: { type: Number, default: 0 },
    billableHours: { type: Number, default: 0 },
    nonBillableHours: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
    submittedByName: { type: String, default: '' },
    submissionComments: { type: String, trim: true, default: '' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedByName: { type: String, default: '' },
    approvedAt: { type: Date, default: null },
    approvalNotes: { type: String, trim: true, default: '' },
    rejectionReason: { type: String, trim: true, default: '' },
    lockedAt: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
    dailyEntries: { type: [dailyEntrySchema], default: [] },
    entries: [
      {
        projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
        projectName: { type: String },
        taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
        taskTitle: { type: String },
        billable: { type: Boolean, default: true },
        hours: [{ type: Number }],
        totalHours: { type: Number, default: 0 },
      },
    ],
    auditLog: { type: [auditLogSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

schema.index({ organizationId: 1, weekKey: -1 });
schema.index({ employeeId: 1, weekKey: -1 });
schema.index({ userId: 1, weekKey: -1 });

schema.pre('save', function (next) {
  if (Array.isArray(this.dailyEntries) && this.dailyEntries.length > 0) {
    let total = 0;
    let billable = 0;
    for (const e of this.dailyEntries) {
      const h = Number(e.hours || 0);
      total += h;
      if (e.billable !== false) billable += h;
    }
    this.totalHours = Math.round(total * 100) / 100;
    this.billableHours = Math.round(billable * 100) / 100;
    this.nonBillableHours = Math.round(Math.max(0, total - billable) * 100) / 100;
  } else if (Array.isArray(this.dailyEntries) && this.dailyEntries.length === 0 && !this.entries?.length) {
    this.totalHours = 0;
    this.billableHours = 0;
    this.nonBillableHours = 0;
  }
  next();
});

export const Timesheet = mongoose.model('Timesheet', schema);
