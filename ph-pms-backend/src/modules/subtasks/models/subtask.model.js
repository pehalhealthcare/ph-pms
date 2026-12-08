import mongoose from 'mongoose';

const { Schema } = mongoose;

const subtaskSchema = new Schema(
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

    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      index: true,
    },

    subtaskId: {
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

    priority: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      index: true,
    },

    status: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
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

/**
 * Subtask ID unique within organization
 * for active records.
 */
subtaskSchema.index(
  {
    organizationId: 1,
    subtaskId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

subtaskSchema.index({
  organizationId: 1,
  projectId: 1,
  taskId: 1,
  status: 1,
  deletedAt: 1,
});

subtaskSchema.index({
  organizationId: 1,
  taskId: 1,
  deletedAt: 1,
});

subtaskSchema.index({
  organizationId: 1,
  assigneeId: 1,
  status: 1,
});

subtaskSchema.index({
  organizationId: 1,
  dueDate: 1,
  status: 1,
});

subtaskSchema.methods.toSafeObject = function () {
  return this.toObject();
};

subtaskSchema.methods.softDelete = function (userId) {
  this.deletedAt = new Date();
  this.deletedBy = userId;

  return this.save();
};

export const Subtask = mongoose.model(
  'Subtask',
  subtaskSchema
);