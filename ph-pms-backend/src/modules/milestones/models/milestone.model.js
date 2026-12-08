import mongoose from 'mongoose';

const { Schema } = mongoose;


/**
 * =========================================================
 * MILESTONE SCHEMA
 * =========================================================
 *
 * BRD-supported core:
 *
 * Project
 * Milestone
 * Weight
 *
 * Milestone progress is not stored as a manually editable
 * percentage here. It should later be calculated from
 * underlying deliverables.
 */

const milestoneSchema = new Schema(
  {
    /**
     * -------------------------------------------------------
     * ORGANIZATION
     * -------------------------------------------------------
     *
     * Multi-organization isolation.
     */
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },


    /**
     * -------------------------------------------------------
     * PROJECT
     * -------------------------------------------------------
     *
     * Every milestone belongs to a project.
     */
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },


    /**
     * -------------------------------------------------------
     * MILESTONE
     * -------------------------------------------------------
     *
     * BRD identifies the milestone itself but does not
     * prescribe a separate naming field schema.
     *
     * `name` is the minimum field required to identify
     * a milestone in the registry.
     */
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },

    milestoneCode: {
      type: String,
      trim: true,
      index: true,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    status: {
      type: String,
      trim: true,
      default: 'Upcoming',
      index: true,
    },

    priority: {
      type: String,
      trim: true,
      default: 'Medium',
    },

    type: {
      type: String,
      trim: true,
      default: 'Phase',
    },

    module: {
      type: String,
      trim: true,
      default: '',
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    startDate: {
      type: Date,
      default: null,
    },

    dueDate: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    budget: {
      type: Number,
      default: 0,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    ownerName: {
      type: String,
      trim: true,
      default: '',
    },

    businessObjective: {
      type: String,
      trim: true,
      default: '',
    },

    acceptanceCriteria: {
      type: String,
      trim: true,
      default: '',
    },

    businessRules: {
      type: String,
      trim: true,
      default: '',
    },

    dependencies: {
      type: String,
      trim: true,
      default: '',
    },

    requestedBy: {
      type: String,
      trim: true,
      default: '',
    },

    notes: {
      type: String,
      trim: true,
      default: '',
    },


    /**
     * -------------------------------------------------------
     * WEIGHT
     * -------------------------------------------------------
     *
     * BRD:
     * - milestone weight is configurable
     * - total milestone weight must equal 100%
     */
    weight: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },


    /**
     * -------------------------------------------------------
     * AUDIT
     * -------------------------------------------------------
     *
     * Standard audit fields already used by the PMS
     * modules.
     */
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


    /**
     * -------------------------------------------------------
     * SOFT DELETE
     * -------------------------------------------------------
     */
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


/**
 * =========================================================
 * INDEXES
 * =========================================================
 */


/**
 * Registry / project lookup.
 */
milestoneSchema.index({
  organizationId: 1,
  projectId: 1,
  deletedAt: 1,
});


/**
 * Milestone ordering / registry lookup.
 */
milestoneSchema.index({
  organizationId: 1,
  projectId: 1,
  name: 1,
});


/**
 * Weight-related project queries.
 */
milestoneSchema.index({
  organizationId: 1,
  projectId: 1,
  weight: 1,
});


/**
 * =========================================================
 * SAFE OBJECT
 * =========================================================
 */

milestoneSchema.methods.toSafeObject =
  function () {
    return this.toObject();
  };


/**
 * =========================================================
 * SOFT DELETE
 * =========================================================
 */

milestoneSchema.methods.softDelete =
  async function ({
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


/**
 * =========================================================
 * MODEL
 * =========================================================
 */

export const Milestone =
  mongoose.model(
    'Milestone',
    milestoneSchema
  );