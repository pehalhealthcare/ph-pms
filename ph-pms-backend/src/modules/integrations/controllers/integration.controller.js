import * as service from "../services/integration.service.js";
import { ok, created } from "../../../utils/api-response.js";

export async function overview(req, res) {
  const data = await service.getOverview(req.user);
  return ok(res, data, "Integration overview retrieved.");
}

export async function list(req, res) {
  const data = await service.listIntegrations(req.user, req.query);
  return ok(res, data, "Integrations retrieved successfully.");
}

export async function detail(req, res) {
  const data = await service.getIntegrationDetail(req.params.key, req.user);
  return ok(res, data, "Integration detail retrieved.");
}

export async function save(req, res) {
  const data = await service.saveIntegration(req.params.key, req.body, req.user);
  return ok(res, data, "Integration saved successfully.");
}

export async function check(req, res) {
  const data = await service.checkIntegration(req.params.key, req.user);
  return ok(res, data, "Integration check completed.");
}

export async function syncNow(req, res) {
  const data = await service.triggerSync(req.params.key, req.body || {}, req.user);
  return created(res, data, "Synchronization completed.");
}

export async function disconnect(req, res) {
  const data = await service.disconnectIntegration(req.params.key, req.user);
  return ok(res, data, "Integration disconnected.");
}

export async function syncHistory(req, res) {
  const data = await service.listSyncHistory(req.user, req.query);
  return ok(res, data, "Sync history retrieved.");
}

export async function retrySync(req, res) {
  const data = await service.retrySyncRun(req.params.syncId, req.user);
  return created(res, data, "Sync retry completed.");
}

export async function logs(req, res) {
  const data = await service.listLogs(req.user, req.query);
  return ok(res, data, "Integration logs retrieved.");
}
