import mongoose from 'mongoose';

const { Schema } = mongoose;

const taskSchema = new Schema(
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
      required: false,
      default: null,
      index: true,
    },

    sprintId: {
      type: Schema.Types.ObjectId,
      ref: 'Sprint',
      required: false,
      default: null,
      index: true,
    },

    requirementId: {
      type: Schema.Types.ObjectId,
      ref: 'Requirement',
      required: false,
      default: null,
      index: true,
    },

    storyId: {
      type: Schema.Types.ObjectId,
      ref: 'Story',
      required: false,
      default: null,
      index: true,
    },

    taskId: {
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
      required: false,
      default: '',
      trim: true,
      maxlength: 10000,
    },

    priority: {
      type: String,
      required: false,
      default: 'MEDIUM',
      trim: true,
      maxlength: 50,
      index: true,
    },

    status: {
      type: String,
      required: false,
      default: 'BACKLOG',
      trim: true,
      index: true,
    },

    type: {
      type: String,
      default: 'Task',
      trim: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    dependencies: {
      type: [String],
      default: [],
    },

    blockedBy: {
      type: [String],
      default: [],
    },

    comments: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    timeLogs: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: false,
      default: null,
      index: true,
    },

    assigneeName: {
      type: String,
      trim: true,
      default: '',
    },

    reporterName: {
      type: String,
      trim: true,
      default: '',
    },

    storyPoints: {
      type: Number,
      min: 0,
      default: 0,
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    category: {
      type: String,
      trim: true,
      default: 'Feature',
    },

    risk: {
      type: String,
      trim: true,
      default: 'Low',
    },

    acceptanceCriteria: {
      type: String,
      trim: true,
      default: '',
    },

    definitionOfDone: {
      type: String,
      trim: true,
      default: '',
    },

    designLink: {
      type: String,
      trim: true,
      default: '',
    },

    apiLink: {
      type: String,
      trim: true,
      default: '',
    },

    attachments: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    activityLog: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    estimatedHours: {
      type: Number,
      min: 0,
      default: null,
    },

    actualHours: {
      type: Number,
      min: 0,
      default: 0,
    },

    startDate: {
      type: Date,
      default: null,
    },

    dueDate: {
      type: Date,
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

taskSchema.index(
  {
    organizationId: 1,
    taskId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

taskSchema.index({
  organizationId: 1,
  projectId: 1,
  sprintId: 1,
  status: 1,
  deletedAt: 1,
});

taskSchema.index({
  organizationId: 1,
  storyId: 1,
  deletedAt: 1,
});

taskSchema.index({
  organizationId: 1,
  assigneeId: 1,
  status: 1,
});

taskSchema.index({
  organizationId: 1,
  priority: 1,
  status: 1,
});

taskSchema.index({
  organizationId: 1,
  dueDate: 1,
  status: 1,
});

taskSchema.methods.toSafeObject = function () {
  return this.toObject();
};

taskSchema.methods.softDelete = function (userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;

  return this.save();
};

export const Task = mongoose.model(
  'Task',
  taskSchema
);