import * as service
  from "../services/permission.service.js";

import {
  ok,
  created,
} from "../../../utils/api-response.js";

/*
 * ============================================================
 * LIST
 * ============================================================
 */

export async function list(
  req,
  res
) {
  const result =
    await service.list(
      {
        search:
          req.query.search,

        module:
          req.query.module,

        resource:
          req.query.resource,

        action:
          req.query.action,

        scope:
          req.query.scope,
      },

      req.query
    );

  return ok(
    res,
    result.data,
    "Permissions retrieved successfully.",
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
  const result =
    await service.get(
      req.params.id
    );

  return ok(
    res,
    result,
    "Permission retrieved successfully."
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
  const result =
    await service.create(
      req.body,
      req.user
    );

  return created(
    res,
    result,
    "Permission created successfully."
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
  const result =
    await service.update(
      req.params.id,
      req.body,
      req.user
    );

  return ok(
    res,
    result,
    "Permission updated successfully."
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
  const result =
    await service.remove(
      req.params.id
    );

  return ok(
    res,
    result,
    "Permission deleted successfully."
  );
}