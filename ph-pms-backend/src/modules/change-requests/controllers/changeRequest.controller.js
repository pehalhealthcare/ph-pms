import * as service from '../services/changeRequest.service.js';
import { ok, created } from '../../../utils/api-response.js';

export const list = async (req, res) => {
  const organizationId = req.query.organizationId || req.user?.organizationId;
  const filters = { ...req.query };
  if (organizationId) filters.organizationId = organizationId;
  delete filters.page;
  delete filters.limit;
  const r = await service.list(filters, req.query);
  return ok(res, r.data, 'Success', 200, r.meta);
};

export const get = async (req, res) => ok(res, await service.get(req.params.id));

export const create = async (req, res) => {
  const organizationId = req.body.organizationId || req.user?.organizationId;
  return created(res, await service.create({ ...req.body, organizationId }, req.user));
};

export const update = async (req, res) => ok(res, await service.update(req.params.id, req.body));

export const remove = async (req, res) => ok(res, await service.remove(req.params.id), 'Deleted');

