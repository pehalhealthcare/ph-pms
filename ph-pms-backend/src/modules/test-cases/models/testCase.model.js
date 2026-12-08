import mongoose from 'mongoose';

const stepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    description: { type: String, required: true, trim: true },
    testData: { type: String, trim: true, default: '' },
    expectedResult: { type: String, trim: true, default: '' },
    actualResult: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    testCaseCode: { type: String, trim: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true, default: null },
    projectName: { type: String, trim: true, default: '' },
    requirementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Requirement', default: null },
    requirementTitle: { type: String, trim: true, default: '' },
    module: { type: String, trim: true, default: 'General' },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, trim: true, default: '' },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
      index: true,
    },
    testType: {
      type: String,
      enum: ['Functional', 'UI', 'Regression', 'Integration', 'Performance', 'Security', 'API', 'Smoke', 'Other'],
      default: 'Functional',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'REVIEW', 'APPROVED', 'DEPRECATED'],
      default: 'DRAFT',
      index: true,
    },
    preconditions: { type: String, trim: true, default: '' },
    postconditions: { type: String, trim: true, default: '' },
    steps: { type: [stepSchema], default: [] },
    expectedResult: { type: String, trim: true, default: '' },
    tags: { type: [String], default: [] },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    authorName: { type: String, trim: true, default: '' },
    version: { type: String, trim: true, default: '1.0' },
    attachments: [
      {
        name: { type: String, trim: true },
        url: { type: String, trim: true, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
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

export const TestCase = mongoose.model('TestCase', schema);
