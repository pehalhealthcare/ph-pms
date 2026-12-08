import mongoose from 'mongoose';

const { Schema } = mongoose;

const skillSchema = new Schema(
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
      maxlength: 50,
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
        'TECHNICAL',
        'SOFT',
        'MANAGEMENT',
        'DOMAIN',
        'TOOL',
        'OTHER',
      ],
      default: 'TECHNICAL',
      index: true,
    },

    category: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
      index: true,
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

    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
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
 * Skill name unique per organization.
 */
skillSchema.index(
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
 * Skill code unique per organization.
 */
skillSchema.index(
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
 * Fast skill filtering.
 */
skillSchema.index({
  organizationId: 1,
  type: 1,
  status: 1,
});

skillSchema.index({
  organizationId: 1,
  category: 1,
  status: 1,
});

skillSchema.index({
  organizationId: 1,
  status: 1,
  displayOrder: 1,
});

skillSchema.methods.isActive = function () {
  return (
    this.status === 'ACTIVE' &&
    !this.deletedAt
  );
};

skillSchema.methods.softDelete = function (
  userId = null
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

skillSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Skill = mongoose.model(
  'Skill',
  skillSchema
);