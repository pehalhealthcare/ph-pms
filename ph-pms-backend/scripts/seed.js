import "dotenv/config";

import mongoose from "mongoose";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  User,
} from "../src/modules/users/models/user.model.js";

import {
  Role,
} from "../src/modules/roles/models/role.model.js";

import {
  Permission,
} from "../src/modules/permissions/models/permission.model.js";

import {
  hashPassword,
} from "../src/utils/password.js";

const ADMIN_EMAIL =
  "admin@pehalhealthcare.com";

const ADMIN_PASSWORD =
  "ChangeMe@12345";

const SUPER_ADMIN_ROLE_CODE =
  "SUPER_ADMIN";

const ADMIN_ACCESS_POLICY = {
  projectAccess: {
    mode: "ALL",
    projectIds: [],
  },

  dataScope: "ALL",

  conditions: {
    allowOwnData: true,
    allowTeamData: true,
    allowDepartmentData: true,
    allowClientData: true,
    allowFinancialData: true,
  },

  additionalAccess: {
    timesheetSubmission: true,
    expenseSubmission: true,
    resourceAllocation: true,
    budgetView: true,
    financialApprovals: true,
  },
};

try {
  await connectDatabase();

  console.log("Database connected.");

  // --------------------------------------------------
  // 1. Load permission catalog
  // --------------------------------------------------

  const permissions =
    await Permission.find({
      code: {
        $exists: true,
      },
    }).select("_id code");

  if (!permissions.length) {
    throw new Error(
      "Permission catalog is empty. Run: npm run seed:permissions"
    );
  }

  console.log(
    `Permissions found: ${permissions.length}`
  );

  // --------------------------------------------------
  // 2. Create / update SUPER_ADMIN role
  // --------------------------------------------------

  let superAdminRole =
    await Role.findOne({
      code: SUPER_ADMIN_ROLE_CODE,
      organizationId: null,
    });

  if (!superAdminRole) {
    superAdminRole =
      await Role.create({
        name: "Super Administrator",

        code: SUPER_ADMIN_ROLE_CODE,

        description:
          "System-level administrator with full access to the PH-PMS platform.",

        permissions:
          permissions.map(
            (permission) =>
              permission._id
          ),

        scope: "ALL",

        status: "ACTIVE",

        organizationId: null,

        createdBy: null,

        updatedBy: null,
      });

    console.log(
      "SUPER_ADMIN role created successfully."
    );
  } else {
    superAdminRole.permissions =
      permissions.map(
        (permission) =>
          permission._id
      );

    superAdminRole.name =
      "Super Administrator";

    superAdminRole.description =
      "System-level administrator with full access to the PH-PMS platform.";

    superAdminRole.scope =
      "ALL";

    superAdminRole.status =
      "ACTIVE";

    superAdminRole.updatedBy =
      null;

    await superAdminRole.save();

    console.log(
      "SUPER_ADMIN role updated successfully."
    );
  }

  // --------------------------------------------------
  // 3. Create / update admin user
  // --------------------------------------------------

  let user =
    await User.findOne({
      email: ADMIN_EMAIL,
    }).select(
      "+passwordHash"
    );

  const passwordHash =
    await hashPassword(
      ADMIN_PASSWORD
    );

  // --------------------------------------------------
  // 3A. Create admin
  // --------------------------------------------------

  if (!user) {
    user =
      await User.create({
        name: "PH PMS Admin",

        email: ADMIN_EMAIL,

        passwordHash,

        status: "ACTIVE",

        accountType: "SYSTEM",

        organizationId: null,

        employeeId: null,

        roles: [
          superAdminRole._id,
        ],

        permissions: [],

        // IMPORTANT:
        // Explicitly set access policy
        // so no invalid legacy/default
        // value such as ALL_DATA remains.
        accessPolicy:
          ADMIN_ACCESS_POLICY,

        mfaEnabled: false,

        mfaMethod: "NONE",

        failedLoginAttempts: 0,

        lockUntil: null,

        refreshTokenVersion: 0,

        passwordChangedAt:
          new Date(),

        lastLoginAt: null,

        lastActivityAt: null,

        createdBy: null,

        updatedBy: null,
      });

    console.log(
      "Seed admin created successfully."
    );
  }

  // --------------------------------------------------
  // 3B. Update existing admin
  // --------------------------------------------------

  else {
    user.name =
      "PH PMS Admin";

    user.passwordHash =
      passwordHash;

    user.status =
      "ACTIVE";

    user.accountType =
      "SYSTEM";

    user.organizationId =
      user.organizationId || null;

    user.employeeId =
      user.employeeId || null;

    user.roles = [
      superAdminRole._id,
    ];

    user.permissions =
      [];

    // IMPORTANT:
    // Repair old accessPolicy values.
    // If DB contains ALL_DATA,
    // this replaces it with ALL.
    user.accessPolicy =
      ADMIN_ACCESS_POLICY;

    user.mfaEnabled =
      false;

    user.mfaMethod =
      "NONE";

    user.failedLoginAttempts =
      0;

    user.lockUntil =
      null;

    user.refreshTokenVersion =
      0;

    user.passwordChangedAt =
      new Date();

    user.lastActivityAt =
      new Date();

    await user.save({
      validateBeforeSave: true,
    });

    console.log(
      "Existing admin user updated successfully."
    );
  }

  // --------------------------------------------------
  // 4. Verification
  // --------------------------------------------------

  const verifiedUser =
    await User.findById(
      user._id
    )
      .select(
        "_id name email status accountType organizationId roles permissions accessPolicy"
      )
      .populate({
        path: "roles",
        select:
          "_id name code scope status organizationId",
      })
      .lean();

  if (!verifiedUser) {
    throw new Error(
      "Admin verification failed after seed."
    );
  }

  console.log("");
  console.log(
    "========================================"
  );
  console.log(
    "PH-PMS RBAC SEED COMPLETED"
  );
  console.log(
    "========================================"
  );

  console.log(
    `Admin: ${verifiedUser.email}`
  );

  console.log(
    `Status: ${verifiedUser.status}`
  );

  console.log(
    `Account Type: ${verifiedUser.accountType}`
  );

  console.log(
    `Organization: ${
      verifiedUser.organizationId ||
      "NOT ASSIGNED"
    }`
  );

  console.log(
    `Roles: ${
      verifiedUser.roles
        ?.map(
          (role) =>
            role.code
        )
        .join(", ") ||
      "NONE"
    }`
  );

  console.log(
    `Direct Permissions: ${
      verifiedUser.permissions
        ?.length || 0
    }`
  );

  console.log(
    `SUPER_ADMIN Permissions: ${permissions.length}`
  );

  console.log(
    `Project Access: ${
      verifiedUser.accessPolicy
        ?.projectAccess?.mode ||
      "NONE"
    }`
  );

  console.log(
    `Data Scope: ${
      verifiedUser.accessPolicy
        ?.dataScope ||
      "NONE"
    }`
  );

  console.log(
    "========================================"
  );

  console.log(
    "Seed admin password: ChangeMe@12345"
  );

  await mongoose.connection.close();

  process.exit(0);
} catch (error) {
  console.error("");
  console.error(
    "========================================"
  );
  console.error(
    "PH-PMS RBAC SEED FAILED"
  );
  console.error(
    "========================================"
  );

  console.error(error);

  console.error("");

  try {
    await mongoose.connection.close();
  } catch {
    // Ignore connection close errors.
  }

  process.exit(1);
}