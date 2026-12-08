import mongoose from "mongoose";

const accessPolicySchema = new mongoose.Schema(
  {
    projectAccess: {
      mode: {
        type: String,
        enum: ["ALL", "SELECTED", "NONE"],
        default: "ALL",
      },

      projectIds: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Project",
        },
      ],
    },

    dataScope: {
      type: String,
      enum: [
        "ALL",
        "SELF",
        "TEAM",
        "DEPARTMENT",
        "PROJECT",
        "CLIENT",
        "ORGANIZATION",
      ],
      default: "ORGANIZATION",
    },

    conditions: {
      allowOwnData: {
        type: Boolean,
        default: true,
      },

      allowTeamData: {
        type: Boolean,
        default: false,
      },

      allowDepartmentData: {
        type: Boolean,
        default: false,
      },

      allowClientData: {
        type: Boolean,
        default: false,
      },

      allowFinancialData: {
        type: Boolean,
        default: false,
      },
    },

    additionalAccess: {
      timesheetSubmission: {
        type: Boolean,
        default: false,
      },

      expenseSubmission: {
        type: Boolean,
        default: false,
      },

      resourceAllocation: {
        type: Boolean,
        default: false,
      },

      budgetView: {
        type: Boolean,
        default: false,
      },

      financialApprovals: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    _id: false,
  }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    firstName: {
      type: String,
      trim: true,
      maxlength: 60,
    },

    lastName: {
      type: String,
      trim: true,
      maxlength: 60,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    username: {
      type: String,
      lowercase: true,
      trim: true,
      maxlength: 80,
      sparse: true,
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    status: {
      type: String,
      enum: [
        "ACTIVE",
        "INACTIVE",
        "SUSPENDED",
        "LOCKED",
      ],
      default: "ACTIVE",
      index: true,
    },

    accountType: {
      type: String,
      enum: [
        "REGULAR",
        "SYSTEM",
        "CLIENT",
        "CONTRACTOR",
        "SERVICE",
      ],
      default: "REGULAR",
      index: true,
    },

    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },

    roles: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Role",
      },
    ],

    /*
     * Direct permission overrides.
     *
     * Roles remain the primary RBAC mechanism.
     * Direct permissions are explicit user-level grants.
     */
    permissions: {
      type: [String],
      default: [],
    },

    accessPolicy: {
      type: accessPolicySchema,
      default: () => ({}),
    },

    mfaEnabled: {
      type: Boolean,
      default: false,
      index: true,
    },

    mfaMethod: {
      type: String,
      enum: [
        "NONE",
        "AUTHENTICATOR",
        "SMS",
        "EMAIL",
      ],
      default: "NONE",
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
      index: true,
    },

    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    passwordHistory: {
      type: [String],
      default: [],
      select: false,
    },

    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    lockUntil: {
      type: Date,
      default: null,
    },

    refreshTokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    lastActivityAt: {
      type: Date,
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
| INDEXES
|--------------------------------------------------------------------------
*/

userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: {
        $type: "string",
      },
    },
    name: "uniq_user_email",
  }
);

userSchema.index({
  organizationId: 1,
  status: 1,
});

userSchema.index({
  organizationId: 1,
  roles: 1,
});

userSchema.index({
  organizationId: 1,
  createdAt: -1,
});

userSchema.index({
  organizationId: 1,
  lastLoginAt: -1,
});

userSchema.index(
  {
    organizationId: 1,
    username: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      username: {
        $type: "string",
      },
    },
    name: "uniq_org_username",
  }
);

export const User = mongoose.model(
  "User",
  userSchema
);