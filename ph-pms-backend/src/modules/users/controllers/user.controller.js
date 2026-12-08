import * as service
  from "../services/user.service.js";

import {
  ok,
  created,
} from "../../../utils/api-response.js";

/*
|--------------------------------------------------------------------------
| ORGANIZATION
|--------------------------------------------------------------------------
*/

function getOrganizationId(
  req
) {
  const organizationId =
    req.user?.organizationId;

  if (!organizationId) {
    const error =
      new Error(
        "Organization setup is required before accessing users."
      );

    error.statusCode =
      403;

    error.code =
      "ORGANIZATION_SETUP_REQUIRED";

    throw error;
  }

  return organizationId;
}

/*
|--------------------------------------------------------------------------
| ACTOR
|--------------------------------------------------------------------------
*/

function getActorId(req) {
  const actorId =
    req.user?.id ||
    req.user?._id;

  if (!actorId) {
    const error =
      new Error(
        "Authenticated user context is missing."
      );

    error.statusCode =
      401;

    error.code =
      "AUTH_CONTEXT_MISSING";

    throw error;
  }

  return actorId;
}

/*
|--------------------------------------------------------------------------
| RBAC-001 — USER REGISTRY
|--------------------------------------------------------------------------
*/

export async function listUsers(
  req,
  res
) {
  const result =
    await service.listUsers({
      organizationId:
        getOrganizationId(
          req
        ),

      query:
        req.query,
    });

  return ok(
    res,
    result.items,
    "Users retrieved successfully.",
    200,
    result.pagination
  );
}

/*
|--------------------------------------------------------------------------
| USER DETAILS
|--------------------------------------------------------------------------
*/

export async function getUser(
  req,
  res
) {
  const result =
    await service.getUserById({
      organizationId:
        getOrganizationId(
          req
        ),

      userId:
        req.params.id,
    });

  return ok(
    res,
    result,
    "User retrieved successfully."
  );
}

/*
|--------------------------------------------------------------------------
| USER STATS
|--------------------------------------------------------------------------
*/

export async function stats(
  req,
  res
) {
  const result =
    await service.getUserStats({
      organizationId:
        getOrganizationId(
          req
        ),
    });

  return ok(
    res,
    result,
    "User statistics retrieved successfully."
  );
}

/*
|--------------------------------------------------------------------------
| RBAC-002 — CREATE USER
|--------------------------------------------------------------------------
*/

export async function createUser(
  req,
  res
) {
  const result =
    await service.createUser({
      organizationId:
        getOrganizationId(
          req
        ),

      actorUserId:
        getActorId(req),

      data:
        req.body,
    });

  return created(
    res,
    result,
    "User created successfully."
  );
}

/*
|--------------------------------------------------------------------------
| RBAC-002 — UPDATE USER
|--------------------------------------------------------------------------
*/

export async function updateUser(
  req,
  res
) {
  const result =
    await service.updateUser({
      organizationId:
        getOrganizationId(
          req
        ),

      actorUserId:
        getActorId(req),

      userId:
        req.params.id,

      data:
        req.body,
    });

  return ok(
    res,
    result,
    "User updated successfully."
  );
}