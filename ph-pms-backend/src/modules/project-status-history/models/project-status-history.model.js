import mongoose from 'mongoose';

const { Schema } = mongoose;

const projectStatusHistorySchema = new Schema(
  {
    /**
     * -----------------------------------------------------
     * ORGANIZATION
     * -----------------------------------------------------
     */
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },

    /**
     * -----------------------------------------------------
     * PROJECT
     * -----------------------------------------------------
     */
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },

    /**
     * -----------------------------------------------------
     * PREVIOUS STATUS
     * -----------------------------------------------------
     */
    previousStatus: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    /**
     * -----------------------------------------------------
     * NEW STATUS
     * -----------------------------------------------------
     */
    newStatus: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    /**
     * -----------------------------------------------------
     * SOURCE
     * -----------------------------------------------------
     */
    source: {
      type: String,
      enum: [
        'MANUAL',
        'SYSTEM',
        'WORKFLOW',
      ],
      default: 'MANUAL',
      index: true,
    },

    /**
     * -----------------------------------------------------
     * ACTION
     * -----------------------------------------------------
     */
    action: {
      type: String,
      enum: [
        'CREATED',
        'STATUS_CHANGED',
        'STATUS_RESTORED',
      ],
      default: 'STATUS_CHANGED',
      index: true,
    },

    /**
     * -----------------------------------------------------
     * ACTOR
     * -----------------------------------------------------
     */
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    /**
     * -----------------------------------------------------
     * CHANGE REASON
     * -----------------------------------------------------
     *
     * Optional because the BRD does not explicitly define
     * a mandatory reason field for project status history.
     */
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    /**
     * -----------------------------------------------------
     * STATUS CHANGE TIME
     * -----------------------------------------------------
     */
    changedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);


/**
 * =========================================================
 * INDEXES
 * =========================================================
 */

/**
 * Project timeline/history
 */
projectStatusHistorySchema.index({
  organizationId: 1,
  projectId: 1,
  changedAt: -1,
});

/**
 * Project + status
 */
projectStatusHistorySchema.index({
  organizationId: 1,
  projectId: 1,
  newStatus: 1,
});

/**
 * Actor history
 */
projectStatusHistorySchema.index({
  organizationId: 1,
  changedBy: 1,
  changedAt: -1,
});


/**
 * =========================================================
 * SAFE OBJECT
 * =========================================================
 */

projectStatusHistorySchema.methods.toSafeObject =
  function () {
    return this.toObject();
  };


export const ProjectStatusHistory =
  mongoose.model(
    'ProjectStatusHistory',
    projectStatusHistorySchema
  );