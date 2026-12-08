import mongoose from 'mongoose';

const { Schema } = mongoose;

const taskDependencySchema = new Schema(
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

    dependsOnTaskId: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      index: true,
    },

    type: {
      type: String,
      required: true,
      trim: true,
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
 * Prevent duplicate active dependency
 * between same two tasks.
 */
taskDependencySchema.index(
  {
    organizationId: 1,
    taskId: 1,
    dependsOnTaskId: 1,
    type: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

taskDependencySchema.index({
  organizationId: 1,
  projectId: 1,
  taskId: 1,
  deletedAt: 1,
});

taskDependencySchema.index({
  organizationId: 1,
  projectId: 1,
  dependsOnTaskId: 1,
  deletedAt: 1,
});

taskDependencySchema.index({
  organizationId: 1,
  type: 1,
  deletedAt: 1,
});

taskDependencySchema.index({
  organizationId: 1,
  createdAt: -1,
});

taskDependencySchema.methods.toSafeObject = function () {
  return this.toObject();
};

taskDependencySchema.methods.softDelete = function (
  userId
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;

  return this.save();
};

export const TaskDependency =
  mongoose.model(
    'TaskDependency',
    taskDependencySchema
  );