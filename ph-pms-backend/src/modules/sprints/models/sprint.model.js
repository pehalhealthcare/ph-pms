import mongoose from 'mongoose';

const { Schema } = mongoose;

const sprintSchema = new Schema(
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

    sprintCode: {
      type: String,
      trim: true,
      index: true,
    },

    milestoneId: {
      type: Schema.Types.ObjectId,
      ref: 'Milestone',
      required: false,
      default: null,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    goal: {
      type: String,
      required: false,
      default: '',
      trim: true,
      maxlength: 5000,
    },

    startDate: {
      type: Date,
      required: true,
      index: true,
    },

    endDate: {
      type: Date,
      required: true,
      index: true,
    },

    status: {
      type: String,
      required: true,
      trim: true,
      index: true,
      default: 'PLANNED',
    },

    capacity: {
      type: Number,
      default: 40,
    },

    plannedStoryPoints: {
      type: Number,
      default: 0,
    },

    completedStoryPoints: {
      type: Number,
      default: 0,
    },

    velocity: {
      type: Number,
      default: 0,
    },

    priority: {
      type: String,
      default: 'Medium',
      trim: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    ownerName: {
      type: String,
      trim: true,
      default: '',
    },

    type: {
      type: String,
      trim: true,
      default: 'Development',
    },

    category: {
      type: String,
      trim: true,
      default: 'Feature Development',
    },

    businessValue: {
      type: String,
      trim: true,
      default: 'High',
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    outcomes: {
      type: String,
      trim: true,
      default: '',
    },

    definitionOfDone: {
      type: String,
      trim: true,
      default: '',
    },

    tags: {
      type: [String],
      default: [],
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    durationDays: {
      type: Number,
      default: 14,
    },

    sprintColor: {
      type: String,
      default: '#2563EB',
    },

    retrospective: {
      type: Schema.Types.Mixed,
      default: {},
    },

    review: {
      type: Schema.Types.Mixed,
      default: {},
    },

    planning: {
      type: Schema.Types.Mixed,
      default: {},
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

sprintSchema.index({
  organizationId: 1,
  projectId: 1,
  deletedAt: 1,
});

sprintSchema.index({
  organizationId: 1,
  milestoneId: 1,
  deletedAt: 1,
});

sprintSchema.index({
  organizationId: 1,
  status: 1,
  startDate: 1,
});

sprintSchema.index({
  organizationId: 1,
  startDate: 1,
  endDate: 1,
});

sprintSchema.methods.toSafeObject = function () {
  return this.toObject();
};

sprintSchema.methods.softDelete = function (userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;

  return this.save();
};

export const Sprint = mongoose.model(
  'Sprint',
  sprintSchema
);