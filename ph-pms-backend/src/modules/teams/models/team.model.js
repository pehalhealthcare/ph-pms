import mongoose from 'mongoose';

const { Schema } = mongoose;

const teamModelSchema = new Schema(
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

    type: {
      type: String,
      enum: [
        'DEVELOPMENT',
        'QA',
        'DESIGN',
        'DEVOPS',
        'MANAGEMENT',
        'SALES',
        'SUPPORT',
        'CROSS_FUNCTIONAL',
        'OTHER',
      ],
      default: 'OTHER',
      index: true,
    },

    teamLeadEmployeeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        'ACTIVE',
        'INACTIVE',
        'ARCHIVED',
      ],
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
 * Team name must be unique within organization.
 */
teamModelSchema.index(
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
 * Team code must be unique within organization.
 */
teamModelSchema.index(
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
 * Department team listing.
 */
teamModelSchema.index({
  organizationId: 1,
  departmentId: 1,
  status: 1,
  displayOrder: 1,
});

/**
 * Team type filtering.
 */
teamModelSchema.index({
  organizationId: 1,
  type: 1,
  status: 1,
});

/**
 * Team lead lookup.
 */
teamModelSchema.index({
  organizationId: 1,
  teamLeadEmployeeId: 1,
});

/**
 * Organization status queries.
 */
teamModelSchema.index({
  organizationId: 1,
  status: 1,
  deletedAt: 1,
});

teamModelSchema.methods.isActive = function () {
  return this.status === 'ACTIVE' && !this.deletedAt;
};

teamModelSchema.methods.softDelete = function (
  userId = null
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

teamModelSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Team = mongoose.model(
  'Team',
  teamModelSchema
);