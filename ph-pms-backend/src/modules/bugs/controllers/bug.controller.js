import * as service from '../services/bug.service.js';
import { ok, created } from '../../../utils/api-response.js';

export const list = async (req, res) => {
  const filters = { ...req.query };
  delete filters.page;
  delete filters.limit;
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  const r = await service.list(filters, req.query);
  return ok(res, r.data, 'Success', 200, r.meta);
};

export const get = async (req, res) => ok(res, await service.get(req.params.id));
export const create = async (req, res) => created(res, await service.create(req.body, req.user));
export const update = async (req, res) => ok(res, await service.update(req.params.id, req.body, req.user));
export const transitionStatus = async (req, res) =>
  ok(res, await service.transitionStatus(req.params.id, req.body, req.user), 'Bug status updated');
export const addComment = async (req, res) =>
  ok(res, await service.addComment(req.params.id, req.body, req.user), 'Comment added');
export const clone = async (req, res) => created(res, await service.clone(req.params.id, req.user), 'Bug cloned');
export const remove = async (req, res) => ok(res, await service.remove(req.params.id), 'Deleted');
