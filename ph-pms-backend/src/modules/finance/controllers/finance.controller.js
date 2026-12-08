import * as svc from "../services/finance.service.js";
import { resolveRoleCode, sanitizeFinanceOverviewForRole } from "../../../config/rbac-policy.js";

function orgIdOf(req) {
  return req.organizationId || req.user?.organizationId;
}

export async function overview(req, res) {
  const raw = await svc.getFinanceOverview(orgIdOf(req));
  const roleCode = req.roleCode || resolveRoleCode(req.user);
  const data = sanitizeFinanceOverviewForRole(raw, roleCode);
  res.json({ success: true, data });
}

/* Budgets */
export async function listBudgets(req, res) {
  const data = await svc.listBudgets(orgIdOf(req));
  res.json({ success: true, data });
}

export async function upsertBudget(req, res) {
  const data = await svc.upsertBudget(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Project budget saved", data });
}

export async function deleteBudget(req, res) {
  const data = await svc.deleteBudget(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Budget deleted", data });
}

/* Invoices */
export async function listInvoices(req, res) {
  const data = await svc.listInvoices(orgIdOf(req), req.query);
  res.json({ success: true, data });
}

export async function createInvoice(req, res) {
  const data = await svc.createInvoice(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Invoice created", data });
}

export async function updateInvoice(req, res) {
  const data = await svc.updateInvoice(orgIdOf(req), req.params.id, req.body, req.user);
  res.json({ success: true, message: "Invoice updated", data });
}

export async function recordPayment(req, res) {
  const data = await svc.recordInvoicePayment(orgIdOf(req), req.params.id, req.body, req.user);
  res.status(201).json({ success: true, message: "Payment recorded", data });
}

export async function deleteInvoice(req, res) {
  const data = await svc.deleteInvoice(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Invoice deleted", data });
}

/* Expenses */
export async function listExpenses(req, res) {
  const data = await svc.listExpenses(orgIdOf(req), req.query);
  res.json({ success: true, data });
}

export async function createExpense(req, res) {
  const data = await svc.createExpense(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Expense logged", data });
}

export async function decideExpense(req, res) {
  const data = await svc.decideExpense(
    orgIdOf(req),
    req.params.id,
    req.body?.decision,
    req.body?.notes,
    req.user
  );
  res.json({ success: true, message: "Expense status updated", data });
}

export async function deleteExpense(req, res) {
  const data = await svc.deleteExpense(orgIdOf(req), req.params.id);
  res.json({ success: true, message: "Expense deleted", data });
}
