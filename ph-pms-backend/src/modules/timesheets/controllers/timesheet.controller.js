import * as service from '../services/timesheet.service.js';
import { ok, created } from '../../../utils/api-response.js';

function withOrg(req) {
  const filters = { ...req.query };
  delete filters.page;
  delete filters.limit;
  if (!filters.organizationId && req.user?.organizationId) {
    filters.organizationId = req.user.organizationId;
  }
  return filters;
}

export const getMy = async (req, res) => ok(res, await service.getMyTimesheet(withOrg(req), req.user));
export const getTeam = async (req, res) => ok(res, await service.getTeamTimesheets(withOrg(req)));
export const getAnalytics = async (req, res) => ok(res, await service.getAnalytics(withOrg(req)));

export const addEntry = async (req, res) => created(res, await service.addEntry(req.body, req.user), 'Time entry saved');
export const updateEntry = async (req, res) =>
  ok(res, await service.updateEntry(req.params.id, req.params.entryId, req.body, req.user), 'Time entry updated');
export const deleteEntry = async (req, res) =>
  ok(res, await service.deleteEntry(req.params.id, req.params.entryId, req.user), 'Time entry deleted');

export const saveWeeklyGrid = async (req, res) => ok(res, await service.saveWeeklyGrid(req.body, req.user), 'Weekly timesheet saved');
export const copyPreviousDay = async (req, res) => ok(res, await service.copyPreviousDay(req.body, req.user), 'Previous day entries copied');

export const submit = async (req, res) => ok(res, await service.submitTimesheet(req.params.id, req.body, req.user), 'Timesheet submitted');
export const decide = async (req, res) => ok(res, await service.decideTimesheet(req.params.id, req.body, req.user), 'Timesheet decision recorded');

export const list = async (req, res) => {
  const r = await service.list(withOrg(req), req.query);
  return ok(res, r.data, 'Success', 200, r.meta);
};
export const get = async (req, res) => ok(res, await service.get(req.params.id));
export const create = async (req, res) => created(res, await service.create(req.body, req.user));
export const update = async (req, res) => ok(res, await service.update(req.params.id, req.body));
export const remove = async (req, res) => ok(res, await service.remove(req.params.id), 'Deleted');
