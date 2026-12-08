import mongoose from "mongoose";
import { Project } from "../../projects/models/project.model.js";
import { Client } from "../../clients/models/client.model.js";
import { Milestone } from "../../milestones/models/milestone.model.js";
import { Task } from "../../tasks/models/task.model.js";
import { Employee } from "../../employees/models/employee.model.js";
import { Allocation } from "../../allocations/models/allocation.model.js";
import { Timesheet } from "../../timesheets/models/timesheet.model.js";
import { Bug } from "../../bugs/models/bug.model.js";
import { TestCase } from "../../test-cases/models/testCase.model.js";
import { TestRun } from "../../test-runs/models/testRun.model.js";
import { DocumentRecord } from "../../documents/models/document.model.js";
import {
  SavedReportView,
  ScheduledReport,
  ReportExportLog,
} from "../models/report.model.js";

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

function actorName(user) {
  return (
    user?.name ||
    user?.displayName ||
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "User"
  );
}

function orgScope(user) {
  const organizationId = user?.organizationId;
  const userId = user?._id ?? user?.id;
  if (!organizationId || !isValidId(organizationId)) {
    const err = new Error("Organization context required.");
    err.statusCode = 403;
    throw err;
  }
  return { organizationId, userId };
}

function buildDateFilter(fromDate, toDate, field = "createdAt") {
  const cond = {};
  if (fromDate) {
    const d = new Date(fromDate);
    if (!Number.isNaN(d.getTime())) cond.$gte = d;
  }
  if (toDate) {
    const d = new Date(toDate);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(23, 59, 59, 999);
      cond.$lte = d;
    }
  }
  return Object.keys(cond).length > 0 ? { [field]: cond } : {};
}

/* ==================== RPT-001: REPORT CENTER OVERVIEW ==================== */

export async function getOverview(user) {
  const { organizationId } = orgScope(user);

  const [
    projectsCount,
    clientsCount,
    milestonesCount,
    tasksCount,
    employeesCount,
    timesheetsCount,
    bugsCount,
    testCasesCount,
    docsCount,
    savedViews,
    schedules,
    recentExports,
  ] = await Promise.all([
    Project.countDocuments({ organizationId }),
    Client.countDocuments({ organizationId }),
    Milestone.countDocuments({ organizationId }),
    Task.countDocuments({ organizationId }),
    Employee.countDocuments({ organizationId }),
    Timesheet.countDocuments({ organizationId }),
    Bug.countDocuments({ organizationId }),
    TestCase.countDocuments({ organizationId }),
    DocumentRecord.countDocuments({ organizationId, archivedAt: null }),
    SavedReportView.find({ organizationId }).sort({ isFavorite: -1, updatedAt: -1 }).limit(10).lean(),
    ScheduledReport.find({ organizationId }).sort({ createdAt: -1 }).limit(10).lean(),
    ReportExportLog.find({ organizationId }).sort({ exportedAt: -1 }).limit(10).lean(),
  ]);

  return {
    counts: {
      projects: projectsCount,
      clients: clientsCount,
      milestones: milestonesCount,
      tasks: tasksCount,
      resources: employeesCount,
      timesheets: timesheetsCount,
      bugs: bugsCount,
      testCases: testCasesCount,
      documents: docsCount,
      savedViews: savedViews.length,
      activeSchedules: schedules.filter((s) => s.enabled).length,
      recentExports: recentExports.length,
    },
    savedViews,
    schedules,
    recentExports,
  };
}

/* ==================== RPT-002: PROJECT PERFORMANCE REPORT ==================== */

export async function getProjectPerformance(user, query = {}) {
  const { organizationId } = orgScope(user);
  const projFilter = { organizationId };
  if (isValidId(query.clientId)) projFilter.clientId = query.clientId;
  if (isValidId(query.projectId)) projFilter._id = query.projectId;
  if (query.status && query.status !== "ALL") projFilter.status = query.status;

  const projects = await Project.find(projFilter)
    .populate("clientId", "name companyName clientName")
    .sort({ createdAt: -1 })
    .lean();

  const projectIds = projects.map((p) => p._id);

  const [tasks, milestones] = await Promise.all([
    Task.find({
      organizationId,
      ...(projectIds.length > 0 ? { projectId: { $in: projectIds } } : {}),
      ...buildDateFilter(query.fromDate, query.toDate, "createdAt"),
    })
      .select("projectId status priority title dueDate")
      .lean(),
    Milestone.find({
      organizationId,
      ...(projectIds.length > 0 ? { projectId: { $in: projectIds } } : {}),
    })
      .select("projectId title name status progress dueDate targetDate endDate")
      .lean(),
  ]);

  const tasksByProj = {};
  const taskStatusCounts = { completed: 0, inProgress: 0, pending: 0 };
  for (const t of tasks) {
    const pid = String(t.projectId || "");
    if (!tasksByProj[pid]) tasksByProj[pid] = { total: 0, done: 0, inProgress: 0, pending: 0 };
    tasksByProj[pid].total++;
    const st = String(t.status || "").toUpperCase();
    if (["DONE", "COMPLETED", "CLOSED"].includes(st)) {
      tasksByProj[pid].done++;
      taskStatusCounts.completed++;
    } else if (["IN_PROGRESS", "REVIEW", "TESTING", "QA"].includes(st)) {
      tasksByProj[pid].inProgress++;
      taskStatusCounts.inProgress++;
    } else {
      tasksByProj[pid].pending++;
      taskStatusCounts.pending++;
    }
  }

  const msByProj = {};
  let msCompletedOnTime = 0;
  let msTotal = milestones.length;
  const now = new Date();

  const milestoneRows = milestones.map((m) => {
    const pid = String(m.projectId || "");
    if (!msByProj[pid]) msByProj[pid] = { total: 0, completed: 0 };
    msByProj[pid].total++;
    const st = String(m.status || "").toUpperCase();
    const isDone = ["COMPLETED", "APPROVED", "DONE"].includes(st);
    if (isDone) {
      msByProj[pid].completed++;
      msCompletedOnTime++;
    }
    const due = m.dueDate || m.targetDate || m.endDate || null;
    const isOverdue = Boolean(due && !isDone && new Date(due) < now);
    const proj = projects.find((p) => String(p._id) === pid);
    return {
      _id: m._id,
      projectName: proj?.projectName || proj?.name || "—",
      title: m.title || m.name || "Milestone",
      status: m.status || "PENDING",
      progress: Number(m.progress) || (isDone ? 100 : 0),
      dueDate: due,
      isOverdue,
    };
  });

  let onTrack = 0;
  let atRisk = 0;
  let delayed = 0;
  let totalBudget = 0;
  let totalActualCost = 0;

  const projectRows = projects.map((p) => {
    const pid = String(p._id);
    const tStat = tasksByProj[pid] || { total: 0, done: 0, inProgress: 0, pending: 0 };
    const mStat = msByProj[pid] || { total: 0, completed: 0 };
    const computedProgress =
      tStat.total > 0
        ? Math.round((tStat.done / tStat.total) * 100)
        : Number(p.progress || p.completionPercentage || 0);

    const endDt = p.endDate || p.targetEndDate || null;
    const isPastDue = Boolean(endDt && new Date(endDt) < now && computedProgress < 100);
    const rawHealth = String(p.health || p.healthStatus || "").toUpperCase();

    let health = "ON_TRACK";
    if (rawHealth.includes("DELAY") || rawHealth === "RED" || rawHealth === "CRITICAL" || isPastDue) {
      health = "DELAYED";
      delayed++;
    } else if (rawHealth.includes("RISK") || rawHealth === "AMBER" || rawHealth === "YELLOW") {
      health = "AT_RISK";
      atRisk++;
    } else {
      onTrack++;
    }

    const budget = Number(p.budget || p.estimatedBudget || p.contractValue || 0);
    const actual = Number(p.actualCost || p.spentAmount || 0);
    totalBudget += budget;
    totalActualCost += actual;

    const clientName =
      typeof p.clientId === "object" && p.clientId
        ? p.clientId.companyName || p.clientId.clientName || p.clientId.name
        : p.clientName || "Internal";

    return {
      _id: p._id,
      projectCode: p.projectCode || p.code || "",
      projectName: p.projectName || p.name || "Project",
      clientName,
      status: p.status || "ACTIVE",
      health,
      progress: computedProgress,
      totalTasks: tStat.total,
      doneTasks: tStat.done,
      totalMilestones: mStat.total,
      doneMilestones: mStat.completed,
      startDate: p.startDate || p.createdAt,
      endDate: endDt,
      budget,
      actualCost: actual,
    };
  });

  const avgProgress =
    projectRows.length > 0
      ? Math.round(projectRows.reduce((s, r) => s + r.progress, 0) / projectRows.length)
      : 0;
  const milestonesOnTimePct = msTotal > 0 ? Math.round((msCompletedOnTime / msTotal) * 100) : 0;
  const budgetUtilizationPct = totalBudget > 0 ? Math.round((totalActualCost / totalBudget) * 100) : 0;

  const insights = [];
  if (projects.length > 0) {
    insights.push(`${Math.round((onTrack / projects.length) * 100)}% of active projects (${onTrack}/${projects.length}) are currently On Track.`);
  }
  if (delayed > 0) {
    insights.push(`${delayed} project(s) are flagged Delayed — review milestone blockers and task backlog.`);
  }
  if (atRisk > 0) {
    insights.push(`${atRisk} project(s) are At Risk and may benefit from resource rebalancing.`);
  }

  return {
    kpis: {
      totalProjects: projectRows.length,
      onTrack,
      atRisk,
      delayed,
      avgProgress,
      milestonesOnTimePct,
      totalTasks: tasks.length,
      completedTasks: taskStatusCounts.completed,
      totalBudget,
      totalActualCost,
      budgetUtilizationPct,
    },
    taskStatusCounts,
    projectRows,
    milestoneRows: milestoneRows.slice(0, 30),
    insights,
  };
}

/* ==================== RPT-003: RESOURCE UTILIZATION REPORT ==================== */

export async function getResourceUtilization(user, query = {}) {
  const { organizationId } = orgScope(user);
  const empFilter = { organizationId };
  if (query.department && query.department !== "ALL") {
    empFilter.departmentName = query.department;
  }

  const [employees, allocations, timesheets] = await Promise.all([
    Employee.find(empFilter)
      .populate("departmentId", "name")
      .populate("designationId", "name title")
      .lean(),
    Allocation.find({
      organizationId,
      status: { $nin: ["COMPLETED", "CANCELLED", "ENDED"] },
      ...(isValidId(query.projectId) ? { projectId: query.projectId } : {}),
    })
      .populate("projectId", "projectName name")
      .lean(),
    Timesheet.find({ organizationId }).lean(),
  ]);

  const allocByEmp = {};
  const projSummaryMap = {};

  for (const al of allocations) {
    const eid = String(al.employeeId || al.resourceId || "");
    const pct = Number(al.allocationPercentage ?? al.allocationPercent ?? al.percentage ?? 0);
    if (eid) {
      allocByEmp[eid] = (allocByEmp[eid] || 0) + pct;
    }
    const pid = String(al.projectId?._id || al.projectId || "");
    if (pid) {
      if (!projSummaryMap[pid]) {
        projSummaryMap[pid] = {
          projectId: pid,
          projectName: al.projectId?.projectName || al.projectId?.name || al.projectName || "Project",
          resourceCount: 0,
          totalPct: 0,
        };
      }
      projSummaryMap[pid].resourceCount += 1;
      projSummaryMap[pid].totalPct += pct;
    }
  }

  // Billable hours per employee from timesheets
  const hoursByEmp = {};
  for (const ts of timesheets) {
    const eid = String(ts.employeeId || ts.userId || "");
    if (!eid) continue;
    if (!hoursByEmp[eid]) hoursByEmp[eid] = { total: 0, billable: 0 };
    for (const e of ts.entries || []) {
      const h = Number(e.hours || 0);
      hoursByEmp[eid].total += h;
      if (e.billable !== false) hoursByEmp[eid].billable += h;
    }
  }

  const deptMap = {};
  let activeCount = 0;
  let overUtilized = 0;
  let optimal = 0;
  let underUtilized = 0;
  let bench = 0;

  const resourceRows = employees.map((emp) => {
    const eid = String(emp._id);
    const name = emp.displayName || `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.email || "Employee";
    const dept =
      (typeof emp.departmentId === "object" && emp.departmentId?.name) ||
      emp.departmentName ||
      "General";
    const role =
      (typeof emp.designationId === "object" && (emp.designationId?.title || emp.designationId?.name)) ||
      emp.designationName ||
      emp.role ||
      "Team Member";

    const allocPct = Math.round(allocByEmp[eid] || 0);
    const hrs = hoursByEmp[eid] || { total: 0, billable: 0 };
    const billablePct = hrs.total > 0 ? Math.round((hrs.billable / hrs.total) * 100) : 0;

    if (String(emp.status || "ACTIVE").toUpperCase() === "ACTIVE") activeCount++;

    let utilStatus = "OPTIMAL";
    if (allocPct === 0) {
      utilStatus = "BENCH";
      bench++;
      underUtilized++;
    } else if (allocPct > 100) {
      utilStatus = "OVER_UTILIZED";
      overUtilized++;
    } else if (allocPct < 70) {
      utilStatus = "UNDER_UTILIZED";
      underUtilized++;
    } else {
      optimal++;
    }

    if (!deptMap[dept]) deptMap[dept] = { department: dept, count: 0, totalUtil: 0 };
    deptMap[dept].count += 1;
    deptMap[dept].totalUtil += allocPct;

    return {
      _id: emp._id,
      name,
      email: emp.email || "",
      department: dept,
      role,
      allocationPct: allocPct,
      totalHours: Number(hrs.total.toFixed(1)),
      billableHours: Number(hrs.billable.toFixed(1)),
      billablePct,
      status: utilStatus,
    };
  });

  const filteredResources =
    query.status && query.status !== "ALL"
      ? resourceRows.filter((r) => r.status === query.status)
      : resourceRows;

  const avgUtilization =
    resourceRows.length > 0
      ? Math.round(resourceRows.reduce((s, r) => s + r.allocationPct, 0) / resourceRows.length)
      : 0;

  const departmentSummary = Object.values(deptMap).map((d) => ({
    department: d.department,
    resources: d.count,
    avgUtilization: d.count > 0 ? Math.round(d.totalUtil / d.count) : 0,
  }));

  const projectSummary = Object.values(projSummaryMap).map((p) => ({
    projectId: p.projectId,
    projectName: p.projectName,
    resources: p.resourceCount,
    avgAllocation: p.resourceCount > 0 ? Math.round(p.totalPct / p.resourceCount) : 0,
  }));

  return {
    kpis: {
      totalResources: resourceRows.length,
      activeResources: activeCount,
      avgUtilization,
      optimal,
      underUtilized,
      overUtilized,
      bench,
    },
    departmentSummary,
    projectSummary,
    resourceRows: filteredResources,
  };
}

/* ==================== RPT-004: TIMESHEET & PRODUCTIVITY REPORT ==================== */

export async function getTimesheetProductivity(user, query = {}) {
  const { organizationId } = orgScope(user);
  const tsFilter = { organizationId };
  if (query.status && query.status !== "ALL") tsFilter.status = query.status;
  if (isValidId(query.employeeId)) tsFilter.employeeId = query.employeeId;

  const timesheets = await Timesheet.find(tsFilter)
    .populate("employeeId", "displayName firstName lastName email")
    .sort({ weekStartDate: -1, createdAt: -1 })
    .lean();

  let totalHours = 0;
  let billableHours = 0;
  let nonBillableHours = 0;
  let submittedCount = 0;
  let approvedCount = 0;
  let pendingCount = 0;
  let draftCount = 0;

  const byProject = {};
  const byEmployee = {};
  const entryRows = [];

  const fromMs = query.fromDate ? new Date(query.fromDate).getTime() : null;
  const toMs = query.toDate ? new Date(query.toDate).setHours(23, 59, 59, 999) : null;

  for (const ts of timesheets) {
    const st = String(ts.status || "DRAFT").toUpperCase();
    if (st === "APPROVED" || st === "LOCKED") {
      approvedCount++;
      submittedCount++;
    } else if (st === "SUBMITTED" || st === "PENDING_APPROVAL") {
      pendingCount++;
      submittedCount++;
    } else {
      draftCount++;
    }

    const empName =
      ts.employeeName ||
      ts.employeeId?.displayName ||
      `${ts.employeeId?.firstName || ""} ${ts.employeeId?.lastName || ""}`.trim() ||
      "Member";

    for (const e of ts.entries || []) {
      if (isValidId(query.projectId) && String(e.projectId || "") !== String(query.projectId)) {
        continue;
      }
      if (e.date) {
        const ms = new Date(e.date).getTime();
        if (fromMs && ms < fromMs) continue;
        if (toMs && ms > toMs) continue;
      }

      const h = Number(e.hours || 0);
      const isBill = e.billable !== false;
      totalHours += h;
      if (isBill) billableHours += h;
      else nonBillableHours += h;

      const pName = e.projectName || "General";
      if (!byProject[pName]) byProject[pName] = { projectName: pName, totalHours: 0, billableHours: 0, nonBillableHours: 0 };
      byProject[pName].totalHours += h;
      if (isBill) byProject[pName].billableHours += h;
      else byProject[pName].nonBillableHours += h;

      if (!byEmployee[empName]) byEmployee[empName] = { employeeName: empName, totalHours: 0, billableHours: 0, nonBillableHours: 0, entries: 0 };
      byEmployee[empName].totalHours += h;
      if (isBill) byEmployee[empName].billableHours += h;
      else byEmployee[empName].nonBillableHours += h;
      byEmployee[empName].entries += 1;

      entryRows.push({
        _id: e._id || `${ts._id}-${entryRows.length}`,
        date: e.date || ts.weekStartDate,
        employeeName: empName,
        projectName: pName,
        taskTitle: e.taskTitle || e.description || "Work Log",
        workType: e.workType || "Development",
        hours: h,
        billable: isBill,
        status: ts.status || "DRAFT",
      });
    }
  }

  const billablePct = totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;
  const submissionCompliancePct =
    timesheets.length > 0 ? Math.round((submittedCount / timesheets.length) * 100) : 0;

  return {
    kpis: {
      totalHours: Number(totalHours.toFixed(1)),
      billableHours: Number(billableHours.toFixed(1)),
      nonBillableHours: Number(nonBillableHours.toFixed(1)),
      billablePct,
      submissionCompliancePct,
      totalTimesheets: timesheets.length,
      approvedCount,
      pendingCount,
      draftCount,
    },
    projectSummary: Object.values(byProject).map((p) => ({
      ...p,
      totalHours: Number(p.totalHours.toFixed(1)),
      billableHours: Number(p.billableHours.toFixed(1)),
      nonBillableHours: Number(p.nonBillableHours.toFixed(1)),
      billablePct: p.totalHours > 0 ? Math.round((p.billableHours / p.totalHours) * 100) : 0,
    })),
    teamSummary: Object.values(byEmployee).map((m) => ({
      ...m,
      totalHours: Number(m.totalHours.toFixed(1)),
      billableHours: Number(m.billableHours.toFixed(1)),
      nonBillableHours: Number(m.nonBillableHours.toFixed(1)),
      billablePct: m.totalHours > 0 ? Math.round((m.billableHours / m.totalHours) * 100) : 0,
    })),
    entries: entryRows.slice(0, 60),
  };
}

/* ==================== RPT-005: QA & DEFECT ANALYTICS ==================== */

export async function getQaDefectAnalytics(user, query = {}) {
  const { organizationId } = orgScope(user);
  const bugFilter = {
    organizationId,
    ...(isValidId(query.projectId) ? { projectId: query.projectId } : {}),
    ...(query.severity && query.severity !== "ALL" ? { severity: query.severity } : {}),
    ...buildDateFilter(query.fromDate, query.toDate, "createdAt"),
  };
  const tcFilter = {
    organizationId,
    ...(isValidId(query.projectId) ? { projectId: query.projectId } : {}),
  };

  const [bugs, testCasesCount, testRuns] = await Promise.all([
    Bug.find(bugFilter).populate("projectId", "projectName name").lean(),
    TestCase.countDocuments(tcFilter),
    TestRun.find(tcFilter).select("executedCount passed failed blocked").lean(),
  ]);

  let openBugs = 0;
  let inProgressBugs = 0;
  let closedBugs = 0;
  let reopenedBugs = 0;
  let resolutionDaysSum = 0;
  let resolvedCount = 0;

  const bySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const byPriority = { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const agingBuckets = { "1-7d": 0, "8-15d": 0, "16-30d": 0, ">30d": 0 };
  const byProject = {};
  const byModule = {};
  const byAssignee = {};
  const nowMs = Date.now();

  for (const b of bugs) {
    const st = String(b.status || "NEW").toUpperCase();
    const isClosed = ["CLOSED", "DUPLICATE", "NOT_A_BUG", "WONT_FIX"].includes(st);
    const isInProg = ["ASSIGNED", "IN_PROGRESS", "FIXED", "READY_FOR_RETEST", "RETEST"].includes(st);

    if (st === "REOPENED") {
      reopenedBugs++;
      openBugs++;
    } else if (isClosed) {
      closedBugs++;
    } else if (isInProg) {
      inProgressBugs++;
    } else {
      openBugs++;
    }

    const sev = String(b.severity || "MEDIUM").toUpperCase();
    if (sev in bySeverity) bySeverity[sev]++;
    const pri = String(b.priority || "MEDIUM").toUpperCase();
    if (pri in byPriority) byPriority[pri]++;

    if (!isClosed && b.createdAt) {
      const ageDays = Math.floor((nowMs - new Date(b.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      if (ageDays <= 7) agingBuckets["1-7d"]++;
      else if (ageDays <= 15) agingBuckets["8-15d"]++;
      else if (ageDays <= 30) agingBuckets["16-30d"]++;
      else agingBuckets[">30d"]++;
    }

    if ((b.closedOn || b.fixedOn) && b.createdAt) {
      const endMs = new Date(b.closedOn || b.fixedOn).getTime();
      const diffDays = Math.max(0.1, (endMs - new Date(b.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      resolutionDaysSum += diffDays;
      resolvedCount++;
    }

    const pName = b.projectId?.projectName || b.projectId?.name || b.projectName || "General";
    if (!byProject[pName]) {
      byProject[pName] = { projectName: pName, total: 0, open: 0, inProgress: 0, closed: 0, reopened: 0, critical: 0, high: 0, medium: 0, low: 0 };
    }
    byProject[pName].total++;
    if (st === "REOPENED") { byProject[pName].reopened++; byProject[pName].open++; }
    else if (isClosed) byProject[pName].closed++;
    else if (isInProg) byProject[pName].inProgress++;
    else byProject[pName].open++;
    if (sev === "CRITICAL") byProject[pName].critical++;
    else if (sev === "HIGH") byProject[pName].high++;
    else if (sev === "MEDIUM") byProject[pName].medium++;
    else byProject[pName].low++;

    const mod = b.module || "General";
    if (!byModule[mod]) {
      byModule[mod] = { module: mod, total: 0, open: 0, closed: 0, critical: 0, high: 0, medium: 0, low: 0 };
    }
    byModule[mod].total++;
    if (isClosed) byModule[mod].closed++;
    else byModule[mod].open++;
    if (sev === "CRITICAL") byModule[mod].critical++;
    else if (sev === "HIGH") byModule[mod].high++;
    else if (sev === "MEDIUM") byModule[mod].medium++;
    else byModule[mod].low++;

    const ass = b.assigneeName || "Unassigned";
    if (!byAssignee[ass]) byAssignee[ass] = { assignee: ass, assigned: 0, resolved: 0, open: 0, reopened: 0 };
    byAssignee[ass].assigned++;
    if (isClosed || st === "FIXED") byAssignee[ass].resolved++;
    else byAssignee[ass].open++;
    if (st === "REOPENED") byAssignee[ass].reopened++;
  }

  const executedTotal = testRuns.reduce((s, r) => s + (r.executedCount || 0), 0);
  const passedTotal = testRuns.reduce((s, r) => s + (r.passed || 0), 0);
  const testPassRate = executedTotal > 0 ? Math.round((passedTotal / executedTotal) * 100) : 0;
  const resolutionRate = bugs.length > 0 ? Math.round((closedBugs / bugs.length) * 100) : 0;
  const avgResolutionDays = resolvedCount > 0 ? Number((resolutionDaysSum / resolvedCount).toFixed(1)) : 0;

  return {
    kpis: {
      totalBugs: bugs.length,
      openBugs,
      inProgressBugs,
      closedBugs,
      reopenedBugs,
      resolutionRate,
      avgResolutionDays,
      totalTestCases: testCasesCount,
      testPassRate,
    },
    bySeverity,
    byPriority,
    agingBuckets,
    projectSummary: Object.values(byProject).sort((a, b) => b.total - a.total),
    moduleSummary: Object.values(byModule).sort((a, b) => b.total - a.total),
    assigneeSummary: Object.values(byAssignee).sort((a, b) => b.assigned - a.assigned),
  };
}

/* ==================== SAVED VIEWS, SCHEDULES & EXPORT AUDIT ==================== */

export async function listSavedViews(user) {
  const { organizationId } = orgScope(user);
  return SavedReportView.find({ organizationId }).sort({ isFavorite: -1, createdAt: -1 }).lean();
}

export async function createSavedView(body, user) {
  const { organizationId, userId } = orgScope(user);
  return SavedReportView.create({
    organizationId,
    name: String(body.name || "Saved Report").trim(),
    reportType: body.reportType || "PROJECT_PERFORMANCE",
    category: body.category || "Project Reports",
    filters: body.filters || {},
    isFavorite: Boolean(body.isFavorite),
    isDefault: Boolean(body.isDefault),
    createdBy: userId,
    createdByName: actorName(user),
  });
}

export async function toggleFavoriteView(id, user) {
  const { organizationId } = orgScope(user);
  const view = await SavedReportView.findOne({ _id: id, organizationId });
  if (!view) {
    const e = new Error("Saved view not found");
    e.statusCode = 404;
    throw e;
  }
  view.isFavorite = !view.isFavorite;
  await view.save();
  return view.toObject();
}

export async function deleteSavedView(id, user) {
  const { organizationId } = orgScope(user);
  return SavedReportView.findOneAndDelete({ _id: id, organizationId }).lean();
}

export async function listSchedules(user) {
  const { organizationId } = orgScope(user);
  return ScheduledReport.find({ organizationId }).sort({ createdAt: -1 }).lean();
}

export async function createSchedule(body, user) {
  const { organizationId, userId } = orgScope(user);
  const recipients = Array.isArray(body.recipients)
    ? body.recipients
    : String(body.recipients || "")
        .split(/[,;\s]+/)
        .map((x) => x.trim())
        .filter(Boolean);
  return ScheduledReport.create({
    organizationId,
    name: String(body.name || "Scheduled Report").trim(),
    reportType: body.reportType || "PROJECT_PERFORMANCE",
    frequency: body.frequency || "WEEKLY",
    dayOfWeek: body.dayOfWeek || "Monday",
    timeOfDay: body.timeOfDay || "09:00",
    format: body.format || "PDF",
    recipients,
    includeCharts: body.includeCharts !== false,
    includeSummary: body.includeSummary !== false,
    filters: body.filters || {},
    enabled: body.enabled !== false,
    createdBy: userId,
    createdByName: actorName(user),
  });
}

export async function toggleSchedule(id, user) {
  const { organizationId } = orgScope(user);
  const s = await ScheduledReport.findOne({ _id: id, organizationId });
  if (!s) {
    const e = new Error("Schedule not found");
    e.statusCode = 404;
    throw e;
  }
  s.enabled = !s.enabled;
  await s.save();
  return s.toObject();
}

export async function deleteSchedule(id, user) {
  const { organizationId } = orgScope(user);
  return ScheduledReport.findOneAndDelete({ _id: id, organizationId }).lean();
}

export async function listExportLogs(user) {
  const { organizationId } = orgScope(user);
  return ReportExportLog.find({ organizationId }).sort({ exportedAt: -1 }).limit(100).lean();
}

export async function recordExportLog(body, user) {
  const { organizationId, userId } = orgScope(user);
  return ReportExportLog.create({
    organizationId,
    reportType: body.reportType || "PROJECT_PERFORMANCE",
    reportName: body.reportName || "PMS Report",
    format: body.format || "CSV",
    rowCount: Number(body.rowCount) || 0,
    appliedFilters: body.appliedFilters || {},
    status: "COMPLETED",
    exportedBy: userId,
    exportedByName: actorName(user),
  });
}
