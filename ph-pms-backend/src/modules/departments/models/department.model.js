import mongoose from 'mongoose';

const { Schema } = mongoose;

const departmentSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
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
        'FUNCTIONAL',
        'BUSINESS_UNIT',
        'SUPPORT',
        'TECHNICAL',
      ],
      default: 'FUNCTIONAL',
      index: true,
    },

    parentDepartmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },

    headEmployeeId: {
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

/*
|--------------------------------------------------------------------------
| Organization Scoped Unique Indexes
|--------------------------------------------------------------------------
|
| Same department name/code can exist in different organizations.
| But within one organization, active records must be unique.
|
*/

departmentSchema.index(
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

departmentSchema.index(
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

/*
|--------------------------------------------------------------------------
| Listing / Filtering Indexes
|--------------------------------------------------------------------------
*/

departmentSchema.index({
  organizationId: 1,
  status: 1,
  deletedAt: 1,
});

departmentSchema.index({
  organizationId: 1,
  parentDepartmentId: 1,
  displayOrder: 1,
});

departmentSchema.index({
  organizationId: 1,
  type: 1,
  status: 1,
});

/*
|--------------------------------------------------------------------------
| Methods
|--------------------------------------------------------------------------
*/

departmentSchema.methods.isActive = function () {
  return (
    this.status === 'ACTIVE' &&
    !this.deletedAt
  );
};

departmentSchema.methods.softDelete = function (
  userId = null
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

departmentSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Department = mongoose.model(
  'Department',
  departmentSchema
);