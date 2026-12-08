import mongoose from 'mongoose';

const { Schema } = mongoose;

const storySchema = new Schema(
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

    milestoneId: {
      type: Schema.Types.ObjectId,
      ref: 'Milestone',
      required: true,
      index: true,
    },

    sprintId: {
      type: Schema.Types.ObjectId,
      ref: 'Sprint',
      required: true,
      index: true,
    },

    requirementId: {
      type: Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
      index: true,
    },

    storyId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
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

    acceptanceCriteria: {
      type: [String],
      required: true,
      default: [],
    },

    priority: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      index: true,
    },

    storyPoints: {
      type: Number,
      default: null,
      min: 0,
    },

    status: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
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

storySchema.index(
  {
    organizationId: 1,
    storyId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

storySchema.index({
  organizationId: 1,
  projectId: 1,
  sprintId: 1,
  status: 1,
  deletedAt: 1,
});

storySchema.index({
  organizationId: 1,
  requirementId: 1,
  deletedAt: 1,
});

storySchema.index({
  organizationId: 1,
  milestoneId: 1,
  deletedAt: 1,
});

storySchema.index({
  organizationId: 1,
  ownerId: 1,
  status: 1,
});

storySchema.index({
  organizationId: 1,
  sprintId: 1,
  storyPoints: 1,
});

storySchema.methods.toSafeObject = function () {
  return this.toObject();
};

storySchema.methods.softDelete = function (userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;

  return this.save();
};

export const Story = mongoose.model(
  'Story',
  storySchema
);