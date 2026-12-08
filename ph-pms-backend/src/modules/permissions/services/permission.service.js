import mongoose from "mongoose";

import { Permission } from "../models/permission.model.js";

import { pagination } from "../../../utils/pagination.js";

/*
 * ============================================================
 * CONSTANTS
 * ============================================================
 */

const ALLOWED_ACTIONS = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "APPROVE",
  "ASSIGN",
  "EXPORT",
  "ADMINISTER",
];

const ALLOWED_SCOPES = [
  "SELF",
  "TEAM",
  "DEPARTMENT",
  "PROJECT",
  "CLIENT",
  "ORGANIZATION",
  "ALL",
];

/*
 * ============================================================
 * ERROR HELPERS
 * ============================================================
 */

function createError(
  message,
  statusCode,
  code
) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

/*
 * ============================================================
 * VALIDATION HELPERS
 * ============================================================
 */

function normalizeString(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function normalizeCode(value) {
  return normalizeString(value)
    .toUpperCase();
}

function normalizeEnum(
  value,
  allowed,
  field,
  defaultValue = null
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return defaultValue;
  }

  const normalized =
    normalizeString(value)
      .toUpperCase();

  if (!allowed.includes(normalized)) {
    throw createError(
      `Invalid ${field}.`,
      400,
      `INVALID_${field
        .toUpperCase()
        .replace(/\s+/g, "_")}`
    );
  }

  return normalized;
}

function requireOrganizationId(
  organizationId
) {
  if (!organizationId) {
    throw createError(
      "Organization context is required.",
      403,
      "ORGANIZATION_REQUIRED"
    );
  }

  if (
    !mongoose.isValidObjectId(
      organizationId
    )
  ) {
    throw createError(
      "Invalid organization.",
      400,
      "INVALID_ORGANIZATION_ID"
    );
  }

  return new mongoose.Types.ObjectId(
    organizationId
  );
}

function requireObjectId(
  value,
  field = "id"
) {
  if (
    !mongoose.isValidObjectId(value)
  ) {
    throw createError(
      `Invalid ${field}.`,
      400,
      `INVALID_${field.toUpperCase()}`
    );
  }

  return new mongoose.Types.ObjectId(
    value
  );
}

/*
 * ============================================================
 * PERMISSION CODE
 * ============================================================
 *
 * Recommended format:
 *
 * MODULE.RESOURCE.ACTION
 *
 * Examples:
 *
 * USERS.USER.VIEW
 * USERS.USER.CREATE
 * PROJECTS.PROJECT.VIEW
 * PROJECTS.TASK.UPDATE
 *
 * Scope remains a separate field.
 *
 * ============================================================
 */

function buildPermissionCode({
  module,
  resource,
  action,
}) {
  return [
    module,
    resource,
    action,
  ]
    .map((value) =>
      normalizeCode(value)
    )
    .filter(Boolean)
    .join(".");
}

function validateRequiredPermissionParts(
  {
    module,
    resource,
    action,
  }
) {
  if (!module) {
    throw createError(
      "Permission module is required.",
      400,
      "PERMISSION_MODULE_REQUIRED"
    );
  }

  if (!resource) {
    throw createError(
      "Permission resource is required.",
      400,
      "PERMISSION_RESOURCE_REQUIRED"
    );
  }

  if (!action) {
    throw createError(
      "Permission action is required.",
      400,
      "PERMISSION_ACTION_REQUIRED"
    );
  }

  if (
    !ALLOWED_ACTIONS.includes(
      action
    )
  ) {
    throw createError(
      "Invalid permission action.",
      400,
      "INVALID_PERMISSION_ACTION"
    );
  }
}

/*
 * ============================================================
 * LIST PERMISSIONS
 * ============================================================
 */

export async function list(
  {
    search,
    module,
    resource,
    action,
    scope,
  } = {},
  query = {}
) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 100));
  const skip = (page - 1) * limit;

  const filters = {};

  /*
   * MODULE
   */

  if (module) {
    filters.module =
      normalizeCode(module);
  }

  /*
   * RESOURCE
   */

  if (resource) {
    filters.resource =
      normalizeCode(resource);
  }

  /*
   * ACTION
   */

  if (action) {
    filters.action =
      normalizeEnum(
        action,
        ALLOWED_ACTIONS,
        "permission action"
      );
  }

  /*
   * SCOPE
   */

  if (scope) {
    filters.scope =
      normalizeEnum(
        scope,
        ALLOWED_SCOPES,
        "permission scope"
      );
  }

  /*
   * SEARCH
   */

  const normalizedSearch =
    normalizeString(search);

  if (normalizedSearch) {
    const escaped =
      normalizedSearch.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

    const regex =
      new RegExp(
        escaped,
        "i"
      );

    filters.$or = [
      {
        name: regex,
      },
      {
        code: regex,
      },
      {
        module: regex,
      },
      {
        resource: regex,
      },
      {
        description: regex,
      },
    ];
  }

  const [
    data,
    total,
  ] = await Promise.all([
    Permission.find(filters)
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    Permission.countDocuments(
      filters
    ),
  ]);

  return {
    data,

    meta: {
      page,
      limit,
      total,
      pages:
        Math.ceil(
          total / limit
        ),
    },
  };
}

/*
 * ============================================================
 * GET PERMISSION
 * ============================================================
 */

export async function get(
  permissionId
) {
  const id =
    requireObjectId(
      permissionId,
      "permissionId"
    );

  const item =
    await Permission.findById(
      id
    ).lean();

  if (!item) {
    throw createError(
      "Permission not found.",
      404,
      "PERMISSION_NOT_FOUND"
    );
  }

  return item;
}

/*
 * ============================================================
 * CREATE PERMISSION
 * ============================================================
 */

export async function create(
  data,
  user
) {
  const payload =
    data || {};

  const module =
    normalizeCode(
      payload.module
    );

  const resource =
    normalizeCode(
      payload.resource
    );

  const action =
    normalizeCode(
      payload.action
    );

  const name =
    normalizeString(
      payload.name
    );

  const description =
    normalizeString(
      payload.description
    );

  validateRequiredPermissionParts({
    module,
    resource,
    action,
  });

  if (!name) {
    throw createError(
      "Permission name is required.",
      400,
      "PERMISSION_NAME_REQUIRED"
    );
  }

  const scope =
    normalizeEnum(
      payload.scope,
      ALLOWED_SCOPES,
      "permission scope",
      "ORGANIZATION"
    );

  /*
   * If code is provided, validate it.
   *
   * Otherwise generate it automatically.
   */

  const generatedCode =
    buildPermissionCode({
      module,
      resource,
      action,
    });

  const code =
    payload.code
      ? normalizeCode(
          payload.code
        )
      : generatedCode;

  if (!code) {
    throw createError(
      "Permission code is required.",
      400,
      "PERMISSION_CODE_REQUIRED"
    );
  }

  /*
   * Ensure supplied code matches
   * the permission structure.
   */

  if (
    payload.code &&
    code !== generatedCode
  ) {
    throw createError(
      `Permission code must be ${generatedCode}.`,
      400,
      "INVALID_PERMISSION_CODE"
    );
  }

  /*
   * Duplicate protection.
   */

  const existing =
    await Permission.findOne({
      code,
    })
      .select("_id")
      .lean();

  if (existing) {
    throw createError(
      "A permission with this code already exists.",
      409,
      "PERMISSION_CODE_ALREADY_EXISTS"
    );
  }

  const permission =
    await Permission.create({
      name,

      code,

      module,

      resource,

      action,

      scope,

      description:
        description || null,

      createdBy:
        user?._id ||
        user?.id ||
        null,

      updatedBy:
        user?._id ||
        user?.id ||
        null,
    });

  return permission;
}

/*
 * ============================================================
 * UPDATE PERMISSION
 * ============================================================
 */

export async function update(
  permissionId,
  data,
  user
) {
  const id =
    requireObjectId(
      permissionId,
      "permissionId"
    );

  const existing =
    await Permission.findById(
      id
    );

  if (!existing) {
    throw createError(
      "Permission not found.",
      404,
      "PERMISSION_NOT_FOUND"
    );
  }

  const payload =
    data || {};

  const updateData = {};

  /*
   * NAME
   */

  if (
    payload.name !==
    undefined
  ) {
    const name =
      normalizeString(
        payload.name
      );

    if (!name) {
      throw createError(
        "Permission name cannot be empty.",
        400,
        "PERMISSION_NAME_REQUIRED"
      );
    }

    updateData.name = name;
  }

  /*
   * MODULE
   */

  if (
    payload.module !==
    undefined
  ) {
    updateData.module =
      normalizeCode(
        payload.module
      );

    if (!updateData.module) {
      throw createError(
        "Permission module cannot be empty.",
        400,
        "PERMISSION_MODULE_REQUIRED"
      );
    }
  }

  /*
   * RESOURCE
   */

  if (
    payload.resource !==
    undefined
  ) {
    updateData.resource =
      normalizeCode(
        payload.resource
      );

    if (!updateData.resource) {
      throw createError(
        "Permission resource cannot be empty.",
        400,
        "PERMISSION_RESOURCE_REQUIRED"
      );
    }
  }

  /*
   * ACTION
   */

  if (
    payload.action !==
    undefined
  ) {
    updateData.action =
      normalizeEnum(
        payload.action,
        ALLOWED_ACTIONS,
        "permission action"
      );
  }

  /*
   * SCOPE
   */

  if (
    payload.scope !==
    undefined
  ) {
    updateData.scope =
      normalizeEnum(
        payload.scope,
        ALLOWED_SCOPES,
        "permission scope"
      );
  }

  /*
   * DESCRIPTION
   */

  if (
    payload.description !==
    undefined
  ) {
    updateData.description =
      normalizeString(
        payload.description
      ) || null;
  }

  /*
   * Rebuild permission code
   * from canonical parts.
   */

  const finalModule =
    updateData.module ??
    existing.module;

  const finalResource =
    updateData.resource ??
    existing.resource;

  const finalAction =
    updateData.action ??
    existing.action;

  const generatedCode =
    buildPermissionCode({
      module:
        finalModule,

      resource:
        finalResource,

      action:
        finalAction,
    });

  updateData.code =
    generatedCode;

  /*
   * Duplicate protection.
   */

  const duplicate =
    await Permission.findOne({
      code: generatedCode,
      _id: {
        $ne: id,
      },
    })
      .select("_id")
      .lean();

  if (duplicate) {
    throw createError(
      "A permission with this code already exists.",
      409,
      "PERMISSION_CODE_ALREADY_EXISTS"
    );
  }

  /*
   * Audit information.
   */

  updateData.updatedBy =
    user?._id ||
    user?.id ||
    null;

  const updated =
    await Permission.findByIdAndUpdate(
      id,
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

  if (!updated) {
    throw createError(
      "Permission not found.",
      404,
      "PERMISSION_NOT_FOUND"
    );
  }

  return updated;
}

/*
 * ============================================================
 * DELETE PERMISSION
 * ============================================================
 */

export async function remove(
  permissionId
) {
  const id =
    requireObjectId(
      permissionId,
      "permissionId"
    );

  const item =
    await Permission.findByIdAndDelete(
      id
    );

  if (!item) {
    throw createError(
      "Permission not found.",
      404,
      "PERMISSION_NOT_FOUND"
    );
  }

  return item;
}