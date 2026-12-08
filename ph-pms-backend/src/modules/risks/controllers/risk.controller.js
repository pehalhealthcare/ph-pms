import * as svc from "../services/risk.service.js";

function orgIdOf(req) {
  return req.organizationId || req.user?.organizationId;
}

export async function list(req, res) {
  const data = await svc.listRisks(orgIdOf(req), req.query);
  res.json({ success: true, data });
}

export async function get(req, res) {
  const data = await svc.getRiskById(orgIdOf(req), req.params.id);
  res.json({ success: true, data });
}

export async function create(req, res) {
  const data = await svc.createRisk(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Risk logged", data });
}

export async function update(req, res) {
  const data = await svc.updateRisk(orgIdOf(req), req.params.id, req.body, req.user);
  res.json({ success: true, message: "Risk updated", data });
}

export async function escalate(req, res) {
  const data = await svc.escalateRiskToIssue(orgIdOf(req), req.params.id, req.user);
  res.status(201).json({ success: true, message: "Risk escalated to Issue", data });
}

export async function remove(req, res) {
  const data = await svc.deleteRisk(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Risk deleted", data });
}
