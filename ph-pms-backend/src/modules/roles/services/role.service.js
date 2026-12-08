import mongoose from "mongoose";
import { Role } from "../models/role.model.js";
import { Permission } from "../../permissions/models/permission.model.js";
import { User } from "../../users/models/user.model.js";
import { pagination } from "../../../utils/pagination.js";

/*
 * ============================================================
 * CONSTANTS & HELPERS
 * ============================================================
 */

const SYSTEM_ROLE_CODES = new Set([
  "SUPER_ADMIN",
  "MD",
  "CXO",
  "PM",
  "TL",
  "DEV",
  "QA",
  "DEVOPS",
  "FINANCE",
  "HR",
  "SALES",
  "CLIENT",
  "AUDITOR",
]);

const DEFAULT_HIERARCHY_BY_CODE = {
  SUPER_ADMIN: 15,
  MD: 14,
  CXO: 13,
  FINANCE: 11,
  HR: 11,
  PM: 9,
  SITE_ENGINEER: 8,
  ARCHITECT: 8,
  TL: 8,
  DEVOPS: 7,
  QUANTITY_SURVEYOR: 7,
  QA: 6,
  DEV: 6,
  SALES: 6,
  AUDITOR: 5,
  CONTRACTOR: 4,
  CLIENT: 3,
};

function createError(message, statusCode, code) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

function requireOrganizationId(organizationId) {
  if (!organizationId) {
    throw createError(
      "Organization context is required.",
      403,
      "ORGANIZATION_REQUIRED"
    );
  }

  if (!mongoose.isValidObjectId(organizationId)) {
    throw createError(
      "Invalid organization.",
      400,
      "INVALID_ORGANIZATION_ID"
    );
  }

  return new mongoose.Types.ObjectId(organizationId);
}

function requireObjectId(value, field = "id") {
  if (!mongoose.isValidObjectId(value)) {
    throw createError(
      `Invalid ${field}.`,
      400,
      `INVALID_${field.toUpperCase()}`
    );
  }

  return new mongoose.Types.ObjectId(value);
}

function normalizeString(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function normalizeCode(value) {
  return normalizeString(value)
    .toUpperCase()
    .replace(/\s+/g, "_");
}

function normalizeScope(scope) {
  const allowed = [
    "SELF",
    "TEAM",
    "DEPARTMENT",
    "PROJECT",
    "CLIENT",
    "ORGANIZATION",
    "ALL",
  ];

  if (!scope) {
    return "ORGANIZATION";
  }

  const normalized = normalizeString(scope).toUpperCase();

  if (!allowed.includes(normalized)) {
    throw createError(
      "Invalid role scope.",
      400,
      "INVALID_ROLE_SCOPE"
    );
  }

  return normalized;
}

function normalizeStatus(status) {
  const allowed = ["ACTIVE", "INACTIVE"];

  if (!status) {
    return "ACTIVE";
  }

  const normalized = normalizeString(status).toUpperCase();

  if (!allowed.includes(normalized)) {
    throw createError(
      "Invalid role status.",
      400,
      "INVALID_ROLE_STATUS"
    );
  }

  return normalized;
}

function normalizeHierarchyLevel(value, code = "") {
  if (value !== undefined && value !== null && value !== "") {
    const num = Number(value);
    if (Number.isFinite(num) && num >= 1 && num <= 20) {
      return Math.round(num);
    }
  }
  return DEFAULT_HIERARCHY_BY_CODE[code] || 6;
}

/**
 * Resolves a mixed list of Permission ObjectIds, populated objects, or permission
 * code strings (e.g. "RBAC.ROLES.VIEW") into deduplicated valid Permission ObjectIds.
 */
async function resolvePermissionIds(rawPermissions) {
  if (!Array.isArray(rawPermissions) || rawPermissions.length === 0) {
    return [];
  }

  const objectIds = new Set();
  const codeLookups = new Set();

  for (const entry of rawPermissions) {
    if (!entry) continue;

    if (typeof entry === "object") {
      const id = entry._id || entry.id;
      if (id && mongoose.isValidObjectId(id)) {
        objectIds.add(String(id));
      } else if (typeof entry.code === "string" && entry.code.trim()) {
        codeLookups.add(entry.code.trim().toUpperCase());
      }
      continue;
    }

    const str = String(entry).trim();
    if (!str) continue;

    if (mongoose.isValidObjectId(str)) {
      objectIds.add(str);
    } else {
      codeLookups.add(str.toUpperCase());
    }
  }

  if (codeLookups.size > 0) {
    const matched = await Permission.find({
      code: { $in: Array.from(codeLookups) },
    })
      .select("_id")
      .lean();

    for (const perm of matched) {
      objectIds.add(String(perm._id));
    }
  }

  if (objectIds.size === 0) {
    return [];
  }

  // Verify every ID actually exists in the Permission catalog
  const validDocs = await Permission.find({
    _id: {
      $in: Array.from(objectIds).map((id) => new mongoose.Types.ObjectId(id)),
    },
  })
    .select("_id")
    .lean();

  return validDocs.map((doc) => doc._id);
}

function enrichRole(role, userCountMap = new Map()) {
  const id = String(role._id);
  const perms = Array.isArray(role.permissions) ? role.permissions : [];
  const isSystem =
    role.isSystem === true ||
    role.organizationId === null ||
    SYSTEM_ROLE_CODES.has(role.code);

  return {
    ...role,
    id,
    isSystem,
    hierarchyLevel:
      role.hierarchyLevel || DEFAULT_HIERARCHY_BY_CODE[role.code] || 6,
    permissions: perms,
    permissionsCount: perms.length,
    userCount: userCountMap.get(id) || 0,
  };
}

async function getUserCountMap(organizationId, roleIds) {
  const map = new Map();
  if (!roleIds.length) return map;

  const counts = await User.aggregate([
    {
      $match: {
        organizationId,
        deletedAt: null,
        roles: { $in: roleIds },
      },
    },
    { $unwind: "$roles" },
    { $match: { roles: { $in: roleIds } } },
    { $group: { _id: "$roles", count: { $sum: 1 } } },
  ]);

  for (const row of counts) {
    map.set(String(row._id), row.count);
  }

  return map;
}

/*
 * ============================================================
 * LIST ROLES
 * ============================================================
 */

export async function list(
  {
    organizationId,
    search,
    status,
    scope,
  } = {},
  query = {}
) {
  const organization = requireOrganizationId(organizationId);

  const { page, limit, skip } = pagination(query);

  const andConditions = [
    {
      $or: [{ organizationId: organization }, { organizationId: null }],
    },
  ];

  if (status) {
    andConditions.push({ status: normalizeStatus(status) });
  }

  if (scope) {
    andConditions.push({ scope: normalizeScope(scope) });
  }

  const normalizedSearch = normalizeString(search);

  if (normalizedSearch) {
    const escaped = normalizedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    andConditions.push({
      $or: [{ name: regex }, { code: regex }, { description: regex }],
    });
  }

  const filters =
    andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

  const [rawRoles, total] = await Promise.all([
    Role.find(filters)
      .populate({
        path: "permissions",
        select: "_id name code module resource action scope description",
      })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    Role.countDocuments(filters),
  ]);

  const roleIds = rawRoles.map((r) => r._id);
  const userCountMap = await getUserCountMap(organization, roleIds);
  const data = rawRoles.map((role) => enrichRole(role, userCountMap));

  return {
    data,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/*
 * ============================================================
 * GET ROLE
 * ============================================================
 */

export async function get({ organizationId, roleId }) {
  const organization = requireOrganizationId(organizationId);
  const id = requireObjectId(roleId, "roleId");

  const item = await Role.findOne({
    _id: id,
    $or: [{ organizationId: organization }, { organizationId: null }],
  })
    .populate({
      path: "permissions",
      select: "_id name code module resource action scope description",
    })
    .lean();

  if (!item) {
    throw createError("Role not found.", 404, "ROLE_NOT_FOUND");
  }

  const userCountMap = await getUserCountMap(organization, [item._id]);
  return enrichRole(item, userCountMap);
}

/*
 * ============================================================
 * CREATE ROLE
 * ============================================================
 */

export async function create({ organizationId, data, userId }) {
  const organization = requireOrganizationId(organizationId);
  const payload = data || {};

  const name = normalizeString(payload.name);
  const code = normalizeCode(payload.code);

  if (!name) {
    throw createError("Role name is required.", 400, "ROLE_NAME_REQUIRED");
  }

  if (!code) {
    throw createError("Role code is required.", 400, "ROLE_CODE_REQUIRED");
  }

  const existing = await Role.findOne({
    $or: [{ organizationId: organization }, { organizationId: null }],
    code,
  })
    .select("_id")
    .lean();

  if (existing) {
    throw createError(
      "A role with this code already exists.",
      409,
      "ROLE_CODE_ALREADY_EXISTS"
    );
  }

  const permissionIds = await resolvePermissionIds(payload.permissions);

  const createdRole = await Role.create({
    name,
    code,
    description: normalizeString(payload.description) || null,
    permissions: permissionIds,
    scope: normalizeScope(payload.scope),
    status: normalizeStatus(payload.status),
    isSystem: false,
    hierarchyLevel: normalizeHierarchyLevel(payload.hierarchyLevel, code),
    organizationId: organization,
    createdBy: userId || null,
    updatedBy: userId || null,
  });

  const populated = await Role.findById(createdRole._id)
    .populate({
      path: "permissions",
      select: "_id name code module resource action scope description",
    })
    .lean();

  return enrichRole(populated);
}

/*
 * ============================================================
 * UPDATE ROLE
 * ============================================================
 */

export async function update({ organizationId, roleId, data, userId }) {
  const organization = requireOrganizationId(organizationId);
  const id = requireObjectId(roleId, "roleId");

  const existing = await Role.findOne({
    _id: id,
    $or: [{ organizationId: organization }, { organizationId: null }],
  });

  if (!existing) {
    throw createError("Role not found.", 404, "ROLE_NOT_FOUND");
  }

  const payload = data || {};
  const updateData = {};

  if (payload.name !== undefined) {
    const name = normalizeString(payload.name);
    if (!name) {
      throw createError("Role name cannot be empty.", 400, "ROLE_NAME_REQUIRED");
    }
    updateData.name = name;
  }

  if (payload.code !== undefined) {
    const code = normalizeCode(payload.code);
    if (!code) {
      throw createError("Role code cannot be empty.", 400, "ROLE_CODE_REQUIRED");
    }

    if (existing.code === "SUPER_ADMIN" && code !== "SUPER_ADMIN") {
      throw createError(
        "The SUPER_ADMIN role code cannot be changed.",
        400,
        "SUPER_ADMIN_IMMUTABLE"
      );
    }

    if (code !== existing.code) {
      const duplicate = await Role.findOne({
        $or: [{ organizationId: organization }, { organizationId: null }],
        code,
        _id: { $ne: id },
      })
        .select("_id")
        .lean();

      if (duplicate) {
        throw createError(
          "A role with this code already exists.",
          409,
          "ROLE_CODE_ALREADY_EXISTS"
        );
      }
    }

    updateData.code = code;
  }

  if (payload.description !== undefined) {
    updateData.description = normalizeString(payload.description) || null;
  }

  if (payload.permissions !== undefined) {
    if (!Array.isArray(payload.permissions)) {
      throw createError(
        "Permissions must be an array.",
        400,
        "INVALID_ROLE_PERMISSIONS"
      );
    }
    updateData.permissions = await resolvePermissionIds(payload.permissions);
  }

  if (payload.scope !== undefined) {
    updateData.scope = normalizeScope(payload.scope);
  }

  if (payload.status !== undefined) {
    const nextStatus = normalizeStatus(payload.status);
    if (existing.code === "SUPER_ADMIN" && nextStatus !== "ACTIVE") {
      throw createError(
        "Super Administrator role cannot be deactivated.",
        400,
        "SUPER_ADMIN_IMMUTABLE"
      );
    }
    updateData.status = nextStatus;
  }

  if (payload.hierarchyLevel !== undefined) {
    updateData.hierarchyLevel = normalizeHierarchyLevel(
      payload.hierarchyLevel,
      updateData.code || existing.code
    );
  }

  updateData.updatedBy = userId || null;

  const updated = await Role.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true, runValidators: true }
  )
    .populate({
      path: "permissions",
      select: "_id name code module resource action scope description",
    })
    .lean();

  if (!updated) {
    throw createError("Role not found.", 404, "ROLE_NOT_FOUND");
  }

  const userCountMap = await getUserCountMap(organization, [updated._id]);
  return enrichRole(updated, userCountMap);
}

/*
 * ============================================================
 * DELETE ROLE
 * ============================================================
 */

export async function remove({ organizationId, roleId }) {
  const organization = requireOrganizationId(organizationId);
  const id = requireObjectId(roleId, "roleId");

  const existing = await Role.findOne({
    _id: id,
    $or: [{ organizationId: organization }, { organizationId: null }],
  }).lean();

  if (!existing) {
    throw createError("Role not found.", 404, "ROLE_NOT_FOUND");
  }

  const isSystem =
    existing.isSystem === true ||
    existing.organizationId === null ||
    SYSTEM_ROLE_CODES.has(existing.code);

  if (isSystem) {
    throw createError(
      "System built-in roles cannot be deleted. You can deactivate or customize permissions instead.",
      403,
      "SYSTEM_ROLE_PROTECTED"
    );
  }

  const assignedUsers = await User.countDocuments({
    organizationId: organization,
    deletedAt: null,
    roles: id,
  });

  if (assignedUsers > 0) {
    throw createError(
      `Cannot delete role "${existing.name}" because ${assignedUsers} active user(s) are assigned to it. Reassign those users first.`,
      409,
      "ROLE_IN_USE"
    );
  }

  const item = await Role.findOneAndDelete({
    _id: id,
    organizationId: organization,
  });

  if (!item) {
    throw createError("Role not found.", 404, "ROLE_NOT_FOUND");
  }

  return item;
}
