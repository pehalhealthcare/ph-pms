import mongoose from 'mongoose';

const { Schema } = mongoose;

const projectSchema = new Schema(
  {
    /**
     * Organization
     */
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },

    /**
     * Project ID
     */
    projectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 60,
    },

    /**
     * Project Name
     */
    projectName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 250,
    },

    /**
     * Client
     */
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Client',
      required: false,
      default: null,
      index: true,
    },

    /**
     * Business Unit
     */
    businessUnit: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
      index: true,
    },

    /**
     * Project Category
     */
    projectCategory: {
      type: String,
      trim: true,
      maxlength: 100,
      required: true,
      index: true,
    },

    /**
     * Custom category label.
     *
     * Used only when projectCategory = CUSTOM.
     */
    customCategory: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    /**
     * Description
     */
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: null,
    },

    /**
     * Technology
     *
     * BRD identifies Technology as a core project field.
     * Detailed technology master is handled separately.
     */
    technology: {
      type: [String],
      default: [],
    },

    /**
     * Project Ownership
     */
    projectManagerId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    technicalLeadId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    qaLeadId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    businessAnalystId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    deliveryHeadId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    /**
     * Timeline
     */
    startDate: {
      type: Date,
      default: null,
      index: true,
    },

    targetCompletion: {
      type: Date,
      default: null,
      index: true,
    },

    actualCompletion: {
      type: Date,
      default: null,
    },

    targetRelease: {
      type: Date,
      default: null,
    },

    /**
     * Commercial
     */
    contractType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    contractValue: {
      type: Number,
      min: 0,
      default: null,
    },

    budget: {
      type: Number,
      min: 0,
      default: null,
    },

    currency: {
      type: String,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 3,
      default: 'INR',
    },

    billingType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    advanceAmount: {
      type: Number,
      min: 0,
      default: null,
    },

    estimatedHours: {
      type: Number,
      min: 0,
      default: null,
    },

    /**
     * Warranty / AMC
     */
    warranty: {
      type: Schema.Types.Mixed,
      default: null,
    },

    amc: {
      type: Schema.Types.Mixed,
      default: null,
    },

    /**
     * Governance
     */
    priority: {
      type: String,
      enum: [
        'LOW',
        'MEDIUM',
        'HIGH',
        'CRITICAL',
      ],
      default: 'MEDIUM',
      index: true,
    },

    riskLevel: {
      type: String,
      enum: [
        'LOW',
        'MEDIUM',
        'HIGH',
        'CRITICAL',
      ],
      default: 'LOW',
      index: true,
    },

    confidentialityLevel: {
      type: String,
      enum: [
        'PUBLIC',
        'INTERNAL',
        'CONFIDENTIAL',
        'RESTRICTED',
      ],
      default: 'INTERNAL',
      index: true,
    },

    approvalWorkflowId: {
      type: Schema.Types.ObjectId,
      ref: 'Approval',
      default: null,
    },

    /**
     * Project Health
     */
    projectHealth: {
      type: String,
      enum: [
        'GREEN',
        'AMBER',
        'RED',
      ],
      default: 'GREEN',
      index: true,
    },

    /**
     * Status
     */
    status: {
      type: String,
      enum: [
        'DRAFT',
        'PENDING_APPROVAL',
        'ACTIVE',
        'ON_HOLD',
        'COMPLETED',
        'CANCELLED',
        'CLOSED',
        'ARCHIVED',
      ],
      default: 'DRAFT',
      index: true,
    },

    /**
     * Technology / Repository references
     */
    frontend: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    backend: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    database: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    cloud: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },

    repository: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    /**
     * Audit
     */
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
 * Project code must be unique within organization.
 */
projectSchema.index(
  {
    organizationId: 1,
    projectCode: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

/**
 * Project registry queries.
 */
projectSchema.index({
  organizationId: 1,
  projectName: 1,
  status: 1,
  deletedAt: 1,
});

/**
 * Client projects.
 */
projectSchema.index({
  organizationId: 1,
  clientId: 1,
  status: 1,
  deletedAt: 1,
});

/**
 * Project manager workload.
 */
projectSchema.index({
  organizationId: 1,
  projectManagerId: 1,
  status: 1,
});

/**
 * Project health dashboard.
 */
projectSchema.index({
  organizationId: 1,
  projectHealth: 1,
  status: 1,
});

/**
 * Timeline queries.
 */
projectSchema.index({
  organizationId: 1,
  startDate: 1,
  targetCompletion: 1,
});

/**
 * Priority / risk.
 */
projectSchema.index({
  organizationId: 1,
  priority: 1,
  riskLevel: 1,
  status: 1,
});

/**
 * Soft-delete queries.
 */
projectSchema.index({
  organizationId: 1,
  status: 1,
  deletedAt: 1,
});

projectSchema.methods.isActive = function () {
  return (
    this.status === 'ACTIVE' &&
    !this.deletedAt
  );
};

projectSchema.methods.softDelete = function (
  userId = null
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

projectSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Project = mongoose.model(
  'Project',
  projectSchema
);