import mongoose from "mongoose";
import { ProjectBudget, FinanceInvoice, ProjectExpense } from "../models/finance.model.js";
import { Project } from "../../projects/models/project.model.js";
import { Client } from "../../clients/models/client.model.js";

function toObjectId(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
}

function actorName(user) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.name ||
    user?.email ||
    "Finance Admin"
  );
}

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function computeInvoiceTotals(lineItems = [], discountAmount = 0, taxPercent = 18, payments = []) {
  const cleanItems = (Array.isArray(lineItems) ? lineItems : []).map((it) => {
    const qty = Math.max(0, Number(it.quantity ?? 1));
    const rate = Math.max(0, Number(it.rate ?? 0));
    const amount = round2(it.amount !== undefined && it.rate === undefined ? Number(it.amount) : qty * rate);
    return {
      description: String(it.description || "Deliverable").trim(),
      quantity: qty,
      rate,
      amount,
    };
  });
  const subtotal = round2(cleanItems.reduce((s, i) => s + i.amount, 0));
  const disc = Math.min(subtotal, Math.max(0, Number(discountAmount || 0)));
  const taxable = Math.max(0, subtotal - disc);
  const taxPct = Math.max(0, Math.min(100, Number(taxPercent ?? 18)));
  const taxAmount = round2((taxable * taxPct) / 100);
  const totalAmount = round2(taxable + taxAmount);
  const paidAmount = round2((payments || []).reduce((s, p) => s + Number(p.amount || 0), 0));
  const balanceAmount = round2(Math.max(0, totalAmount - paidAmount));
  return { cleanItems, subtotal, discountAmount: disc, taxPercent: taxPct, taxAmount, totalAmount, paidAmount, balanceAmount };
}

function effectiveInvoiceStatus(inv) {
  if (inv.status === "CANCELLED" || inv.status === "DRAFT") return inv.status;
  const total = Number(inv.totalAmount || 0);
  const paid = Number(inv.paidAmount || 0);
  if (total > 0 && paid >= total) return "PAID";
  if (paid > 0 && paid < total) {
    const todayIso = new Date().toISOString().slice(0, 10);
    return inv.dueDate && String(inv.dueDate).slice(0, 10) < todayIso ? "OVERDUE" : "PARTIALLY_PAID";
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  if (inv.dueDate && String(inv.dueDate).slice(0, 10) < todayIso) return "OVERDUE";
  return inv.status || "SENT";
}

/* ============================================================
   FIN-001: OVERVIEW & COMMERCIAL REGISTER (BRD SECTION 44)
============================================================ */
export async function getFinanceOverview(organizationId) {
  const orgId = toObjectId(organizationId);
  const todayIso = new Date().toISOString().slice(0, 10);

  const [projects, budgets, invoices, expenses] = await Promise.all([
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName clientId clientName billingType contractValue budget actualCost status progress")
      .populate("clientId", "displayName legalName name")
      .sort({ updatedAt: -1 })
      .lean(),
    ProjectBudget.find({ organizationId: orgId }).lean(),
    FinanceInvoice.find({ organizationId: orgId }).lean(),
    ProjectExpense.find({ organizationId: orgId }).lean(),
  ]);

  const budgetByProject = new Map(budgets.map((b) => [String(b.projectId), b]));
  const invoicesByProject = new Map();
  const expensesByProject = new Map();

  for (const inv of invoices) {
    if (inv.status === "CANCELLED") continue;
    const pid = String(inv.projectId);
    const list = invoicesByProject.get(pid) || [];
    list.push(inv);
    invoicesByProject.set(pid, list);
  }

  for (const exp of expenses) {
    if (exp.approvalStatus === "REJECTED") continue;
    const pid = String(exp.projectId);
    const list = expensesByProject.get(pid) || [];
    list.push(exp);
    expensesByProject.set(pid, list);
  }

  let totalContractValue = 0;
  let totalApprovedCr = 0;
  let totalDiscounts = 0;
  let totalNetRevenue = 0;
  let totalDirectCost = 0;
  let totalSharedOverheads = 0;
  let totalInvoiced = 0;
  let totalReceived = 0;
  let totalOutstanding = 0;
  let totalOverdue = 0;

  const aging = { current: 0, days1_30: 0, days31_60: 0, days60Plus: 0 };
  const categorySpendMap = new Map();

  for (const exp of expenses) {
    if (exp.approvalStatus === "REJECTED") continue;
    categorySpendMap.set(exp.category, round2((categorySpendMap.get(exp.category) || 0) + Number(exp.amount || 0)));
  }

  for (const inv of invoices) {
    if (inv.status === "CANCELLED" || inv.status === "DRAFT") continue;
    const bal = round2(Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0)));
    if (bal <= 0) continue;
    if (!inv.dueDate || String(inv.dueDate).slice(0, 10) >= todayIso) {
      aging.current = round2(aging.current + bal);
    } else {
      const daysLate = Math.ceil(
        (new Date(todayIso).getTime() - new Date(String(inv.dueDate).slice(0, 10)).getTime()) / (24 * 3600 * 1000)
      );
      totalOverdue = round2(totalOverdue + bal);
      if (daysLate <= 30) aging.days1_30 = round2(aging.days1_30 + bal);
      else if (daysLate <= 60) aging.days31_60 = round2(aging.days31_60 + bal);
      else aging.days60Plus = round2(aging.days60Plus + bal);
    }
  }

  const projectRegister = projects.map((p) => {
    const pid = String(p._id);
    const b = budgetByProject.get(pid);
    const pInvs = invoicesByProject.get(pid) || [];
    const pExps = expensesByProject.get(pid) || [];

    const contractValue = Number(b?.contractValue ?? p.contractValue ?? p.budget ?? 0);
    const approvedCrValue = Number(b?.approvedCrValue ?? 0);
    const discounts = Number(b?.discounts ?? 0);
    const netRevenue = Math.max(0, round2(contractValue + approvedCrValue - discounts));

    const directExpenses = round2(
      pExps
        .filter((e) => e.category !== "SHARED_OVERHEAD")
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
    const overheadExpenses = round2(
      pExps
        .filter((e) => e.category === "SHARED_OVERHEAD")
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
    const directCost = directExpenses > 0 ? directExpenses : Number(p.actualCost || 0);
    const sharedOverheads = round2(Number(b?.sharedOverheadAllocation || 0) + overheadExpenses);

    const contributionMargin = round2(netRevenue - directCost);
    const marginPercent = netRevenue > 0 ? round2((contributionMargin / netRevenue) * 100) : 0;
    const fullyLoadedProfit = round2(contributionMargin - sharedOverheads);

    const invoiced = round2(
      pInvs.filter((i) => i.status !== "DRAFT").reduce((s, i) => s + Number(i.totalAmount || 0), 0)
    );
    const received = round2(pInvs.reduce((s, i) => s + Number(i.paidAmount || 0), 0));
    const outstanding = round2(Math.max(0, invoiced - received));

    totalContractValue = round2(totalContractValue + contractValue);
    totalApprovedCr = round2(totalApprovedCr + approvedCrValue);
    totalDiscounts = round2(totalDiscounts + discounts);
    totalNetRevenue = round2(totalNetRevenue + netRevenue);
    totalDirectCost = round2(totalDirectCost + directCost);
    totalSharedOverheads = round2(totalSharedOverheads + sharedOverheads);
    totalInvoiced = round2(totalInvoiced + invoiced);
    totalReceived = round2(totalReceived + received);
    totalOutstanding = round2(totalOutstanding + outstanding);

    const costingMode =
      b?.costingMode ||
      (String(p.billingType || "").toUpperCase() === "INTERNAL" ? "MODE_C_INTERNAL" : "MODE_A_FULL");

    return {
      projectId: pid,
      budgetId: b ? String(b._id) : null,
      code: p.projectCode || `PRJ-${pid.slice(-4).toUpperCase()}`,
      name: p.projectName || "Project",
      client:
        p.clientId?.displayName ||
        p.clientId?.legalName ||
        p.clientId?.name ||
        p.clientName ||
        "Internal / Direct",
      status: p.status || "ACTIVE",
      progress: Number(p.progress || 0),
      costingMode,
      billingModel: b?.billingModel || p.billingType || "FIXED_PRICE",
      contractValue,
      approvedCrValue,
      discounts,
      netRevenue,
      allocatedBudget: Number(b?.allocatedBudget || contractValue),
      directCost,
      sharedOverheads,
      contributionMargin,
      marginPercent,
      fullyLoadedProfit,
      invoiced,
      received,
      outstanding,
      invoiceCount: pInvs.length,
      expenseCount: pExps.length,
    };
  });

  const totalContributionMargin = round2(totalNetRevenue - totalDirectCost);
  const overallMarginPercent =
    totalNetRevenue > 0 ? round2((totalContributionMargin / totalNetRevenue) * 100) : 0;
  const totalFullyLoadedProfit = round2(totalContributionMargin - totalSharedOverheads);

  return {
    summary: {
      totalContractValue,
      totalApprovedCr,
      totalDiscounts,
      totalNetRevenue,
      totalDirectCost,
      totalSharedOverheads,
      totalContributionMargin,
      overallMarginPercent,
      totalFullyLoadedProfit,
      totalInvoiced,
      totalReceived,
      totalOutstanding,
      totalOverdue,
      invoiceCount: invoices.filter((i) => i.status !== "CANCELLED").length,
      pendingExpenseApprovals: expenses.filter((e) => e.approvalStatus === "PENDING").length,
    },
    receivablesAging: aging,
    costByCategory: Array.from(categorySpendMap.entries()).map(([category, amount]) => ({
      category,
      label: category.replace(/_/g, " "),
      amount,
    })),
    projectRegister,
  };
}

/* ============================================================
   FIN-002: PROJECT BUDGETS CRUD
============================================================ */
export async function listBudgets(organizationId) {
  const orgId = toObjectId(organizationId);
  const [budgets, projects, expenses] = await Promise.all([
    ProjectBudget.find({ organizationId: orgId })
      .populate("projectId", "projectCode projectName status progress contractValue")
      .sort({ updatedAt: -1 })
      .lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName contractValue budget status")
      .sort({ projectName: 1 })
      .lean(),
    ProjectExpense.find({ organizationId: orgId, approvalStatus: { $ne: "REJECTED" } })
      .select("projectId amount category")
      .lean(),
  ]);

  const spendByProject = new Map();
  for (const e of expenses) {
    const pid = String(e.projectId);
    spendByProject.set(pid, round2((spendByProject.get(pid) || 0) + Number(e.amount || 0)));
  }

  const items = budgets.map((b) => {
    const pid = String(b.projectId?._id || b.projectId);
    const actualSpend = spendByProject.get(pid) || 0;
    const allocated = Number(b.allocatedBudget || 0);
    const netRev = round2(Number(b.contractValue || 0) + Number(b.approvedCrValue || 0) - Number(b.discounts || 0));
    const burnPct = allocated > 0 ? round2((actualSpend / allocated) * 100) : 0;
    return { ...b, actualSpend, netRevenue: netRev, burnPct };
  });

  return {
    items,
    projects,
    summary: {
      configuredCount: items.length,
      totalContract: round2(items.reduce((s, x) => s + Number(x.contractValue || 0), 0)),
      totalAllocated: round2(items.reduce((s, x) => s + Number(x.allocatedBudget || 0), 0)),
      totalActualSpend: round2(items.reduce((s, x) => s + Number(x.actualSpend || 0), 0)),
    },
  };
}

export async function upsertBudget(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  const projectId = toObjectId(payload?.projectId);
  if (!projectId) {
    const err = new Error("Valid projectId is required");
    err.statusCode = 400;
    throw err;
  }

  const allocated =
    payload.allocatedBudget !== undefined
      ? Number(payload.allocatedBudget)
      : round2(
          Number(payload.laborBudget || 0) +
            Number(payload.cloudInfraBudget || 0) +
            Number(payload.thirdPartyApiBudget || 0) +
            Number(payload.otherDirectBudget || 0)
        );

  let doc = await ProjectBudget.findOne({ organizationId: orgId, projectId });
  const isNew = !doc;
  if (!doc) {
    doc = new ProjectBudget({ organizationId: orgId, projectId, createdBy: user?._id || null });
  }

  const fields = [
    "costingMode",
    "billingModel",
    "currency",
    "contractValue",
    "approvedCrValue",
    "discounts",
    "taxPercent",
    "laborBudget",
    "cloudInfraBudget",
    "thirdPartyApiBudget",
    "otherDirectBudget",
    "sharedOverheadAllocation",
    "status",
    "notes",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) doc[f] = payload[f];
  }
  doc.allocatedBudget = allocated > 0 ? allocated : Number(doc.contractValue || 0);
  doc.updatedBy = user?._id || null;
  doc.auditLog.unshift({
    action: isNew ? "BUDGET_CREATED" : "BUDGET_UPDATED",
    byName: actorName(user),
    details: `Contract ₹${doc.contractValue} | Allocated ₹${doc.allocatedBudget} (${doc.costingMode})`,
  });
  await doc.save();

  // Also keep Project.contractValue synced cleanly if positive
  if (Number(doc.contractValue) > 0) {
    await Project.updateOne(
      { _id: projectId, organizationId: orgId },
      { $set: { contractValue: doc.contractValue } }
    ).catch(() => {});
  }

  return ProjectBudget.findById(doc._id)
    .populate("projectId", "projectCode projectName status progress")
    .lean();
}

export async function deleteBudget(organizationId, budgetId) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(budgetId);
  const deleted = await ProjectBudget.findOneAndDelete({ _id: id, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Budget record not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(id) };
}

/* ============================================================
   FIN-003: INVOICES & PAYMENT RECEIPTS
============================================================ */
export async function listInvoices(organizationId, query = {}) {
  const orgId = toObjectId(organizationId);
  const filter = { organizationId: orgId };
  if (query.projectId && query.projectId !== "ALL") {
    const pid = toObjectId(query.projectId);
    if (pid) filter.projectId = pid;
  }
  if (query.status && query.status !== "ALL") filter.status = String(query.status).toUpperCase();
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ invoiceNumber: rx }, { clientName: rx }, { notes: rx }];
  }

  const [rawInvoices, projects, clients] = await Promise.all([
    FinanceInvoice.find(filter)
      .populate("projectId", "projectCode projectName")
      .populate("clientId", "displayName legalName name")
      .sort({ issueDate: -1, createdAt: -1 })
      .lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName clientId clientName")
      .sort({ projectName: 1 })
      .lean(),
    Client.find({ organizationId: orgId })
      .select("_id displayName legalName name")
      .sort({ displayName: 1 })
      .limit(100)
      .lean(),
  ]);

  const items = rawInvoices.map((inv) => ({
    ...inv,
    effectiveStatus: effectiveInvoiceStatus(inv),
  }));

  const active = items.filter((i) => i.status !== "CANCELLED");
  const totalInvoiced = round2(active.reduce((s, i) => s + Number(i.totalAmount || 0), 0));
  const totalCollected = round2(active.reduce((s, i) => s + Number(i.paidAmount || 0), 0));
  const totalOutstanding = round2(active.reduce((s, i) => s + Number(i.balanceAmount || 0), 0));
  const overdueAmount = round2(
    active
      .filter((i) => i.effectiveStatus === "OVERDUE")
      .reduce((s, i) => s + Number(i.balanceAmount || 0), 0)
  );

  return {
    items,
    projects,
    clients,
    summary: {
      totalInvoices: active.length,
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      overdueAmount,
      paidCount: active.filter((i) => i.effectiveStatus === "PAID").length,
      overdueCount: active.filter((i) => i.effectiveStatus === "OVERDUE").length,
    },
  };
}

export async function createInvoice(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  const projectId = toObjectId(payload?.projectId);
  if (!projectId) {
    const err = new Error("Project is required for invoice");
    err.statusCode = 400;
    throw err;
  }

  const project = await Project.findOne({ _id: projectId, organizationId: orgId })
    .populate("clientId", "displayName legalName name")
    .lean();
  if (!project) {
    const err = new Error("Project not found");
    err.statusCode = 404;
    throw err;
  }

  const year = new Date().getFullYear();
  const count = await FinanceInvoice.countDocuments({ organizationId: orgId });
  const invoiceNumber =
    String(payload.invoiceNumber || "").trim().toUpperCase() ||
    `INV-${year}-${String(count + 1).padStart(4, "0")}`;

  const clientId = toObjectId(payload.clientId) || project.clientId?._id || null;
  let clientName = String(payload.clientName || "").trim();
  if (!clientName) {
    clientName =
      project.clientId?.displayName ||
      project.clientId?.legalName ||
      project.clientName ||
      "Client";
  }

  const totals = computeInvoiceTotals(
    payload.lineItems?.length
      ? payload.lineItems
      : [{ description: `${project.projectName} Milestone Billing`, quantity: 1, rate: Number(payload.amount || 0) }],
    payload.discountAmount,
    payload.taxPercent,
    []
  );

  const issueDate = String(payload.issueDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const defaultDue = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const dueDate = String(payload.dueDate || defaultDue).slice(0, 10);

  const doc = await FinanceInvoice.create({
    organizationId: orgId,
    invoiceNumber,
    projectId,
    clientId,
    clientName,
    milestoneId: toObjectId(payload.milestoneId),
    billingType: payload.billingType || "MILESTONE",
    issueDate,
    dueDate,
    currency: payload.currency || "INR",
    lineItems: totals.cleanItems,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    taxPercent: totals.taxPercent,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    paidAmount: 0,
    balanceAmount: totals.totalAmount,
    status: payload.status || "SENT",
    notes: String(payload.notes || "").trim(),
    createdBy: user?._id || null,
    updatedBy: user?._id || null,
    auditLog: [
      {
        action: "INVOICE_CREATED",
        byName: actorName(user),
        details: `Created ${invoiceNumber} for ₹${totals.totalAmount.toLocaleString("en-IN")}`,
      },
    ],
  });

  return FinanceInvoice.findById(doc._id)
    .populate("projectId", "projectCode projectName")
    .lean();
}

export async function updateInvoice(organizationId, invoiceId, payload, user) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(invoiceId);
  const inv = await FinanceInvoice.findOne({ _id: id, organizationId: orgId });
  if (!inv) {
    const err = new Error("Invoice not found");
    err.statusCode = 404;
    throw err;
  }

  if (payload.status) inv.status = payload.status;
  if (payload.issueDate) inv.issueDate = String(payload.issueDate).slice(0, 10);
  if (payload.dueDate) inv.dueDate = String(payload.dueDate).slice(0, 10);
  if (payload.billingType) inv.billingType = payload.billingType;
  if (payload.notes !== undefined) inv.notes = String(payload.notes).trim();
  if (payload.clientName !== undefined) inv.clientName = String(payload.clientName).trim();

  if (payload.lineItems || payload.discountAmount !== undefined || payload.taxPercent !== undefined) {
    const totals = computeInvoiceTotals(
      payload.lineItems || inv.lineItems,
      payload.discountAmount ?? inv.discountAmount,
      payload.taxPercent ?? inv.taxPercent,
      inv.payments
    );
    inv.lineItems = totals.cleanItems;
    inv.subtotal = totals.subtotal;
    inv.discountAmount = totals.discountAmount;
    inv.taxPercent = totals.taxPercent;
    inv.taxAmount = totals.taxAmount;
    inv.totalAmount = totals.totalAmount;
    inv.paidAmount = totals.paidAmount;
    inv.balanceAmount = totals.balanceAmount;
  }

  inv.updatedBy = user?._id || null;
  inv.auditLog.unshift({
    action: "INVOICE_UPDATED",
    byName: actorName(user),
    details: `Updated invoice (Status: ${inv.status}, Total: ₹${inv.totalAmount})`,
  });
  await inv.save();
  return FinanceInvoice.findById(inv._id).populate("projectId", "projectCode projectName").lean();
}

export async function recordInvoicePayment(organizationId, invoiceId, payload, user) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(invoiceId);
  const inv = await FinanceInvoice.findOne({ _id: id, organizationId: orgId });
  if (!inv) {
    const err = new Error("Invoice not found");
    err.statusCode = 404;
    throw err;
  }

  const amount = round2(Number(payload?.amount || 0));
  if (amount <= 0) {
    const err = new Error("Payment amount must be greater than zero");
    err.statusCode = 400;
    throw err;
  }

  inv.payments.push({
    date: String(payload.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    amount,
    mode: payload.mode || "NEFT",
    referenceNo: String(payload.referenceNo || "").trim(),
    notes: String(payload.notes || "").trim(),
    recordedBy: actorName(user),
  });

  const paidAmount = round2(inv.payments.reduce((s, p) => s + Number(p.amount || 0), 0));
  inv.paidAmount = paidAmount;
  inv.balanceAmount = round2(Math.max(0, Number(inv.totalAmount || 0) - paidAmount));
  inv.status = inv.balanceAmount <= 0 ? "PAID" : "PARTIALLY_PAID";
  inv.updatedBy = user?._id || null;
  inv.auditLog.unshift({
    action: "PAYMENT_RECORDED",
    byName: actorName(user),
    details: `Received ₹${amount.toLocaleString("en-IN")} via ${payload.mode || "NEFT"} (Ref: ${payload.referenceNo || "N/A"})`,
  });

  await inv.save();
  return FinanceInvoice.findById(inv._id).populate("projectId", "projectCode projectName").lean();
}

export async function deleteInvoice(organizationId, invoiceId) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(invoiceId);
  const deleted = await FinanceInvoice.findOneAndDelete({ _id: id, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Invoice not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(id) };
}

/* ============================================================
   FIN-004: DIRECT COSTS & EXPENSE LEDGER
============================================================ */
export async function listExpenses(organizationId, query = {}) {
  const orgId = toObjectId(organizationId);
  const filter = { organizationId: orgId };
  if (query.projectId && query.projectId !== "ALL") {
    const pid = toObjectId(query.projectId);
    if (pid) filter.projectId = pid;
  }
  if (query.category && query.category !== "ALL") filter.category = String(query.category).toUpperCase();
  if (query.approvalStatus && query.approvalStatus !== "ALL") {
    filter.approvalStatus = String(query.approvalStatus).toUpperCase();
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ expenseCode: rx }, { description: rx }, { vendorName: rx }, { invoiceRef: rx }];
  }

  const [items, projects] = await Promise.all([
    ProjectExpense.find(filter)
      .populate("projectId", "projectCode projectName")
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName")
      .sort({ projectName: 1 })
      .lean(),
  ]);

  const nonRejected = items.filter((e) => e.approvalStatus !== "REJECTED");
  return {
    items,
    projects,
    summary: {
      totalCount: items.length,
      totalSpend: round2(nonRejected.reduce((s, e) => s + Number(e.amount || 0), 0)),
      approvedSpend: round2(
        items
          .filter((e) => ["APPROVED", "REIMBURSED"].includes(e.approvalStatus))
          .reduce((s, e) => s + Number(e.amount || 0), 0)
      ),
      pendingCount: items.filter((e) => e.approvalStatus === "PENDING").length,
      billableSpend: round2(
        nonRejected.filter((e) => e.billableToClient).reduce((s, e) => s + Number(e.amount || 0), 0)
      ),
    },
  };
}

export async function createExpense(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  const projectId = toObjectId(payload?.projectId);
  if (!projectId || !payload?.description) {
    const err = new Error("Project and description are required");
    err.statusCode = 400;
    throw err;
  }

  const year = new Date().getFullYear();
  const count = await ProjectExpense.countDocuments({ organizationId: orgId });
  const expenseCode =
    String(payload.expenseCode || "").trim().toUpperCase() ||
    `EXP-${year}-${String(count + 1).padStart(4, "0")}`;

  const doc = await ProjectExpense.create({
    organizationId: orgId,
    expenseCode,
    projectId,
    category: payload.category || "CLOUD_INFRA",
    vendorName: String(payload.vendorName || "").trim(),
    description: String(payload.description).trim(),
    expenseDate: String(payload.expenseDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    amount: round2(Number(payload.amount || 0)),
    currency: payload.currency || "INR",
    billableToClient: Boolean(payload.billableToClient),
    invoiceRef: String(payload.invoiceRef || "").trim(),
    approvalStatus: payload.approvalStatus || "PENDING",
    submittedByName: actorName(user),
    notes: String(payload.notes || "").trim(),
    createdBy: user?._id || null,
    auditLog: [
      {
        action: "EXPENSE_LOGGED",
        byName: actorName(user),
        details: `Logged ₹${Number(payload.amount || 0).toLocaleString("en-IN")} (${payload.category || "CLOUD_INFRA"})`,
      },
    ],
  });

  return ProjectExpense.findById(doc._id).populate("projectId", "projectCode projectName").lean();
}

export async function decideExpense(organizationId, expenseId, decision, notes, user) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(expenseId);
  const exp = await ProjectExpense.findOne({ _id: id, organizationId: orgId });
  if (!exp) {
    const err = new Error("Expense not found");
    err.statusCode = 404;
    throw err;
  }

  const map = {
    APPROVE: "APPROVED",
    REJECT: "REJECTED",
    REIMBURSE: "REIMBURSED",
  };
  const nextStatus = map[String(decision || "").toUpperCase()];
  if (!nextStatus) {
    const err = new Error("Decision must be APPROVE, REJECT, or REIMBURSE");
    err.statusCode = 400;
    throw err;
  }

  exp.approvalStatus = nextStatus;
  exp.approvedByName = actorName(user);
  if (notes) exp.notes = String(notes).trim();
  exp.auditLog.unshift({
    action: `EXPENSE_${nextStatus}`,
    byName: actorName(user),
    details: notes || `Marked as ${nextStatus}`,
  });
  await exp.save();
  return ProjectExpense.findById(exp._id).populate("projectId", "projectCode projectName").lean();
}

export async function deleteExpense(organizationId, expenseId) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(expenseId);
  const deleted = await ProjectExpense.findOneAndDelete({ _id: id, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Expense not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(id) };
}
