import * as service
  from "../services/role.service.js";

import {
  ok,
  created,
} from "../../../utils/api-response.js";

/*
 * ============================================================
 * ORGANIZATION CONTEXT
 * ============================================================
 */

function getOrganizationId(req) {
  const organizationId =
    req.user?.organizationId;

  if (!organizationId) {
    const error =
      new Error(
        "Organization setup is required before accessing roles."
      );

    error.statusCode = 403;
    error.code =
      "ORGANIZATION_SETUP_REQUIRED";

    throw error;
  }

  return organizationId;
}

/*
 * ============================================================
 * LIST
 * ============================================================
 */

export async function list(
  req,
  res
) {
  const organizationId =
    getOrganizationId(req);

  const result =
    await service.list(
      {
        organizationId,

        search:
          req.query.search,

        status:
          req.query.status,

        scope:
          req.query.scope,
      },

      req.query
    );

  return ok(
    res,
    result.data,
    "Roles retrieved successfully.",
    200,
    result.meta
  );
}

/*
 * ============================================================
 * GET
 * ============================================================
 */

export async function get(
  req,
  res
) {
  const organizationId =
    getOrganizationId(req);

  const result =
    await service.get({
      organizationId,

      roleId:
        req.params.id,
    });

  return ok(
    res,
    result,
    "Role retrieved successfully."
  );
}

/*
 * ============================================================
 * CREATE
 * ============================================================
 */

export async function create(
  req,
  res
) {
  const organizationId =
    getOrganizationId(req);

  const result =
    await service.create({
      organizationId,

      data:
        req.body,

      userId:
        req.user?.id ||
        req.user?._id ||
        null,
    });

  return created(
    res,
    result,
    "Role created successfully."
  );
}

/*
 * ============================================================
 * UPDATE
 * ============================================================
 */

export async function update(
  req,
  res
) {
  const organizationId =
    getOrganizationId(req);

  const result =
    await service.update({
      organizationId,

      roleId:
        req.params.id,

      data:
        req.body,

      userId:
        req.user?.id ||
        req.user?._id ||
        null,
    });

  return ok(
    res,
    result,
    "Role updated successfully."
  );
}

/*
 * ============================================================
 * DELETE
 * ============================================================
 */

export async function remove(
  req,
  res
) {
  const organizationId =
    getOrganizationId(req);

  const result =
    await service.remove({
      organizationId,

      roleId:
        req.params.id,
    });

  return ok(
    res,
    result,
    "Role deleted successfully."
  );
}