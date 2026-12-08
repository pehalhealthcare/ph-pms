import * as service from "../services/organization.service.js";

import {
  ok,
  created,
} from "../../../utils/api-response.js";

const bodyOf = (req) =>
  req.validated?.body ?? req.body;

const paramsOf = (req) =>
  req.validated?.params ?? req.params;

const queryOf = (req) =>
  req.validated?.query ?? req.query;

/*
|--------------------------------------------------------------------------
| List Organizations
|--------------------------------------------------------------------------
*/

export async function list(req, res) {
  const result = await service.list(
    req.user,
    queryOf(req)
  );

  return ok(
    res,
    result.data,
    "Organizations retrieved successfully.",
    200,
    result.meta
  );
}

/*
|--------------------------------------------------------------------------
| Get Organization
|--------------------------------------------------------------------------
*/

export async function get(req, res) {
  const { id } = paramsOf(req);

  const result = await service.get(
    id,
    req.user
  );

  return ok(
    res,
    result,
    "Organization retrieved successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Create Organization / Bootstrap
|--------------------------------------------------------------------------
*/

export async function create(req, res) {
  const result = await service.bootstrap(
    bodyOf(req),
    req.user
  );

  return created(
    res,
    result,
    "Organization created successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Update Organization Profile
|--------------------------------------------------------------------------
*/

export async function update(req, res) {
  const { id } = paramsOf(req);

  const result = await service.update(
    id,
    bodyOf(req),
    req.user
  );

  return ok(
    res,
    result,
    "Organization updated successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Update Branding
|--------------------------------------------------------------------------
*/

export async function updateBranding(req, res) {
  const { id } = paramsOf(req);

  const result = await service.updateBranding(
    id,
    bodyOf(req),
    req.user
  );

  return ok(
    res,
    result,
    "Organization branding updated successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Update Configuration
|--------------------------------------------------------------------------
*/

export async function updateConfiguration(req, res) {
  const { id } = paramsOf(req);

  const result = await service.updateConfiguration(
    id,
    bodyOf(req),
    req.user
  );

  return ok(
    res,
    result,
    "Organization configuration updated successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Update Preferences
|--------------------------------------------------------------------------
*/

export async function updatePreferences(req, res) {
  const { id } = paramsOf(req);

  const result = await service.updatePreferences(
    id,
    bodyOf(req),
    req.user
  );

  return ok(
    res,
    result,
    "Organization preferences updated successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Update Organization Status
|--------------------------------------------------------------------------
*/

export async function updateStatus(req, res) {
  const { id } = paramsOf(req);
  const { status } = bodyOf(req);

  const result = await service.updateStatus(
    id,
    status,
    req.user
  );

  return ok(
    res,
    result,
    "Organization status updated successfully."
  );
}

/*
|--------------------------------------------------------------------------
| Delete Organization
|--------------------------------------------------------------------------
*/

export async function remove(req, res) {
  const { id } = paramsOf(req);

  const result = await service.remove(
    id,
    req.user
  );

  return ok(
    res,
    result,
    "Organization removed successfully."
  );
}