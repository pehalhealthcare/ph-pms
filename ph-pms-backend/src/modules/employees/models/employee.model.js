import mongoose from "mongoose";

const schema =
  new mongoose.Schema(
    {
      employeeCode: {
        type: String,
        trim: true,
        maxlength: 50,
      },

      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        index: true,
      },

      departmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Department",
        index: true,
      },

      designationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Designation",
      },

      teamId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Team",
        default: null,
      },

      reportingManagerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        default: null,
      },

      secondaryManagerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        default: null,
      },

      skills: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Skill",
        },
      ],

      firstName: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      middleName: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      lastName: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      displayName: {
        type: String,
        trim: true,
        maxlength: 200,
      },

      email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 150,
      },

      phone: {
        type: String,
        trim: true,
        maxlength: 30,
      },

      managerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
      },

      functionalManagerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        default: null,
      },

      projectManagerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        default: null,
      },

      effectiveFrom: {
        type: Date,
        default: null,
      },

      effectiveTo: {
        type: Date,
        default: null,
      },

      salaryEncrypted: {
        type: String,
        default: null,
        select: false,
      },

      hourlyCostRate: {
        type: Number,
        min: 0,
        default: null,
      },

      billingRate: {
        type: Number,
        min: 0,
        default: null,
      },

      joiningDate: {
        type: Date,
      },

      employmentType: {
        type: String,
        enum: [
          "FULL_TIME",
          "PART_TIME",
          "CONTRACT",
          "INTERN",
          "FREELANCE",
          "CONSULTANT",
        ],
        default: "FULL_TIME",
      },

      location: {
        type: String,
        trim: true,
        maxlength: 120,
      },

      timeZone: {
        type: String,
        trim: true,
        default: "Asia/Kolkata",
      },

      workShift: {
        type: String,
        trim: true,
        maxlength: 120,
      },

      costCenter: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      primaryProjectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        default: null,
      },

      bio: {
        type: String,
        trim: true,
        maxlength: 1000,
      },

      avatarUrl: {
        type: String,
        default: "",
      },

      status: {
        type: String,
        enum: [
          "ACTIVE",
          "INACTIVE",
          "ON_LEAVE",
          "TERMINATED",
        ],
        default: "ACTIVE",
        index: true,
      },

      organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },

      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },

      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },
    {
      timestamps: true,
      versionKey: false,
      strictPopulate: false,
    }
  );

schema.index(
  {
    organizationId: 1,
    employeeCode: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      employeeCode: {
        $type: "string",
      },
    },
  }
);

schema.index({
  organizationId: 1,
  departmentId: 1,
});

schema.index({
  organizationId: 1,
  userId: 1,
});

export const Employee =
  mongoose.model(
    "Employee",
    schema
  );