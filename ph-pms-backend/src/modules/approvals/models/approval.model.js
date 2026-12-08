import mongoose from 'mongoose';

const { Schema } = mongoose;

const discussionCommentSchema = new Schema(
  {
    text: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: 'User' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const approvalActivitySchema = new Schema(
  {
    action: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: 'System' },
    details: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const approvalSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: [
        'PROJECT',
        'BRD',
        'RESOURCE',
        'TIMESHEET',
        'CHANGE_REQUEST',
        'DEPLOYMENT',
        'INVOICE',
        'EXPENSE',
        'PROJECT_CLOSURE',
        'DOCUMENT',
        'LEAVE',
        'PROCUREMENT',
      ],
      required: true,
      index: true,
    },
    entityId: {
      type: Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
      index: true,
    },
    entityCode: { type: String, default: null },
    title: { type: String, required: true, trim: true, maxlength: 250 },
    description: { type: String, default: null },
    priority: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' },
    dueDate: { type: Date, default: null },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedByName: { type: String, trim: true, default: '' },
    requiredRole: {
      type: String,
      enum: [
        'CXO',
        'MD',
        'VP',
        'PRESIDENT',
        'PROJECT_MANAGER',
        'TEAM_LEAD',
        'ACCOUNTS',
        'BDA',
        'HIERARCHY',
      ],
      default: 'HIERARCHY',
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'ESCALATED', 'CANCELLED', 'DELEGATED', 'CHANGES_REQUESTED'],
      default: 'PENDING',
      index: true,
    },
    commercialImpact: { type: Number, default: 0 },
    timelineImpactDays: { type: Number, default: 0 },
    comments: { type: String, default: null },
    decisionBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decisionByName: { type: String, trim: true, default: '' },
    decisionAt: { type: Date, default: null },
    delegatedToId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    delegatedToName: { type: String, trim: true, default: '' },
    secondaryDecisionBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    secondaryDecisionAt: { type: Date, default: null },
    discussionComments: { type: [discussionCommentSchema], default: [] },
    activityLog: { type: [approvalActivitySchema], default: [] },
  },
  { timestamps: true }
);

const approvalRuleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    ruleCode: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    conditionField: { type: String, default: 'commercialImpact' },
    conditionOperator: { type: String, enum: ['GT', 'GTE', 'LT', 'EQ', 'ALWAYS'], default: 'GT' },
    conditionValue: { type: String, default: '0' },
    levels: {
      type: [{ level: Number, role: String }],
      default: [{ level: 1, role: 'PROJECT_MANAGER' }],
    },
    allowDelegation: { type: Boolean, default: true },
    requireComments: { type: Boolean, default: false },
    autoEscalateDays: { type: Number, default: 2 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
    updatedByName: { type: String, default: 'System' },
  },
  { timestamps: true, versionKey: false }
);

const approvalDelegationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    type: { type: String, enum: ['DELEGATION', 'ESCALATION'], default: 'DELEGATION', index: true },
    fromUserName: { type: String, trim: true, required: true },
    toUserId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    toUserName: { type: String, trim: true, required: true },
    reason: { type: String, trim: true, default: '' },
    requestTypes: { type: [String], default: ['ALL'] },
    validFrom: { type: Date, default: Date.now },
    validTo: { type: Date, default: null },
    slaDays: { type: Number, default: 2 },
    notifyDelegate: { type: Boolean, default: true },
    status: { type: String, enum: ['ACTIVE', 'SCHEDULED', 'EXPIRED', 'REVOKED'], default: 'ACTIVE' },
    createdByName: { type: String, trim: true, default: 'Admin' },
  },
  { timestamps: true, versionKey: false }
);

export const Approval = mongoose.models.Approval || mongoose.model('Approval', approvalSchema);
export const ApprovalRule = mongoose.models.ApprovalRule || mongoose.model('ApprovalRule', approvalRuleSchema);
export const ApprovalDelegation =
  mongoose.models.ApprovalDelegation || mongoose.model('ApprovalDelegation', approvalDelegationSchema);
