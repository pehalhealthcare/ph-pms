import mongoose from 'mongoose';

const { Schema } = mongoose;

const requirementSchema = new Schema(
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

    brdId: {
      type: Schema.Types.ObjectId,
      ref: 'BRD',
      required: true,
      index: true,
    },

    // Business Requirement ID
    requirementId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },

    type: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },

    module: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    businessRule: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    priority: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      index: true,
    },

    acceptanceCriteria: {
      type: [String],
      required: true,
      default: [],
    },

    dependencies: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Requirement',
      },
    ],

    attachments: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Media',
      },
    ],

    requesterId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: false,
      default: null,
      index: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: false,
      default: null,
      index: true,
    },

    baId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: false,
      default: null,
      index: true,
    },

    status: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    version: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    approvalStatus: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: 'PENDING',
      index: true,
    },

    source: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    clientInternal: {
      type: String,
      required: true,
      trim: true,
      enum: ['CLIENT', 'INTERNAL'],
      index: true,
    },

    businessImpact: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    relatedTasks: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],

    relatedBugs: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Bug',
      },
    ],

    relatedCR: [
      {
        type: Schema.Types.ObjectId,
        ref: 'ChangeRequest',
      },
    ],

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/**
 * Requirement ID should be unique among active
 * requirements inside an organization.
 */
requirementSchema.index(
  {
    organizationId: 1,
    requirementId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

requirementSchema.index({
  organizationId: 1,
  projectId: 1,
  status: 1,
  deletedAt: 1,
});

requirementSchema.index({
  organizationId: 1,
  brdId: 1,
  deletedAt: 1,
});

requirementSchema.index({
  organizationId: 1,
  ownerId: 1,
  status: 1,
});

requirementSchema.index({
  organizationId: 1,
  requesterId: 1,
});

requirementSchema.index({
  organizationId: 1,
  module: 1,
  priority: 1,
});

requirementSchema.index({
  organizationId: 1,
  createdAt: -1,
});

requirementSchema.methods.toSafeObject = function () {
  return this.toObject();
};

requirementSchema.methods.softDelete = function (userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  return this.save();
};

export const Requirement = mongoose.model(
  'Requirement',
  requirementSchema
);