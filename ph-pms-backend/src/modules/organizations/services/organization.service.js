import crypto from "node:crypto";
import mongoose from "mongoose";

import { Organization } from "../models/organization.model.js";
import { User } from "../../users/models/user.model.js";

import {
  ORGANIZATION_STATUS,
} from "../constants/organization.constants.js";

/*
|--------------------------------------------------------------------------
| Error Helper
|--------------------------------------------------------------------------
*/

function organizationError(
  message,
  statusCode = 500,
  code = "ORGANIZATION_ERROR"
) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

/*
|--------------------------------------------------------------------------
| ID Helpers
|--------------------------------------------------------------------------
*/

function getUserId(user) {
  return user?._id ?? user?.id ?? null;
}

function toId(value) {
  return value == null ? null : String(value);
}

function assertValidOrganizationId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw organizationError(
      "Invalid organization ID.",
      422,
      "INVALID_ORGANIZATION_ID"
    );
  }
}

function ensureAuthenticated(user) {
  const userId = getUserId(user);

  if (
    !userId ||
    !mongoose.isValidObjectId(userId)
  ) {
    throw organizationError(
      "Authentication required.",
      401,
      "AUTHENTICATION_REQUIRED"
    );
  }

  return userId;
}

function ensureOrganization(user) {
  const organizationId = user?.organizationId;

  if (
    !organizationId ||
    !mongoose.isValidObjectId(organizationId)
  ) {
    throw organizationError(
      "Organization setup is required before accessing this resource.",
      403,
      "ORGANIZATION_SETUP_REQUIRED"
    );
  }

  return organizationId;
}

/*
|--------------------------------------------------------------------------
| Tenant Isolation
|--------------------------------------------------------------------------
*/

function ensureOrganizationAccess(
  user,
  requestedOrganizationId
) {
  const currentOrganizationId =
    ensureOrganization(user);

  if (
    toId(currentOrganizationId) !==
    toId(requestedOrganizationId)
  ) {
    throw organizationError(
      "You are not authorized to access this organization.",
      403,
      "ORGANIZATION_ACCESS_DENIED"
    );
  }
}

/*
|--------------------------------------------------------------------------
| Owner Check
|--------------------------------------------------------------------------
| Conservative fallback: only organization creator may mutate settings.
| Replace with tested RBAC permissions when your permission system is ready.
*/

async function ensureOrganizationOwner(
  user,
  requestedOrganizationId
) {
  const userId = ensureAuthenticated(user);

  assertValidOrganizationId(
    requestedOrganizationId
  );

  ensureOrganizationAccess(
    user,
    requestedOrganizationId
  );

  const organization = await Organization.findById(
    requestedOrganizationId
  )
    .select("createdBy status")
    .lean();

  if (!organization) {
    throw organizationError(
      "Organization not found.",
      404,
      "ORGANIZATION_NOT_FOUND"
    );
  }

  if (
    toId(organization.createdBy) !==
    toId(userId)
  ) {
    throw organizationError(
      "Only the organization creator can change organization settings.",
      403,
      "ORGANIZATION_OWNER_REQUIRED"
    );
  }

  if (
    organization.status ===
    ORGANIZATION_STATUS.ARCHIVED
  ) {
    throw organizationError(
      "Archived organizations cannot be modified.",
      409,
      "ORGANIZATION_ARCHIVED"
    );
  }

  return {
    userId,
    organization,
  };
}

/*
|--------------------------------------------------------------------------
| Utility Helpers
|--------------------------------------------------------------------------
*/

function normalizeName(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function generateCode(name) {
  const prefix =
    normalizeName(name)
      .replace(/[^a-zA-Z0-9]+/g, "")
      .slice(0, 12)
      .toUpperCase() || "ORG";

  const suffix = crypto
    .randomBytes(4)
    .toString("hex")
    .toUpperCase();

  return `${prefix}-${suffix}`;
}

async function generateUniqueCode(name) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateCode(name);

    const exists = await Organization.exists({
      code,
    });

    if (!exists) {
      return code;
    }
  }

  throw organizationError(
    "Unable to generate a unique organization code. Please try again.",
    409,
    "ORGANIZATION_CODE_CONFLICT"
  );
}

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function normalizeNullable(value) {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    return trimmed.length ? trimmed : null;
  }

  return value;
}

function buildContact(data = {}) {
  return {
    primaryEmail: data.email ?? null,
    primaryPhone: data.phone ?? null,
    alternateEmail: data.alternateEmail ?? null,
    alternatePhone: data.alternatePhone ?? null,
  };
}

function buildAddress(data = {}) {
  return {
    addressLine1: data.addressLine1 ?? null,
    addressLine2: data.addressLine2 ?? null,
    city: data.city ?? null,
    state: data.state ?? null,
    country: data.country || "India",
    postalCode: data.postalCode ?? null,
  };
}

function buildBranding(data = {}) {
  return {
    logo: data.logo ?? null,
    favicon: data.favicon ?? null,
    loginBackground: data.loginBackground ?? null,
  };
}

function assertActiveForRead(organization) {
  if (
    organization.status !==
    ORGANIZATION_STATUS.ACTIVE
  ) {
    throw organizationError(
      "This organization is not active. Contact your system administrator.",
      403,
      "ORGANIZATION_NOT_ACTIVE"
    );
  }
}

function translateMongoError(error) {
  if (error?.code === 11000) {
    return organizationError(
      "An organization with this code already exists. Please try again.",
      409,
      "ORGANIZATION_CODE_CONFLICT"
    );
  }

  if (
    error?.name === "ValidationError" ||
    error?.name === "CastError"
  ) {
    return organizationError(
      "Organization data is invalid.",
      422,
      "ORGANIZATION_VALIDATION_FAILED"
    );
  }

  return error;
}

/*
|--------------------------------------------------------------------------
| List Organizations
|--------------------------------------------------------------------------
| The current tenant can see only its own organization.
*/

export async function list(user, query = {}) {
  ensureAuthenticated(user);

  const organizationId = ensureOrganization(user);

  const page = Math.max(
    1,
    Number.parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      Number.parseInt(query.limit, 10) || 25
    )
  );

  const organization = await Organization.findById(
    organizationId
  ).lean();

  if (!organization) {
    throw organizationError(
      "Organization not found.",
      404,
      "ORGANIZATION_NOT_FOUND"
    );
  }

  return {
    data: [organization],

    meta: {
      page,
      limit,
      total: 1,
      pages: 1,
    },
  };
}

/*
|--------------------------------------------------------------------------
| Get Organization
|--------------------------------------------------------------------------
*/

export async function get(id, user) {
  ensureAuthenticated(user);

  assertValidOrganizationId(id);

  ensureOrganizationAccess(user, id);

  const organization = await Organization.findById(
    id
  ).lean();

  if (!organization) {
    throw organizationError(
      "Organization not found.",
      404,
      "ORGANIZATION_NOT_FOUND"
    );
  }

  assertActiveForRead(organization);

  return organization;
}

/*
|--------------------------------------------------------------------------
| Bootstrap Organization
|--------------------------------------------------------------------------
| Creates the organization and conditionally binds the initial user.
*/

export async function bootstrap(data, user) {
  const userId = ensureAuthenticated(user);

  if (user?.organizationId) {
    throw organizationError(
      "Your account is already assigned to an organization.",
      409,
      "ORGANIZATION_ALREADY_ASSIGNED"
    );
  }

  const name = normalizeName(data?.name);

  if (
    name.length < 2 ||
    name.length > 160
  ) {
    throw organizationError(
      "Organization name must contain between 2 and 160 characters.",
      422,
      "ORGANIZATION_NAME_INVALID"
    );
  }

  const existingName = await Organization.findOne({
    name: {
      $regex: `^${escapeRegex(name)}$`,
      $options: "i",
    },
  }).select("_id");

  if (existingName) {
    throw organizationError(
      "An organization with this name already exists.",
      409,
      "ORGANIZATION_NAME_EXISTS"
    );
  }

  const code = await generateUniqueCode(name);

  let organization;

  try {
    organization = await Organization.create({
      name,

      legalName: normalizeNullable(data.legalName),

      shortName: normalizeNullable(data.shortName),

      code,

      industry: normalizeNullable(data.industry),

      organizationType:
        data.organizationType ?? "PRIVATE_LIMITED",

      establishedOn: data.establishedOn ?? null,

      gstin: data.gstin
        ? String(data.gstin).trim().toUpperCase()
        : null,

      pan: data.pan
        ? String(data.pan).trim().toUpperCase()
        : null,

      website: normalizeNullable(data.website),

      employeeStrength: data.employeeStrength ?? 0,

      description: normalizeNullable(data.description),

      contact: buildContact(data),

      address: buildAddress(data),

      branding: buildBranding(data),

      configuration: {
        timezone: data.timezone ?? "Asia/Kolkata",
        currency: data.currency ?? "INR",
      },

      status: ORGANIZATION_STATUS.ACTIVE,

      createdBy: userId,

      updatedBy: null,
    });
  } catch (error) {
    throw translateMongoError(error);
  }

  try {
    /*
     * Conditional update prevents the same user from being
     * bound to two organizations by concurrent setup requests.
     */

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,

        $or: [
          { organizationId: null },
          { organizationId: { $exists: false } },
        ],
      },

      {
        $set: {
          organizationId: organization._id,
        },
      },

      {
        new: true,
        runValidators: true,
      }
    ).select("_id organizationId");

    if (!updatedUser) {
      await Organization.deleteOne({
        _id: organization._id,
      });

      throw organizationError(
        "Your account was assigned to an organization while setup was being processed. Refresh and continue.",
        409,
        "ORGANIZATION_SETUP_CONFLICT"
      );
    }

    return {
      organization: organization.toObject(),

      user: {
        id: toId(updatedUser._id),
        organizationId: toId(
          updatedUser.organizationId
        ),
      },
    };
  } catch (error) {
    await Organization.deleteOne({
      _id: organization._id,
    }).catch(() => undefined);

    if (
      error?.code ===
      "ORGANIZATION_SETUP_CONFLICT"
    ) {
      throw error;
    }

    throw error;
  }
}

/*
|--------------------------------------------------------------------------
| Compatibility Alias
|--------------------------------------------------------------------------
*/

export async function create(data, user) {
  return bootstrap(data, user);
}

/*
|--------------------------------------------------------------------------
| Update Organization Profile
|--------------------------------------------------------------------------
*/

export async function update(id, data, user) {
  const { userId } = await ensureOrganizationOwner(
    user,
    id
  );

  const updates = {};

  const directFields = [
    "name",
    "legalName",
    "shortName",
    "industry",
    "organizationType",
    "establishedOn",
    "gstin",
    "pan",
    "website",
    "employeeStrength",
    "description",
  ];

  for (const field of directFields) {
    if (data?.[field] === undefined) {
      continue;
    }

    if (field === "name") {
      const name = normalizeName(data.name);

      if (
        name.length < 2 ||
        name.length > 160
      ) {
        throw organizationError(
          "Organization name must contain between 2 and 160 characters.",
          422,
          "ORGANIZATION_NAME_INVALID"
        );
      }

      const duplicate = await Organization.findOne({
        _id: { $ne: id },

        name: {
          $regex: `^${escapeRegex(name)}$`,
          $options: "i",
        },
      }).select("_id");

      if (duplicate) {
        throw organizationError(
          "An organization with this name already exists.",
          409,
          "ORGANIZATION_NAME_EXISTS"
        );
      }

      updates.name = name;
      continue;
    }

    if (
      field === "gstin" ||
      field === "pan"
    ) {
      updates[field] = data[field]
        ? String(data[field]).trim().toUpperCase()
        : null;

      continue;
    }

    if (field === "employeeStrength") {
      updates[field] = Number(data[field]);
      continue;
    }

    updates[field] = normalizeNullable(
      data[field]
    );
  }

  /*
   * Contact fields
   */

  const contactFields = {
    email: "contact.primaryEmail",
    phone: "contact.primaryPhone",
    alternateEmail: "contact.alternateEmail",
    alternatePhone: "contact.alternatePhone",
  };

  for (const [input, path] of Object.entries(
    contactFields
  )) {
    if (data?.[input] !== undefined) {
      updates[path] = normalizeNullable(
        data[input]
      );
    }
  }

  /*
   * Address fields
   */

  const addressFields = {
    addressLine1: "address.addressLine1",
    addressLine2: "address.addressLine2",
    city: "address.city",
    state: "address.state",
    country: "address.country",
    postalCode: "address.postalCode",
  };

  for (const [input, path] of Object.entries(
    addressFields
  )) {
    if (data?.[input] !== undefined) {
      updates[path] =
        input === "country"
          ? data[input] || "India"
          : normalizeNullable(data[input]);
    }
  }

  /*
   * Branding asset fields
   */

  const brandingFields = {
    logo: "branding.logo",
    favicon: "branding.favicon",
    loginBackground: "branding.loginBackground",
  };

  for (const [input, path] of Object.entries(
    brandingFields
  )) {
    if (data?.[input] !== undefined) {
      updates[path] = normalizeNullable(
        data[input]
      );
    }
  }

  if (!Object.keys(updates).length) {
    throw organizationError(
      "No valid organization fields were provided.",
      422,
      "NO_UPDATE_FIELDS"
    );
  }

  updates.updatedBy = userId;

  try {
    const organization =
      await Organization.findByIdAndUpdate(
        id,
        { $set: updates },
        {
          new: true,
          runValidators: true,
          context: "query",
        }
      ).lean();

    if (!organization) {
      throw organizationError(
        "Organization not found.",
        404,
        "ORGANIZATION_NOT_FOUND"
      );
    }

    return organization;
  } catch (error) {
    throw translateMongoError(error);
  }
}

/*
|--------------------------------------------------------------------------
| Shared Nested Update Helper
|--------------------------------------------------------------------------
*/

async function updateNested(
  id,
  data,
  user,
  section,
  fields
) {
  const { userId } = await ensureOrganizationOwner(
    user,
    id
  );

  const updates = {};

  for (const field of fields) {
    if (data?.[field] !== undefined) {
      updates[`${section}.${field}`] =
        normalizeNullable(data[field]);
    }
  }

  if (!Object.keys(updates).length) {
    throw organizationError(
      `No ${section} fields were provided.`,
      422,
      `NO_${section.toUpperCase()}_FIELDS`
    );
  }

  updates.updatedBy = userId;

  try {
    const organization =
      await Organization.findByIdAndUpdate(
        id,
        { $set: updates },
        {
          new: true,
          runValidators: true,
          context: "query",
        }
      ).lean();

    if (!organization) {
      throw organizationError(
        "Organization not found.",
        404,
        "ORGANIZATION_NOT_FOUND"
      );
    }

    return organization;
  } catch (error) {
    throw translateMongoError(error);
  }
}

/*
|--------------------------------------------------------------------------
| Update Branding
|--------------------------------------------------------------------------
*/

export async function updateBranding(
  id,
  data,
  user
) {
  return updateNested(
    id,
    data,
    user,
    "branding",
    [
      "primaryColor",
      "secondaryColor",
      "accentColor",
      "sidebarTheme",
      "logo",
      "favicon",
      "loginBackground",
    ]
  );
}

/*
|--------------------------------------------------------------------------
| Update Configuration
|--------------------------------------------------------------------------
*/

export async function updateConfiguration(
  id,
  data,
  user
) {
  return updateNested(
    id,
    data,
    user,
    "configuration",
    [
      "dateFormat",
      "timeFormat",
      "firstDayOfWeek",
      "fiscalYearStartMonth",
      "language",
      "timezone",
      "currency",
      "workingDays",
      "weekHours",
      "hoursPerDay",
    ]
  );
}

/*
|--------------------------------------------------------------------------
| Update Preferences
|--------------------------------------------------------------------------
*/

export async function updatePreferences(
  id,
  data,
  user
) {
  return updateNested(
    id,
    data,
    user,
    "preferences",
    [
      "allowUsersToSignUp",
      "emailNotifications",
      "taskDueDateReminders",
      "projectStatusAlerts",
      "enableTimesheetApproval",
      "enableBudgetAlerts",
      "defaultTaskView",
      "itemsPerPage",
      "themeMode",
    ]
  );
}

/*
|--------------------------------------------------------------------------
| Update Organization Status
|--------------------------------------------------------------------------
*/

export async function updateStatus(
  id,
  status,
  user
) {
  const { userId, organization } =
    await ensureOrganizationOwner(user, id);

  if (
    !Object.values(ORGANIZATION_STATUS).includes(
      status
    )
  ) {
    throw organizationError(
      "Invalid organization status.",
      422,
      "INVALID_ORGANIZATION_STATUS"
    );
  }

  /*
   * Platform-level suspension and archival should be
   * handled by a separately authorized administrative workflow.
   */

  if (
    [
      ORGANIZATION_STATUS.SUSPENDED,
      ORGANIZATION_STATUS.ARCHIVED,
    ].includes(status)
  ) {
    throw organizationError(
      "Suspension and archival require platform administrator authorization.",
      403,
      "PLATFORM_ADMIN_REQUIRED"
    );
  }

  if (
    [
      ORGANIZATION_STATUS.SUSPENDED,
      ORGANIZATION_STATUS.ARCHIVED,
    ].includes(organization.status)
  ) {
    throw organizationError(
      "A suspended or archived organization cannot be reactivated from this endpoint.",
      409,
      "ORGANIZATION_STATUS_TRANSITION_DENIED"
    );
  }

  const updated =
    await Organization.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          updatedBy: userId,
        },
      },
      {
        new: true,
        runValidators: true,
        context: "query",
      }
    ).lean();

  if (!updated) {
    throw organizationError(
      "Organization not found.",
      404,
      "ORGANIZATION_NOT_FOUND"
    );
  }

  return updated;
}

/*
|--------------------------------------------------------------------------
| Delete Organization
|--------------------------------------------------------------------------
| Hard deletion is intentionally disabled.
|--------------------------------------------------------------------------
*/

export async function remove(id, user) {
  ensureAuthenticated(user);

  assertValidOrganizationId(id);

  ensureOrganizationAccess(user, id);

  throw organizationError(
    "Organization deletion is disabled. Use the approved deactivation or archival workflow.",
    403,
    "ORGANIZATION_DELETE_DISABLED"
  );
}