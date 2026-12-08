import * as service from "../services/report.service.js";
import { ok, created } from "../../../utils/api-response.js";

export async function overview(req, res) {
  const data = await service.getOverview(req.user);
  return ok(res, data, "Report overview retrieved successfully.");
}

export async function projectPerformance(req, res) {
  const data = await service.getProjectPerformance(req.user, req.query);
  return ok(res, data, "Project performance report generated.");
}

export async function resourceUtilization(req, res) {
  const data = await service.getResourceUtilization(req.user, req.query);
  return ok(res, data, "Resource utilization report generated.");
}

export async function timesheetProductivity(req, res) {
  const data = await service.getTimesheetProductivity(req.user, req.query);
  return ok(res, data, "Timesheet productivity report generated.");
}

export async function qaDefects(req, res) {
  const data = await service.getQaDefectAnalytics(req.user, req.query);
  return ok(res, data, "QA & defect analytics report generated.");
}

export async function listSavedViews(req, res) {
  const data = await service.listSavedViews(req.user);
  return ok(res, data, "Saved report views retrieved.");
}

export async function createSavedView(req, res) {
  const data = await service.createSavedView(req.body, req.user);
  return created(res, data, "Report view saved.");
}

export async function toggleFavoriteView(req, res) {
  const data = await service.toggleFavoriteView(req.params.id, req.user);
  return ok(res, data, "Favorite status toggled.");
}

export async function deleteSavedView(req, res) {
  const data = await service.deleteSavedView(req.params.id, req.user);
  return ok(res, data, "Saved report view deleted.");
}

export async function listSchedules(req, res) {
  const data = await service.listSchedules(req.user);
  return ok(res, data, "Scheduled reports retrieved.");
}

export async function createSchedule(req, res) {
  const data = await service.createSchedule(req.body, req.user);
  return created(res, data, "Report schedule saved.");
}

export async function toggleSchedule(req, res) {
  const data = await service.toggleSchedule(req.params.id, req.user);
  return ok(res, data, "Schedule status toggled.");
}

export async function deleteSchedule(req, res) {
  const data = await service.deleteSchedule(req.params.id, req.user);
  return ok(res, data, "Report schedule deleted.");
}

export async function listExportLogs(req, res) {
  const data = await service.listExportLogs(req.user);
  return ok(res, data, "Export audit log retrieved.");
}

export async function recordExportLog(req, res) {
  const data = await service.recordExportLog(req.body, req.user);
  return created(res, data, "Export recorded in audit log.");
}
