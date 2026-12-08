import * as service from '../services/qARecord.service.js';
import { ok, created } from '../../../utils/api-response.js';

export const dashboard = async (req, res) => {
  const filters = { ...req.query };
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  return ok(res, await service.getDashboard(filters), 'QA dashboard calculated');
};

export const list = async (req, res) => {
  const filters = { ...req.query };
  delete filters.page;
  delete filters.limit;
  const r = await service.list(filters, req.query);
  return ok(res, r.data, 'Success', 200, r.meta);
};
export const get = async (req, res) => ok(res, await service.get(req.params.id));
export const create = async (req, res) => created(res, await service.create(req.body, req.user));
export const update = async (req, res) => ok(res, await service.update(req.params.id, req.body));
export const remove = async (req, res) => ok(res, await service.remove(req.params.id), 'Deleted');
