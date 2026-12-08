import * as svc from "../services/deployment.service.js";

function orgIdOf(req) {
  return req.organizationId || req.user?.organizationId;
}

export async function list(req, res) {
  const data = await svc.listDeployments(orgIdOf(req), req.query);
  res.json({ success: true, data });
}

export async function create(req, res) {
  const data = await svc.createDeployment(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Release created", data });
}

export async function update(req, res) {
  const data = await svc.updateDeployment(orgIdOf(req), req.params.id, req.body, req.user);
  res.json({ success: true, message: "Release updated", data });
}

export async function transition(req, res) {
  const data = await svc.transitionDeployment(
    orgIdOf(req),
    req.params.id,
    req.body?.action,
    req.body?.notes,
    req.user
  );
  res.json({ success: true, message: "Release status updated", data });
}

export async function updateEnvironment(req, res) {
  const data = await svc.updateEnvironment(orgIdOf(req), req.params.envId, req.body);
  res.json({ success: true, message: "Environment updated", data });
}

export async function remove(req, res) {
  const data = await svc.deleteDeployment(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Release deleted", data });
}
