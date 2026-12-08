
import mongoose from 'mongoose';

const { Schema } = mongoose;

const projectMemberSchema = new Schema(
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

    employeeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },

    role: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'MEMBER',
    },

    allocationPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    updatedBy: {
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

projectMemberSchema.pre('validate', function (next) {
  if (
    this.startDate &&
    this.endDate &&
    this.endDate < this.startDate
  ) {
    this.invalidate(
      'endDate',
      'End date cannot be earlier than start date.'
    );
  }

  next();
});

projectMemberSchema.index(
  {
    organizationId: 1,
    projectId: 1,
    employeeId: 1,
  },
  {
    unique: true,
  }
);

projectMemberSchema.index({
  organizationId: 1,
  projectId: 1,
  status: 1,
});

projectMemberSchema.index({
  organizationId: 1,
  employeeId: 1,
  status: 1,
});

export const ProjectMember = mongoose.model(
  'ProjectMember',
  projectMemberSchema
);
