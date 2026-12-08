import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema({
  testCaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'TestCase', default: null },
  testCaseCode: { type: String, trim: true, default: '' },
  testCaseTitle: { type: String, trim: true, default: '' },
  module: { type: String, trim: true, default: 'General' },
  priority: { type: String, default: 'MEDIUM' },
  status: { type: String, enum: ['NOT_RUN', 'PASS', 'FAIL', 'BLOCKED'], default: 'NOT_RUN' },
  assignedToName: { type: String, trim: true, default: '' },
  actualResult: { type: String, trim: true, default: '' },
  comments: { type: String, trim: true, default: '' },
  evidenceUrl: { type: String, trim: true, default: '' },
  bugId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bug', default: null },
  bugCode: { type: String, trim: true, default: '' },
  executedAt: { type: Date, default: null },
});

const schema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    runCode: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    projectName: { type: String, trim: true, default: '' },
    releaseVersion: { type: String, trim: true, default: 'v1.0' },
    environment: {
      type: String,
      enum: ['Development', 'Staging', 'QA', 'UAT', 'Production'],
      default: 'QA',
    },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'ABORTED'],
      default: 'NOT_STARTED',
      index: true,
    },
    totalTests: { type: Number, default: 0 },
    executedCount: { type: Number, default: 0 },
    passed: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    blocked: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    executedBy: { type: String, trim: true, default: '' },
    executedAt: { type: Date, default: Date.now },
    duration: { type: String, default: '' },
    notes: { type: String, trim: true, default: '' },
    results: { type: [resultSchema], default: [] },
    activityLog: [
      {
        action: { type: String },
        byName: { type: String },
        comments: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

schema.pre('save', function (next) {
  if (Array.isArray(this.results)) {
    this.totalTests = this.results.length;
    this.passed = this.results.filter((r) => r.status === 'PASS').length;
    this.failed = this.results.filter((r) => r.status === 'FAIL').length;
    this.blocked = this.results.filter((r) => r.status === 'BLOCKED').length;
    this.executedCount = this.passed + this.failed + this.blocked;
  }
  next();
});

schema.index({ projectId: 1, createdAt: -1 });

export const TestRun = mongoose.model('TestRun', schema);
