import mongoose from "mongoose";

const permissionSchema =
  new mongoose.Schema(
    {
      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150,
      },

      /*
       * Example:
       *
       * USERS.VIEW
       * PROJECTS.CREATE
       * TASKS.UPDATE
       */
      code: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 150,
      },

      /*
       * FSD / RBAC:
       *
       * Module
       */
      module: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 100,
      },

      /*
       * Resource
       */
      resource: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 100,
      },

      /*
       * Action
       */
      action: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        enum: [
          "VIEW",
          "CREATE",
          "UPDATE",
          "DELETE",
          "APPROVE",
          "ASSIGN",
          "EXPORT",
          "ADMINISTER",
        ],
      },

      /*
       * Scope
       */
      scope: {
        type: String,
        required: true,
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

      description: {
        type: String,
        trim: true,
        maxlength: 500,
        default: null,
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
 * Permission code is globally unique.
 */
permissionSchema.index(
  {
    code: 1,
  },
  {
    unique: true,
  }
);

/*
 * Useful for catalog filtering.
 */
permissionSchema.index({
  module: 1,
  resource: 1,
  action: 1,
  scope: 1,
});

export const Permission =
  mongoose.model(
    "Permission",
    permissionSchema
  );