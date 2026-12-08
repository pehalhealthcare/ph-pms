import mongoose from "mongoose";

import { User } from "../models/user.model.js";
import { Employee } from "../../employees/models/employee.model.js";
import { Role } from "../../roles/models/role.model.js";
import { Project } from "../../projects/models/project.model.js";

import {
  comparePassword,
} from "../../../utils/password.js";

/*
|--------------------------------------------------------------------------
| ERROR HELPERS
|--------------------------------------------------------------------------
*/

function badRequest(message) {
  const error = new Error(message);

  error.statusCode = 400;
  error.code = "BAD_REQUEST";

  return error;
}

function forbidden(
  message = "Access denied."
) {
  const error = new Error(message);

  error.statusCode = 403;
  error.code = "FORBIDDEN";

  return error;
}

function notFound(
  message = "User not found."
) {
  const error = new Error(message);

  error.statusCode = 404;
  error.code = "USER_NOT_FOUND";

  return error;
}

/*
|--------------------------------------------------------------------------
| CONSTANTS
|--------------------------------------------------------------------------
*/

const MAX_PAGE = 100000;
const MAX_LIMIT = 100;

const USER_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
  "LOCKED",
];

const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "FREELANCE",
  "CONSULTANT",
];

const DATA_SCOPES = [
  "ALL",
  "SELF",
  "TEAM",
  "DEPARTMENT",
  "PROJECT",
  "CLIENT",
  "ORGANIZATION",
];

/*
|--------------------------------------------------------------------------
| OBJECT ID
|--------------------------------------------------------------------------
*/

function ensureObjectId(
  value,
  field = "id"
) {
  if (
    !value ||
    !mongoose.Types.ObjectId.isValid(
      value
    )
  ) {
    throw badRequest(
      `${field} must be a valid ID.`
    );
  }

  return new mongoose.Types.ObjectId(
    value
  );
}

function optionalObjectId(
  value,
  field
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return undefined;
  }

  return ensureObjectId(
    value,
    field
  );
}

/*
|--------------------------------------------------------------------------
| NORMALIZATION
|--------------------------------------------------------------------------
*/

function normalizeString(
  value
) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value).trim();
}

function normalizeEmail(
  value
) {
  return normalizeString(
    value
  ).toLowerCase();
}

function normalizeUsername(
  value
) {
  return normalizeString(
    value
  ).toLowerCase();
}

function normalizePositiveInteger(
  value,
  fallback,
  max
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return fallback;
  }

  const number =
    Number(value);

  if (
    !Number.isInteger(
      number
    ) ||
    number < 1
  ) {
    throw badRequest(
      "Pagination values must be positive integers."
    );
  }

  return Math.min(
    number,
    max
  );
}

/*
|--------------------------------------------------------------------------
| SEARCH
|--------------------------------------------------------------------------
*/

function buildSearchRegex(
  value
) {
  const input =
    normalizeString(value);

  if (!input) {
    return null;
  }

  const escaped =
    input.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

  return new RegExp(
    escaped,
    "i"
  );
}

/*
|--------------------------------------------------------------------------
| LOCK
|--------------------------------------------------------------------------
*/

function isCurrentlyLocked(
  user
) {
  if (
    user?.status ===
    "LOCKED"
  ) {
    return true;
  }

  if (!user?.lockUntil) {
    return false;
  }

  return (
    new Date(
      user.lockUntil
    ).getTime() >
    Date.now()
  );
}

/*
|--------------------------------------------------------------------------
| ROLE SERIALIZATION
|--------------------------------------------------------------------------
*/

function serializePermission(
  permission
) {
  if (!permission) {
    return null;
  }

  return {
    id: permission._id
      ? String(
          permission._id
        )
      : null,

    name:
      permission.name ||
      null,

    code:
      permission.code ||
      null,

    module:
      permission.module ||
      null,

    resource:
      permission.resource ||
      null,

    action:
      permission.action ||
      null,

    scope:
      permission.scope ||
      null,

    description:
      permission.description ||
      null,
  };
}

function serializeRole(
  role,
  includePermissions = true
) {
  if (!role) {
    return null;
  }

  return {
    id: role._id
      ? String(
          role._id
        )
      : null,

    name:
      role.name ||
      null,

    code:
      role.code ||
      null,

    description:
      role.description ||
      null,

    status:
      role.status ||
      null,

    scope:
      role.scope ||
      null,

    organizationId:
      role.organizationId
        ? String(
            role.organizationId
          )
        : null,

    permissions:
      includePermissions &&
      Array.isArray(
        role.permissions
      )
        ? role.permissions
            .map(
              serializePermission
            )
            .filter(Boolean)
        : [],
  };
}

/*
|--------------------------------------------------------------------------
| EFFECTIVE PERMISSIONS
|--------------------------------------------------------------------------
*/

function permissionCode(
  permission
) {
  if (!permission) {
    return null;
  }

  if (
    typeof permission ===
    "string"
  ) {
    return permission
      .trim()
      .toUpperCase();
  }

  if (
    permission.code
  ) {
    return String(
      permission.code
    )
      .trim()
      .toUpperCase();
  }

  if (
    permission.module &&
    permission.resource &&
    permission.action
  ) {
    return `${permission.module}.${permission.resource}.${permission.action}`
      .toUpperCase();
  }

  return null;
}

function getEffectivePermissions(
  user
) {
  const map =
    new Map();

  /*
   * Direct user permissions
   */

  if (
    Array.isArray(
      user?.permissions
    )
  ) {
    for (
      const permission of
        user.permissions
    ) {
      const code =
        permissionCode(
          permission
        );

      if (code) {
        map.set(
          code,
          typeof permission ===
            "object"
            ? permission
            : { code }
        );
      }
    }
  }

  /*
   * Role permissions
   */

  if (
    Array.isArray(
      user?.roles
    )
  ) {
    for (
      const role of
        user.roles
    ) {
      if (
        role?.status &&
        role.status !==
          "ACTIVE"
      ) {
        continue;
      }

      if (
        !Array.isArray(
          role.permissions
        )
      ) {
        continue;
      }

      for (
        const permission of
          role.permissions
      ) {
        const code =
          permissionCode(
            permission
          );

        if (
          code &&
          !map.has(code)
        ) {
          map.set(
            code,
            typeof permission ===
              "object"
              ? permission
              : { code }
          );
        }
      }
    }
  }

  return Array.from(
    map.values()
  );
}

/*
|--------------------------------------------------------------------------
| EMPLOYEE SERIALIZATION
|--------------------------------------------------------------------------
*/

function serializeEmployee(
  employee
) {
  if (!employee) {
    return null;
  }

  return {
    id: employee._id
      ? String(
          employee._id
        )
      : null,

    employeeCode:
      employee.employeeCode ||
      null,

    department:
      employee.departmentId
        ? {
            id: String(
              employee
                .departmentId
                ._id
            ),

            name:
              employee
                .departmentId
                .name,

            code:
              employee
                .departmentId
                .code ||
              null,
          }
        : null,

    designation:
      employee.designationId
        ? {
            id: String(
              employee
                .designationId
                ._id
            ),

            name:
              employee
                .designationId
                .name,

            code:
              employee
                .designationId
                .code ||
              null,
          }
        : null,

    manager:
      employee.managerId
        ? {
            id: String(
              employee
                .managerId
                ._id
            ),

            employeeCode:
              employee
                .managerId
                .employeeCode ||
              null,
          }
        : null,

    joiningDate:
      employee.joiningDate ||
      null,

    employmentType:
      employee.employmentType ||
      null,

    location:
      employee.location ||
      null,

    timeZone:
      employee.timeZone ||
      null,

    workShift:
      employee.workShift ||
      null,

    costCenter:
      employee.costCenter ||
      null,

    primaryProjectId:
      employee.primaryProjectId
        ? String(
            employee.primaryProjectId
          )
        : null,

    bio:
      employee.bio ||
      null,
  };
}

/*
|--------------------------------------------------------------------------
| ACCESS POLICY
|--------------------------------------------------------------------------
*/

function normalizeAccessPolicy(
  policy = {}
) {
  const projectAccess =
    policy.projectAccess ||
    {};

  const mode =
    [
      "ALL",
      "SELECTED",
      "NONE",
    ].includes(
      projectAccess.mode
    )
      ? projectAccess.mode
      : "ALL";

  const projectIds =
    Array.isArray(
      projectAccess.projectIds
    )
      ? projectAccess.projectIds.map(
          (id) =>
            ensureObjectId(
              id,
              "projectId"
            )
        )
      : [];

  if (
    mode === "SELECTED" &&
    projectIds.length === 0
  ) {
    throw badRequest(
      "At least one project is required for selected project access."
    );
  }

  if (
    mode !== "SELECTED" &&
    projectIds.length > 0
  ) {
    throw badRequest(
      "Project IDs are allowed only for SELECTED project access."
    );
  }

  const dataScope =
    DATA_SCOPES.includes(
      policy.dataScope
    )
      ? policy.dataScope
      : "ORGANIZATION";

  const conditions =
    policy.conditions ||
    {};

  const additionalAccess =
    policy.additionalAccess ||
    {};

  return {
    projectAccess: {
      mode,
      projectIds,
    },

    dataScope,

    conditions: {
      allowOwnData:
        conditions.allowOwnData !==
        undefined
          ? Boolean(
              conditions.allowOwnData
            )
          : true,

      allowTeamData:
        Boolean(
          conditions.allowTeamData
        ),

      allowDepartmentData:
        Boolean(
          conditions.allowDepartmentData
        ),

      allowClientData:
        Boolean(
          conditions.allowClientData
        ),

      allowFinancialData:
        Boolean(
          conditions.allowFinancialData
        ),
    },

    additionalAccess: {
      timesheetSubmission:
        Boolean(
          additionalAccess.timesheetSubmission
        ),

      expenseSubmission:
        Boolean(
          additionalAccess.expenseSubmission
        ),

      resourceAllocation:
        Boolean(
          additionalAccess.resourceAllocation
        ),

      budgetView:
        Boolean(
          additionalAccess.budgetView
        ),

      financialApprovals:
        Boolean(
          additionalAccess.financialApprovals
        ),
    },
  };
}

/*
|--------------------------------------------------------------------------
| VALIDATE ROLE OWNERSHIP
|--------------------------------------------------------------------------
*/

async function validateRoles({
  organizationId,
  roleIds,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const ids =
    Array.from(
      new Set(
        (roleIds || []).map(
          (id) =>
            String(id)
        )
      )
    );

  if (!ids.length) {
    return [];
  }

  const objectIds =
    ids.map((id) =>
      ensureObjectId(
        id,
        "roleId"
      )
    );

  const roles =
    await Role.find({
      _id: {
        $in: objectIds,
      },

      status: "ACTIVE",

      $or: [
        {
          organizationId:
            orgId,
        },
        {
          organizationId:
            null,
        },
      ],
    })
      .select(
        "_id name code description status scope organizationId permissions"
      )
      .lean();

  if (
    roles.length !==
    objectIds.length
  ) {
    throw badRequest(
      "One or more selected roles are invalid or unavailable for this organization."
    );
  }

  return roles;
}

/*
|--------------------------------------------------------------------------
| VALIDATE SELECTED PROJECTS
|--------------------------------------------------------------------------
*/

async function validateProjectAccess({
  organizationId,
  accessPolicy,
}) {
  const policy =
    normalizeAccessPolicy(
      accessPolicy
    );

  if (
    policy.projectAccess
      .mode !==
    "SELECTED"
  ) {
    return policy;
  }

  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const projectIds =
    policy.projectAccess
      .projectIds;

  const count =
    await Project.countDocuments({
      organizationId:
        orgId,

      _id: {
        $in: projectIds,
      },
    });

  if (
    count !==
    projectIds.length
  ) {
    throw badRequest(
      "One or more selected projects do not belong to the current organization."
    );
  }

  return policy;
}

/*
|--------------------------------------------------------------------------
| USER REGISTRY
|--------------------------------------------------------------------------
*/

export async function listUsers({
  organizationId,
  query = {},
}) {
  if (!organizationId) {
    throw forbidden(
      "Organization context is required."
    );
  }

  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const page =
    normalizePositiveInteger(
      query.page,
      1,
      MAX_PAGE
    );

  const limit =
    normalizePositiveInteger(
      query.limit,
      10,
      MAX_LIMIT
    );

  const skip =
    (page - 1) *
    limit;

  const search =
    buildSearchRegex(
      query.search
    );

  const status = query.status
    ? String(
        query.status
      )
        .trim()
        .toUpperCase()
    : null;

  if (
    status &&
    !USER_STATUSES.includes(
      status
    )
  ) {
    throw badRequest(
      "Invalid user status."
    );
  }

  const roleId =
    optionalObjectId(
      query.roleId,
      "roleId"
    );

  const departmentId =
    optionalObjectId(
      query.departmentId,
      "departmentId"
    );

  const filter = {
    organizationId:
      orgId,
  };

  if (status) {
    if (
      status === "LOCKED"
    ) {
      filter.$or = [
        {
          status: "LOCKED",
        },
        {
          lockUntil: {
            $gt: new Date(),
          },
        },
      ];
    } else {
      filter.status =
        status;
    }
  }

  if (search) {
    const searchFilter = {
      $or: [
        {
          name: search,
        },
        {
          firstName:
            search,
        },
        {
          lastName:
            search,
        },
        {
          email: search,
        },
        {
          username:
            search,
        },
      ],
    };

    if (filter.$or) {
      filter.$and = [
        {
          $or: filter.$or,
        },
        searchFilter,
      ];

      delete filter.$or;
    } else {
      Object.assign(
        filter,
        searchFilter
      );
    }
  }

  if (roleId) {
    filter.roles =
      roleId;
  }

  let employeeIds;

  if (departmentId) {
    const employees =
      await Employee.find({
        organizationId:
          orgId,

        departmentId,
      })
        .select(
          "_id userId"
        )
        .lean();

    employeeIds =
      employees.map(
        (employee) =>
          employee.userId
      );

    if (
      employeeIds.length ===
      0
    ) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          total: 0,
          pages: 0,
        },
      };
    }

    filter._id = {
      $in: employeeIds,
    };
  }

  const [
    users,
    total,
  ] = await Promise.all([
    User.find(filter)
      .select(
        [
          "_id",
          "name",
          "firstName",
          "lastName",
          "email",
          "username",
          "phone",
          "status",
          "accountType",
          "employeeId",
          "roles",
          "permissions",
          "mfaEnabled",
          "lastLoginAt",
          "createdAt",
        ].join(" ")
      )
      .populate({
        path: "roles",
        select:
          "name code status scope",
      })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    User.countDocuments(
      filter
    ),
  ]);

  const userIds =
    users.map(
      (user) => user._id
    );

  const employees =
    userIds.length
      ? await Employee.find({
          organizationId:
            orgId,

          userId: {
            $in: userIds,
          },
        })
          .select(
            [
              "_id",
              "userId",
              "employeeCode",
              "departmentId",
              "designationId",
              "location",
              "primaryProjectId",
            ].join(" ")
          )
          .populate(
            "departmentId",
            "name code"
          )
          .populate(
            "designationId",
            "name code"
          )
          .lean()
      : [];

  const employeeMap =
    new Map();

  for (
    const employee of
      employees
  ) {
    employeeMap.set(
      String(
        employee.userId
      ),
      employee
    );
  }

  const items =
    users.map((user) => {
      const employee =
        employeeMap.get(
          String(user._id)
        );

      const primaryRole =
        Array.isArray(
          user.roles
        ) &&
        user.roles.length
          ? user.roles[0]
          : null;

      return {
        id: String(
          user._id
        ),

        name:
          user.name ||
          [
            user.firstName,
            user.lastName,
          ]
            .filter(Boolean)
            .join(" "),

        email:
          user.email,

        employeeId:
          employee?.employeeCode ||
          "—",

        department:
          employee?.departmentId
            ?.name ||
          "—",

        location:
          employee?.location ||
          "—",

        primaryRole:
          primaryRole?.name ||
          "No Role",

        primaryRoleId:
          primaryRole?._id
            ? String(
                primaryRole._id
              )
            : null,

        status:
          isCurrentlyLocked(
            user
          )
            ? "LOCKED"
            : user.status,

        lastLoginAt:
          user.lastLoginAt ||
          null,

        mfaEnabled:
          Boolean(
            user.mfaEnabled
          ),

        createdAt:
          user.createdAt,

        accountType:
          user.accountType ||
          "REGULAR",

        roles:
          Array.isArray(
            user.roles
          )
            ? user.roles.map(
                (role) => ({
                  id: String(
                    role._id
                  ),

                  name:
                    role.name,

                  code:
                    role.code,

                  status:
                    role.status,

                  scope:
                    role.scope,
                })
              )
            : [],
      };
    });

  return {
    items,

    pagination: {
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
|--------------------------------------------------------------------------
| USER DETAILS
|--------------------------------------------------------------------------
*/

export async function getUserById({
  organizationId,
  userId,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const id =
    ensureObjectId(
      userId,
      "userId"
    );

  const user =
    await User.findOne({
      _id: id,
      organizationId:
        orgId,
    })
      .select(
        [
          "_id",
          "name",
          "firstName",
          "lastName",
          "email",
          "username",
          "phone",
          "status",
          "accountType",
          "organizationId",
          "employeeId",
          "roles",
          "permissions",
          "accessPolicy",
          "mfaEnabled",
          "mfaMethod",
          "lastLoginAt",
          "passwordChangedAt",
          "failedLoginAttempts",
          "lockUntil",
          "createdAt",
          "updatedAt",
          "createdBy",
          "updatedBy",
        ].join(" ")
      )
      .populate({
        path: "roles",

        select:
          "name code description status scope organizationId permissions",

        populate: {
          path: "permissions",

          select:
            "_id name code module resource action scope description",
        },
      })
      .lean();

  if (!user) {
    throw notFound(
      "User not found."
    );
  }

  const employee =
    await Employee.findOne({
      organizationId:
        orgId,

      userId:
        user._id,
    })
      .populate(
        "departmentId",
        "name code"
      )
      .populate(
        "designationId",
        "name code"
      )
      .populate(
        "managerId",
        "employeeCode"
      )
      .lean();

  const locked =
    isCurrentlyLocked(
      user
    );

  const roles =
    Array.isArray(
      user.roles
    )
      ? user.roles
          .map((role) =>
            serializeRole(
              role,
              true
            )
          )
          .filter(Boolean)
      : [];

  const effectivePermissions =
    getEffectivePermissions(
      user
    );

  const permissionCodes =
    effectivePermissions
      .map(
        permissionCode
      )
      .filter(Boolean);

  return {
    id: String(
      user._id
    ),

    name:
      user.name,

    firstName:
      user.firstName ||
      "",

    lastName:
      user.lastName ||
      "",

    email:
      user.email,

    username:
      user.username ||
      "",

    phone:
      user.phone ||
      "",

    organizationId:
      String(
        user.organizationId
      ),

    employeeId:
      user.employeeId
        ? String(
            user.employeeId
          )
        : null,

    status:
      locked
        ? "LOCKED"
        : user.status,

    accountType:
      user.accountType ||
      "REGULAR",

    mfa: {
      enabled:
        Boolean(
          user.mfaEnabled
        ),

      method:
        user.mfaMethod ||
        "NONE",
    },

    accountInformation: {
      email:
        user.email,

      username:
        user.username ||
        "",

      status:
        locked
          ? "LOCKED"
          : user.status,

      accountType:
        user.accountType ||
        "REGULAR",

      passwordChangedAt:
        user.passwordChangedAt ||
        null,

      lastLoginAt:
        user.lastLoginAt ||
        null,

      failedLoginAttempts:
        user.failedLoginAttempts ||
        0,

      lockUntil:
        user.lockUntil ||
        null,
    },

    workInformation:
      serializeEmployee(
        employee
      ),

    roles,

    permissions:
      permissionCodes,

    permissionDetails:
      effectivePermissions,

    accessPolicy:
      serializeAccessPolicy(
        user.accessPolicy
      ),

    createdAt:
      user.createdAt,

    updatedAt:
      user.updatedAt,

    createdBy:
      user.createdBy
        ? String(
            user.createdBy
          )
        : null,

    updatedBy:
      user.updatedBy
        ? String(
            user.updatedBy
          )
        : null,
  };
}

function serializeAccessPolicy(
  policy
) {
  return {
    projectAccess: {
      mode:
        policy?.projectAccess
          ?.mode ||
        "ALL",

      projectIds:
        Array.isArray(
          policy?.projectAccess
            ?.projectIds
        )
          ? policy.projectAccess.projectIds.map(
              (id) =>
                String(id)
            )
          : [],
    },

    dataScope:
      policy?.dataScope ||
      "ORGANIZATION",

    conditions: {
      allowOwnData:
        policy?.conditions
          ?.allowOwnData ??
        true,

      allowTeamData:
        policy?.conditions
          ?.allowTeamData ??
        false,

      allowDepartmentData:
        policy?.conditions
          ?.allowDepartmentData ??
        false,

      allowClientData:
        policy?.conditions
          ?.allowClientData ??
        false,

      allowFinancialData:
        policy?.conditions
          ?.allowFinancialData ??
        false,
    },

    additionalAccess: {
      timesheetSubmission:
        policy
          ?.additionalAccess
          ?.timesheetSubmission ??
        false,

      expenseSubmission:
        policy
          ?.additionalAccess
          ?.expenseSubmission ??
        false,

      resourceAllocation:
        policy
          ?.additionalAccess
          ?.resourceAllocation ??
        false,

      budgetView:
        policy
          ?.additionalAccess
          ?.budgetView ??
        false,

      financialApprovals:
        policy
          ?.additionalAccess
          ?.financialApprovals ??
        false,
    },
  };
}

/*
|--------------------------------------------------------------------------
| CREATE USER
|--------------------------------------------------------------------------
*/

export async function createUser({
  organizationId,
  actorUserId,
  data,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const actorId =
    ensureObjectId(
      actorUserId,
      "actorUserId"
    );

  const firstName =
    normalizeString(
      data.firstName
    );

  const lastName =
    normalizeString(
      data.lastName
    );

  const email =
    normalizeEmail(
      data.email
    );

  const username =
    normalizeUsername(
      data.username
    );

  const password =
    normalizeString(
      data.password
    );

  if (
    !firstName ||
    !lastName ||
    !email ||
    !username
  ) {
    throw badRequest(
      "First name, last name, email and username are required."
    );
  }

  /*
   * Check global email uniqueness
   */

  const existingEmail =
    await User.findOne({
      email,
    })
      .select(
        "_id email organizationId"
      )
      .lean();

  if (existingEmail) {
    throw new mongoose.Error
      .ValidationError();
  }

  /*
   * Username is organization scoped.
   */

  const existingUsername =
    await User.findOne({
      organizationId:
        orgId,

      username,
    })
      .select(
        "_id username"
      )
      .lean();

  if (
    existingUsername
  ) {
    throw badRequest(
      "Username already exists in this organization."
    );
  }

  /*
   * Validate roles.
   */

  const roles =
    await validateRoles({
      organizationId:
        orgId,

      roleIds:
        data.roleIds || [],
    });

  /*
   * Validate project access.
   */

  const accessPolicy =
    await validateProjectAccess({
      organizationId:
        orgId,

      accessPolicy:
        data.accessPolicy ||
        {},
    });

  /*
   * Password must be hashed.
   *
   * Existing PH-PMS password utility
   * currently exposes comparePassword.
   *
   * Use model-compatible bcrypt hashing
   * through the same package.
   */

  const bcrypt =
    await import(
      "bcryptjs"
    );

  const passwordHash =
    await bcrypt.hash(
      password,
      Number(
        process.env.BCRYPT_ROUNDS ||
          12
      )
    );

  const userPayload = {
    name: [
      firstName,
      lastName,
    ]
      .filter(Boolean)
      .join(" "),

    firstName,
    lastName,

    email,
    username,

    phone:
      normalizeString(
        data.phone
      ) || undefined,

    passwordHash,

    status:
      data.status ||
      "ACTIVE",

    accountType:
      data.accountType ||
      "REGULAR",

    organizationId:
      orgId,

    roles:
      roles.map(
        (role) =>
          role._id
      ),

    permissions:
      Array.isArray(
        data.permissions
      )
        ? data.permissions.map(
            (permission) =>
              String(
                permission
              )
                .trim()
                .toUpperCase()
          )
        : [],

    accessPolicy,

    mfaEnabled:
      Boolean(
        data.mfaEnabled
      ),

    mfaMethod:
      data.mfaEnabled
        ? data.mfaMethod ||
          "AUTHENTICATOR"
        : "NONE",

    passwordChangedAt:
      new Date(),

    createdBy:
      actorId,

    updatedBy:
      actorId,
  };

  let user;

  try {
    user =
      await User.create(
        userPayload
      );
  } catch (error) {
    if (
      error?.code === 11000
    ) {
      throw badRequest(
        "Email or username already exists."
      );
    }

    throw error;
  }

  /*
   * Employee record is created only when
   * work information is supplied.
   *
   * This keeps bootstrap/user accounts valid
   * even if employee setup is done later.
   */

  if (
    data.workInformation
  ) {
    try {
      const employee =
        await createEmployeeForUser({
          organizationId:
            orgId,

          userId:
            user._id,

          actorUserId:
            actorId,

          data:
            data.workInformation,
        });

      user.employeeId =
        employee._id;

      await user.save();
    } catch (error) {
      /*
       * Compensation for standalone MongoDB
       * environments where transactions are
       * unavailable.
       */

      await User.deleteOne({
        _id: user._id,
        organizationId:
          orgId,
      });

      throw error;
    }
  }

  return getUserById({
    organizationId:
      orgId,

    userId:
      user._id,
  });
}

/*
|--------------------------------------------------------------------------
| CREATE EMPLOYEE
|--------------------------------------------------------------------------
*/

async function createEmployeeForUser({
  organizationId,
  userId,
  actorUserId,
  data,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const employeeCode =
    normalizeString(
      data.employeeCode
    );

  if (
    data.employmentType &&
    !EMPLOYMENT_TYPES.includes(
      data.employmentType
    )
  ) {
    throw badRequest(
      "Invalid employment type."
    );
  }

  const employee =
    await Employee.create({
      organizationId:
        orgId,

      userId,

      employeeCode:
        employeeCode ||
        undefined,

      departmentId:
        optionalObjectId(
          data.departmentId,
          "departmentId"
        ),

      designationId:
        optionalObjectId(
          data.designationId,
          "designationId"
        ),

      managerId:
        optionalObjectId(
          data.managerId,
          "managerId"
        ),

      joiningDate:
        data.joiningDate
          ? new Date(
              data.joiningDate
            )
          : undefined,

      employmentType:
        data.employmentType ||
        "FULL_TIME",

      location:
        normalizeString(
          data.location
        ) || undefined,

      timeZone:
        normalizeString(
          data.timeZone
        ) ||
        "Asia/Kolkata",

      workShift:
        normalizeString(
          data.workShift
        ) || undefined,

      costCenter:
        normalizeString(
          data.costCenter
        ) || undefined,

      primaryProjectId:
        optionalObjectId(
          data.primaryProjectId,
          "primaryProjectId"
        ),

      bio:
        normalizeString(
          data.bio
        ) || undefined,

      createdBy:
        actorUserId,

      updatedBy:
        actorUserId,
    });

  return employee;
}

/*
|--------------------------------------------------------------------------
| UPDATE USER
|--------------------------------------------------------------------------
*/

export async function updateUser({
  organizationId,
  actorUserId,
  userId,
  data,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const actorId =
    ensureObjectId(
      actorUserId,
      "actorUserId"
    );

  const id =
    ensureObjectId(
      userId,
      "userId"
    );

  const user =
    await User.findOne({
      _id: id,
      organizationId:
        orgId,
    }).select(
      "+passwordHash"
    );

  if (!user) {
    throw notFound(
      "User not found."
    );
  }

  /*
   * Prevent accidental self-lock.
   */

  if (
    String(actorId) ===
      String(id) &&
    data.status &&
    data.status !==
      "ACTIVE"
  ) {
    throw badRequest(
      "You cannot deactivate or suspend your own account."
    );
  }

  const firstName =
    data.firstName !==
    undefined
      ? normalizeString(
          data.firstName
        )
      : user.firstName;

  const lastName =
    data.lastName !==
    undefined
      ? normalizeString(
          data.lastName
        )
      : user.lastName;

  const email =
    data.email !==
    undefined
      ? normalizeEmail(
          data.email
        )
      : user.email;

  const username =
    data.username !==
    undefined
      ? normalizeUsername(
          data.username
        )
      : user.username;

  /*
   * Email duplicate
   */

  if (
    email !== user.email
  ) {
    const duplicateEmail =
      await User.findOne({
        email,

        _id: {
          $ne: id,
        },
      })
        .select("_id")
        .lean();

    if (
      duplicateEmail
    ) {
      throw badRequest(
        "Email already exists."
      );
    }
  }

  /*
   * Username duplicate inside organization.
   */

  if (
    username !==
    user.username
  ) {
    const duplicateUsername =
      await User.findOne({
        organizationId:
          orgId,

        username,

        _id: {
          $ne: id,
        },
      })
        .select("_id")
        .lean();

    if (
      duplicateUsername
    ) {
      throw badRequest(
        "Username already exists in this organization."
      );
    }
  }

  /*
   * Roles
   */

  const roles =
    data.roleIds !==
    undefined
      ? await validateRoles({
          organizationId:
            orgId,

          roleIds:
            data.roleIds,
        })
      : null;

  /*
   * Access policy
   */

  const accessPolicy =
    data.accessPolicy
      ? await validateProjectAccess({
          organizationId:
            orgId,

          accessPolicy:
            data.accessPolicy,
        })
      : null;

  user.firstName =
    firstName;

  user.lastName =
    lastName;

  user.name = [
    firstName,
    lastName,
  ]
    .filter(Boolean)
    .join(" ");

  user.email =
    email;

  user.username =
    username;

  if (
    data.phone !==
    undefined
  ) {
    user.phone =
      normalizeString(
        data.phone
      );
  }

  if (
    data.status !==
    undefined
  ) {
    if (
      !USER_STATUSES.includes(
        data.status
      )
    ) {
      throw badRequest(
        "Invalid user status."
      );
    }

    user.status =
      data.status;

    if (
      data.status !==
      "LOCKED"
    ) {
      user.lockUntil =
        null;
    }
  }

  if (
    data.accountType !==
    undefined
  ) {
    user.accountType =
      data.accountType;
  }

  if (
    roles !== null
  ) {
    user.roles =
      roles.map(
        (role) =>
          role._id
      );
  }

  if (
    data.permissions !==
    undefined
  ) {
    user.permissions =
      Array.isArray(
        data.permissions
      )
        ? data.permissions.map(
            (permission) =>
              String(
                permission
              )
                .trim()
                .toUpperCase()
          )
        : [];
  }

  if (
    accessPolicy !==
    null
  ) {
    user.accessPolicy =
      accessPolicy;
  }

  if (
    data.mfaEnabled !==
    undefined
  ) {
    user.mfaEnabled =
      Boolean(
        data.mfaEnabled
      );

    user.mfaMethod =
      user.mfaEnabled
        ? data.mfaMethod ||
          "AUTHENTICATOR"
        : "NONE";
  }

  /*
   * Password change
   */

  if (
    data.password
  ) {
    const bcrypt =
      await import(
        "bcryptjs"
      );

    user.passwordHash =
      await bcrypt.hash(
        String(
          data.password
        ),
        Number(
          process.env.BCRYPT_ROUNDS ||
            12
        )
      );

    user.passwordChangedAt =
      new Date();

    /*
     * Revoke existing refresh sessions.
     */

    user.refreshTokenVersion +=
      1;
  }

  user.updatedBy =
    actorId;

  await user.save();

  /*
   * Employee/work information.
   */

  if (
    data.workInformation
  ) {
    await upsertEmployeeForUser({
      organizationId:
        orgId,

      userId:
        user._id,

      actorUserId:
        actorId,

      data:
        data.workInformation,
    });
  }

  return getUserById({
    organizationId:
      orgId,

    userId:
      user._id,
  });
}

/*
|--------------------------------------------------------------------------
| EMPLOYEE UPSERT
|--------------------------------------------------------------------------
*/

async function upsertEmployeeForUser({
  organizationId,
  userId,
  actorUserId,
  data,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  if (
    data.employmentType &&
    !EMPLOYMENT_TYPES.includes(
      data.employmentType
    )
  ) {
    throw badRequest(
      "Invalid employment type."
    );
  }

  let employee =
    await Employee.findOne({
      organizationId:
        orgId,

      userId,
    });

  if (!employee) {
    employee =
      new Employee({
        organizationId:
          orgId,

        userId,

        createdBy:
          actorUserId,
      });
  }

  if (
    data.employeeCode !==
    undefined
  ) {
    employee.employeeCode =
      normalizeString(
        data.employeeCode
      ) || undefined;
  }

  if (
    data.departmentId !==
    undefined
  ) {
    employee.departmentId =
      optionalObjectId(
        data.departmentId,
        "departmentId"
      );
  }

  if (
    data.designationId !==
    undefined
  ) {
    employee.designationId =
      optionalObjectId(
        data.designationId,
        "designationId"
      );
  }

  if (
    data.managerId !==
    undefined
  ) {
    employee.managerId =
      optionalObjectId(
        data.managerId,
        "managerId"
      );
  }

  if (
    data.joiningDate !==
    undefined
  ) {
    employee.joiningDate =
      data.joiningDate
        ? new Date(
            data.joiningDate
          )
        : null;
  }

  if (
    data.employmentType !==
    undefined
  ) {
    employee.employmentType =
      data.employmentType;
  }

  if (
    data.location !==
    undefined
  ) {
    employee.location =
      normalizeString(
        data.location
      );
  }

  if (
    data.timeZone !==
    undefined
  ) {
    employee.timeZone =
      normalizeString(
        data.timeZone
      );
  }

  if (
    data.workShift !==
    undefined
  ) {
    employee.workShift =
      normalizeString(
        data.workShift
      );
  }

  if (
    data.costCenter !==
    undefined
  ) {
    employee.costCenter =
      normalizeString(
        data.costCenter
      );
  }

  if (
    data.primaryProjectId !==
    undefined
  ) {
    employee.primaryProjectId =
      optionalObjectId(
        data.primaryProjectId,
        "primaryProjectId"
      );
  }

  if (
    data.bio !==
    undefined
  ) {
    employee.bio =
      normalizeString(
        data.bio
      );
  }

  employee.updatedBy =
    actorUserId;

  await employee.save();

  await User.updateOne(
    {
      _id: userId,

      organizationId:
        orgId,
    },
    {
      $set: {
        employeeId:
          employee._id,

        updatedBy:
          actorUserId,
      },
    }
  );

  return employee;
}

/*
|--------------------------------------------------------------------------
| STATS
|--------------------------------------------------------------------------
*/

export async function getUserStats({
  organizationId,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const now =
    new Date();

  const startOfMonth =
    new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0
    );

  const [
    totalUsers,
    activeUsers,
    inactiveUsers,
    lockedUsers,
    newThisMonth,
  ] = await Promise.all([
    User.countDocuments({
      organizationId:
        orgId,
    }),

    User.countDocuments({
      organizationId:
        orgId,

      status:
        "ACTIVE",
    }),

    User.countDocuments({
      organizationId:
        orgId,

      status: {
        $in: [
          "INACTIVE",
          "SUSPENDED",
        ],
      },
    }),

    User.countDocuments({
      organizationId:
        orgId,

      $or: [
        {
          status:
            "LOCKED",
        },
        {
          lockUntil: {
            $gt: now,
          },
        },
      ],
    }),

    User.countDocuments({
      organizationId:
        orgId,

      createdAt: {
        $gte:
          startOfMonth,
      },
    }),
  ]);

  const percentage =
    (value) =>
      totalUsers
        ? Number(
            (
              (value /
                totalUsers) *
              100
            ).toFixed(2)
          )
        : 0;

  return {
    totalUsers,

    activeUsers,

    inactiveUsers,

    lockedUsers,

    newThisMonth,

    activePercentage:
      percentage(
        activeUsers
      ),

    inactivePercentage:
      percentage(
        inactiveUsers
      ),

    lockedPercentage:
      percentage(
        lockedUsers
      ),
  };
}

/*
|--------------------------------------------------------------------------
| ORGANIZATION OWNERSHIP
|--------------------------------------------------------------------------
*/

export async function ensureUserBelongsToOrganization({
  organizationId,
  userId,
}) {
  const orgId =
    ensureObjectId(
      organizationId,
      "organizationId"
    );

  const id =
    ensureObjectId(
      userId,
      "userId"
    );

  const user =
    await User.findOne({
      _id: id,

      organizationId:
        orgId,
    }).select(
      "_id organizationId status roles"
    );

  if (!user) {
    throw notFound(
      "User not found."
    );
  }

  return user;
}