import * as service from '../services/capacity.service.js';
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
export const update = async (req, res) => ok(res, await service.update(req.params.id, req.body));
export const remove = async (req, res) => ok(res, await service.remove(req.params.id), 'Deleted');

export const teamCapacity = async (req, res) => {
  const filters = { ...req.query };
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  const data = await service.getTeamCapacity(filters);
  return ok(res, data, 'Team capacity calculated');
};

export const individualCapacity = async (req, res) => {
  const filters = { ...req.query };
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  const data = await service.getIndividualCapacity(filters);
  return ok(res, data, 'Individual capacity calculated');
};

export const capacityForecast = async (req, res) => {
  const filters = { ...req.query };
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  const data = await service.getCapacityForecast(filters);
  return ok(res, data, 'Capacity forecast calculated');
};

export const utilizationHeatmap = async (req, res) => {
  const filters = { ...req.query };
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  const data = await service.getUtilizationHeatmap(filters);
  return ok(res, data, 'Utilization heatmap generated');
};
