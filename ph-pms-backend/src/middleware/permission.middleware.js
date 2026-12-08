import mongoose from "mongoose";

import { Role } from "../modules/roles/models/role.model.js";
import { Permission } from "../modules/permissions/models/permission.model.js";

/*
|--------------------------------------------------------------------------
| Permission Helpers
|--------------------------------------------------------------------------
*/

const normalizePermission = (value) => {
  if (!value) {
    return "";
  }

  return String(value)
    .trim()
    .toUpperCase();
};

const getPermissionCode = (permission) => {
  if (!permission) {
    return "";
  }

  /*
  | Permission stored as string
  */
  if (typeof permission === "string") {
    return normalizePermission(permission);
  }

  /*
  | Permission populated as object
  */
  if (
    typeof permission === "object" &&
    permission.code
  ) {
    return normalizePermission(
      permission.code
    );
  }

  /*
  | Permission object without code
  */
  if (
    typeof permission === "object" &&
    permission.module &&
    permission.resource &&
    permission.action
  ) {
    return normalizePermission(
      `${permission.module}.${permission.resource}.${permission.action}`
    );
  }

  return "";
};

/*
|--------------------------------------------------------------------------
| ObjectId Helper
|--------------------------------------------------------------------------
*/

const isObjectId = (value) => {
  return mongoose.Types.ObjectId.isValid(
    value
  );
};

/*
|--------------------------------------------------------------------------
| Resolve User Roles
|--------------------------------------------------------------------------
|
| req.user.roles can be:
|
| 1. populated Role objects
| 2. ObjectId values
| 3. string ObjectIds
|
| We support all three.
|
*/

const resolveUserRoles = async (user) => {
  const rawRoles = Array.isArray(user?.roles)
    ? user.roles
    : [];

  if (!rawRoles.length) {
    return [];
  }

  const populatedRoles = [];
  const roleIds = [];

  for (const role of rawRoles) {
    if (!role) {
      continue;
    }

    /*
    | Already populated
    */
    if (
      typeof role === "object" &&
      role._id
    ) {
      populatedRoles.push(role);
      continue;
    }

    /*
    | ObjectId / string ID
    */
    const roleId =
      typeof role === "object" &&
      role.toString
        ? role.toString()
        : String(role);

    if (isObjectId(roleId)) {
      roleIds.push(roleId);
    }
  }

  /*
  | If auth middleware already populated roles,
  | still use them directly.
  */
  if (!roleIds.length) {
    return populatedRoles;
  }

  const organizationId =
    user?.organizationId || null;

  const organizationFilter =
    organizationId &&
    isObjectId(organizationId)
      ? {
          $or: [
            {
              organizationId,
            },
            {
              organizationId: null,
            },
          ],
        }
      : {
          organizationId: null,
        };

  const roles = await Role.find({
    _id: {
      $in: roleIds,
    },

    status: "ACTIVE",

    ...organizationFilter,
  })
    .select(
      "_id name code description permissions scope status organizationId"
    )
    .populate({
      path: "permissions",
      select:
        "_id name code module resource action scope description",
    })
    .lean();

  return [
    ...populatedRoles,
    ...roles,
  ];
};

/*
|--------------------------------------------------------------------------
| Get User Permissions
|--------------------------------------------------------------------------
*/

export const getUserPermissions =
  async (user) => {
    const permissions = new Set();

    /*
    |--------------------------------------------------------------------------
    | Direct user permissions
    |--------------------------------------------------------------------------
    */

    if (
      Array.isArray(user?.permissions)
    ) {
      for (
        const permission of user.permissions
      ) {
        const code =
          getPermissionCode(
            permission
          );

        if (code) {
          permissions.add(code);
        }
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Role permissions
    |--------------------------------------------------------------------------
    */

    const roles =
      await resolveUserRoles(user);

    for (const role of roles) {
      if (
        role?.status &&
        role.status !== "ACTIVE"
      ) {
        continue;
      }

      if (
        !Array.isArray(
          role?.permissions
        )
      ) {
        continue;
      }

      for (
        const permission of
          role.permissions
      ) {
        const code =
          getPermissionCode(
            permission
          );

        if (code) {
          permissions.add(code);
        }
      }
    }

    return permissions;
  };

/*
|--------------------------------------------------------------------------
| Has Permission
|--------------------------------------------------------------------------
*/

export const hasPermission =
  async (
    user,
    requiredPermission
  ) => {
    const required =
      normalizePermission(
        requiredPermission
      );

    if (!required) {
      return false;
    }

    const permissions =
      await getUserPermissions(
        user
      );

    /*
    | Exact permission
    */
    if (
      permissions.has(required)
    ) {
      return true;
    }

    /*
    | Full wildcard
    */
    if (
      permissions.has("*")
    ) {
      return true;
    }

    return false;
  };

/*
|--------------------------------------------------------------------------
| Require Permission Middleware
|--------------------------------------------------------------------------
*/

export const requirePermission =
  (requiredPermission) => {
    const required =
      normalizePermission(
        requiredPermission
      );

    return async (
      req,
      res,
      next
    ) => {
      try {
        /*
        |--------------------------------------------------------------------------
        | Configuration protection
        |--------------------------------------------------------------------------
        */

        if (!required) {
          return res.status(500).json({
            success: false,
            message:
              "Permission middleware is incorrectly configured.",
            code:
              "PERMISSION_CONFIG_ERROR",
          });
        }

        /*
        |--------------------------------------------------------------------------
        | Authentication
        |--------------------------------------------------------------------------
        */

        if (!req.user) {
          return res.status(401).json({
            success: false,
            message:
              "Authentication required.",
            code:
              "AUTHENTICATION_REQUIRED",
          });
        }

        /*
        |--------------------------------------------------------------------------
        | Resolve permissions
        |--------------------------------------------------------------------------
        */

        const allowed =
          await hasPermission(
            req.user,
            required
          );

        /*
        |--------------------------------------------------------------------------
        | Denied
        |--------------------------------------------------------------------------
        */

        if (!allowed) {
          return res.status(403).json({
            success: false,
            message:
              "Permission denied.",
            code:
              "PERMISSION_DENIED",
            required,
          });
        }

        /*
        |--------------------------------------------------------------------------
        | Allowed
        |--------------------------------------------------------------------------
        */

        return next();
      } catch (error) {
        return next(error);
      }
    };
  };

export default requirePermission;