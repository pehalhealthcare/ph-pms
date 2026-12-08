import mongoose from 'mongoose';

const { Schema } = mongoose;

const brdSchema = new Schema(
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

    brdCode: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
      default: null,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 10000,
      default: null,
    },

    brdType: {
      type: String,
      trim: true,
      default: 'Business',
    },

    version: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      default: 'v1.0',
    },

    approvalStatus: {
      type: String,
      trim: true,
      default: 'Draft',
      maxlength: 50,
    },

    priority: {
      type: String,
      trim: true,
      default: 'High',
    },

    confidentiality: {
      type: String,
      trim: true,
      default: 'Internal',
    },

    businessObjectives: {
      type: String,
      trim: true,
      default: null,
    },

    requirementsSummary: {
      type: String,
      trim: true,
      default: null,
    },

    scope: {
      type: Schema.Types.Mixed,
      default: () => ({ inScope: [], outOfScope: [] }),
    },

    deliverables: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    stakeholders: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    attachments: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },

    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

brdSchema.index({
  organizationId: 1,
  projectId: 1,
  deletedAt: 1,
});

brdSchema.index({
  organizationId: 1,
  projectId: 1,
  version: 1,
});

brdSchema.index({
  organizationId: 1,
  title: 1,
});

brdSchema.index({
  organizationId: 1,
  ownerId: 1,
});

brdSchema.index({
  organizationId: 1,
  createdAt: -1,
});

brdSchema.methods.toSafeObject = function () {
  return this.toObject();
};

brdSchema.methods.softDelete = async function ({
  deletedBy,
  session = null,
}) {
  this.deletedAt = new Date();
  this.deletedBy = deletedBy;
  this.updatedBy = deletedBy;

  await this.save(
    session
      ? { session }
      : undefined
  );

  return this;
};

export const BRD = mongoose.model(
  'BRD',
  brdSchema
);