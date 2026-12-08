import mongoose from "mongoose";

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    /*
     * ========================================================
     * ROLE -> PERMISSION RELATION
     * ========================================================
     */

    permissions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Permission",
      },
    ],

    /*
     * Default scope of the role.
     *
     * Individual Permission documents also contain scope.
     */
    scope: {
      type: String,
      enum: [
        "SELF",
        "TEAM",
        "DEPARTMENT",
        "PROJECT",
        "CLIENT",
        "ORGANIZATION",
        "ALL",
      ],
      default: "ORGANIZATION",
    },

    status: {
      type: String,
      enum: [
        "ACTIVE",
        "INACTIVE",
      ],
      default: "ACTIVE",
      index: true,
    },

    isSystem: {
      type: Boolean,
      default: false,
    },

    hierarchyLevel: {
      type: Number,
      default: 6,
      min: 1,
      max: 20,
    },

    /*
     * null = system/global role
     *
     * ObjectId = organization role
     */
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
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
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/*
 * ============================================================
 * INDEXES
 * ============================================================
 */

/*
 * Organization role codes must be unique
 * inside an organization.
 */
roleSchema.index(
  {
    organizationId: 1,
    code: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: {
        $type: "objectId",
      },
    },
  }
);

/*
 * Global/system role codes must also be unique.
 */
roleSchema.index(
  {
    code: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: null,
    },
  }
);

roleSchema.index({
  organizationId: 1,
  status: 1,
});

roleSchema.index({
  organizationId: 1,
  createdAt: -1,
});

export const Role =
  mongoose.model(
    "Role",
    roleSchema
  );