import * as svc from "../services/workbench.service.js";

export async function pmDashboard(req, res) {
  const data = await svc.getPmDashboard({ user: req.user, query: req.query });
  res.json({ success: true, data });
}

export async function teamLeadDashboard(req, res) {
  const data = await svc.getTeamLeadDashboard({ user: req.user, query: req.query });
  res.json({ success: true, data });
}

export async function myWorkDashboard(req, res) {
  const data = await svc.getMyWorkDashboard({ user: req.user, query: req.query });
  res.json({ success: true, data });
}

export async function portfolioDashboard(req, res) {
  const data = await svc.getPortfolioDashboard({ user: req.user, query: req.query });
  res.json({ success: true, data });
}
