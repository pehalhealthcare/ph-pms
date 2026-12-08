import * as service from "../services/notification.service.js";
import { ok, created } from "../../../utils/api-response.js";

export const summary = async (req, res) =>
  ok(res, await service.getSummary(req.user), "Notification summary retrieved.");

export const list = async (req, res) => {
  const filters = { ...req.query };
  delete filters.page;
  delete filters.limit;
  const r = await service.list(filters, req.query, req.user);
  return ok(res, r.data, "Success", 200, r.meta);
};

export const get = async (req, res) =>
  ok(res, await service.get(req.params.id, req.user));

export const create = async (req, res) =>
  created(res, await service.create(req.body, req.user), "Notification created.");

export const update = async (req, res) =>
  ok(res, await service.update(req.params.id, req.body, req.user));

export const markRead = async (req, res) =>
  ok(res, await service.markRead(req.params.id, req.body?.read !== false, req.user));

export const markAllRead = async (req, res) =>
  ok(res, await service.markAllRead(req.user), "All notifications marked as read.");

export const performAction = async (req, res) =>
  ok(
    res,
    await service.performAction(req.params.id, req.body?.action, req.body?.comments, req.user),
    "Notification action recorded."
  );

export const addComment = async (req, res) =>
  created(res, await service.addComment(req.params.id, req.body?.text, req.user), "Comment added.");

export const remove = async (req, res) =>
  ok(res, await service.remove(req.params.id, req.user), "Deleted");

export const getPreferences = async (req, res) =>
  ok(res, await service.getPreferences(req.user));

export const updatePreferences = async (req, res) =>
  ok(res, await service.updatePreferences(req.body, req.user), "Preferences saved.");

export const sendTest = async (req, res) =>
  created(res, await service.sendTestNotification(req.body || {}, req.user), "Test notification dispatched.");

export const listTemplates = async (req, res) =>
  ok(res, await service.listTemplates(req.user, req.query));

export const createTemplate = async (req, res) =>
  created(res, await service.createTemplate(req.body, req.user), "Template created.");

export const updateTemplate = async (req, res) =>
  ok(res, await service.updateTemplate(req.params.templateId, req.body, req.user), "Template updated.");

export const deleteTemplate = async (req, res) =>
  ok(res, await service.deleteTemplate(req.params.templateId, req.user), "Template deleted.");
