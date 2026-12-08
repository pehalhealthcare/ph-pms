import mongoose from 'mongoose';

const { Schema } = mongoose;

const bugSchema = new Schema(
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
    projectName: { type: String, trim: true, default: '' },
    bugId: { type: String, trim: true, index: true }, // e.g. BUG-001
    module: { type: String, trim: true, default: 'General' },
    subModule: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },

    // Traceability (QA_Missing Bug Fields)
    requirementId: { type: Schema.Types.ObjectId, ref: 'Requirement', default: null },
    milestoneId: { type: Schema.Types.ObjectId, ref: 'Milestone', default: null },
    sprintId: { type: Schema.Types.ObjectId, ref: 'Sprint', default: null },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    testRunId: { type: Schema.Types.ObjectId, ref: 'TestRun', default: null },
    testCaseId: { type: Schema.Types.ObjectId, ref: 'TestCase', default: null },
    relatedBugIds: [{ type: Schema.Types.ObjectId, ref: 'Bug' }],

    // Classification
    bugType: {
      type: String,
      enum: ['Functional', 'UI', 'Performance', 'Security', 'API', 'Database', 'Integration', 'Compatibility', 'Other'],
      default: 'Functional',
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
      index: true,
    },
    priority: {
      type: String,
      enum: ['URGENT', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
    },
    tags: { type: [String], default: [] },

    // Full Bug Lifecycle (QA-Bug Lifecycle.png + QA_Missing Bug Fields.png)
    status: {
      type: String,
      enum: [
        'NEW',
        'REPORTED',
        'TRIAGED',
        'TRIAGE',
        'ASSIGNED',
        'IN_PROGRESS',
        'FIX_IN_PROGRESS',
        'FIXED',
        'READY_FOR_RETEST',
        'RETEST',
        'CLOSED',
        'REOPENED',
        'DUPLICATE',
        'NOT_A_BUG',
        'CANNOT_REPRODUCE',
        'DEFERRED',
        'BLOCKED',
        'WONT_FIX',
      ],
      default: 'NEW',
      index: true,
    },
    statusReason: { type: String, trim: true, default: '' },

    // Environment
    environment: {
      type: String,
      enum: ['LOCAL', 'DEVELOPMENT', 'QA', 'UAT', 'STAGING', 'PRODUCTION'],
      default: 'QA',
    },
    foundInVersion: { type: String, trim: true, default: '' },
    buildVersion: { type: String, trim: true, default: '' },
    browser: { type: String, trim: true, default: '' },
    os: { type: String, trim: true, default: '' },
    device: { type: String, trim: true, default: '' },
    apiService: { type: String, trim: true, default: '' },

    // Ownership & Dates
    assigneeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null, index: true },
    assigneeName: { type: String, trim: true, default: '' },
    reporterId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    reporterName: { type: String, trim: true, default: '' },
    qaOwnerName: { type: String, trim: true, default: '' },
    targetFixDate: { type: Date, default: null },
    fixedOn: { type: Date, default: null },
    retestDueDate: { type: Date, default: null },
    closedOn: { type: Date, default: null },

    // Defect Reproduction
    preconditions: { type: String, trim: true, default: '' },
    testData: { type: String, trim: true, default: '' },
    stepsToReproduce: { type: String, trim: true, default: '' },
    expectedResult: { type: String, trim: true, default: '' },
    actualResult: { type: String, trim: true, default: '' },
    attachments: [
      {
        name: { type: String, trim: true },
        type: { type: String, trim: true, default: 'FILE' },
        url: { type: String, trim: true, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // Development, Retest & Closure
    rootCause: { type: String, trim: true, default: '' },
    resolution: { type: String, trim: true, default: '' },
    resolutionCode: { type: String, trim: true, default: '' },
    fixedVersion: { type: String, trim: true, default: '' },
    commitPrUrl: { type: String, trim: true, default: '' },
    retestBuildVersion: { type: String, trim: true, default: '' },
    retestResult: { type: String, enum: ['', 'PASSED', 'FAILED'], default: '' },
    reopenCount: { type: Number, default: 0 },
    reopenReason: { type: String, trim: true, default: '' },

    // Collaboration & Audit Trail
    comments: [
      {
        text: { type: String, required: true, trim: true },
        byName: { type: String, trim: true, default: 'User' },
        byUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    activityLog: [
      {
        action: { type: String, required: true },
        byName: { type: String, default: 'User' },
        fromStatus: { type: String, default: '' },
        toStatus: { type: String, default: '' },
        comments: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Bug = mongoose.model('Bug', bugSchema);
