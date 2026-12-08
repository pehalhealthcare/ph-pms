import * as svc from "../services/issue.service.js";

function orgIdOf(req) {
  return req.organizationId || req.user?.organizationId;
}

export async function list(req, res) {
  const data = await svc.listIssues(orgIdOf(req), req.query);
  res.json({ success: true, data });
}

export async function get(req, res) {
  const data = await svc.getIssueById(orgIdOf(req), req.params.id);
  res.json({ success: true, data });
}

export async function create(req, res) {
  const data = await svc.createIssue(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Issue logged", data });
}

export async function update(req, res) {
  const data = await svc.updateIssue(orgIdOf(req), req.params.id, req.body, req.user);
  res.json({ success: true, message: "Issue updated", data });
}

export async function resolve(req, res) {
  const data = await svc.resolveIssue(orgIdOf(req), req.params.id, req.body, req.user);
  res.json({ success: true, message: "Issue resolved", data });
}

export async function remove(req, res) {
  const data = await svc.deleteIssue(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Issue deleted", data });
}
