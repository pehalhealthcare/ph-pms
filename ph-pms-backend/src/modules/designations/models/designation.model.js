import mongoose from 'mongoose';

const { Schema } = mongoose;

const designationSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },

    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 30,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    level: {
      type: String,
      enum: [
        'ENTRY',
        'JUNIOR',
        'MID',
        'SENIOR',
        'LEAD',
        'MANAGER',
        'SENIOR_MANAGER',
        'DIRECTOR',
        'EXECUTIVE',
      ],
      default: 'MID',
      index: true,
    },

    rank: {
      type: Number,
      default: 0,
      min: 0,
    },

    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
 * Unique designation code inside organization.
 *
 * Archived records are excluded so that a designation
 * can be recreated after archival.
 */
designationSchema.index(
  {
    organizationId: 1,
    code: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

/**
 * Unique designation name inside organization.
 */
designationSchema.index(
  {
    organizationId: 1,
    name: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

/**
 * Department + designation listing.
 */
designationSchema.index({
  organizationId: 1,
  departmentId: 1,
  status: 1,
  displayOrder: 1,
});

/**
 * Level based queries.
 */
designationSchema.index({
  organizationId: 1,
  level: 1,
  status: 1,
});

/**
 * Organization status filtering.
 */
designationSchema.index({
  organizationId: 1,
  status: 1,
  deletedAt: 1,
});

designationSchema.methods.isActive = function () {
  return this.status === 'ACTIVE' && !this.deletedAt;
};

designationSchema.methods.softDelete = function (userId = null) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

designationSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Designation = mongoose.model(
  'Designation',
  designationSchema
);