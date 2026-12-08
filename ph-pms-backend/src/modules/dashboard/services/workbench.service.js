import mongoose from "mongoose";

import { Project } from "../../projects/models/project.model.js";
import { Task } from "../../tasks/models/task.model.js";
import { Milestone } from "../../milestones/models/milestone.model.js";
import { Sprint } from "../../sprints/models/sprint.model.js";
import { Bug } from "../../bugs/models/bug.model.js";
import { Approval } from "../../approvals/models/approval.model.js";
import { Resource } from "../../resources/models/resource.model.js";
import { Employee } from "../../employees/models/employee.model.js";
import { Timesheet } from "../../timesheets/models/timesheet.model.js";
import { Notification } from "../../notifications/models/notification.model.js";
import { AuditLog } from "../../audit/models/audit.model.js";
import { WorkingCalendar } from "../../organizations/models/orgWorkspace.model.js";
import { resolveRoleCode } from "../../../config/rbac-policy.js";

function toObjectId(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
}

function getOrgId(user) {
  const orgId = toObjectId(user?.organizationId);
  if (!orgId) {
    const err = new Error("Organization context is required.");
    err.statusCode = 403;
    throw err;
  }
  return orgId;
}

function isDoneTask(status) {
  return ["DONE", "COMPLETED", "CLOSED"].includes(String(status || "").toUpperCase());
}

function normalizeTaskBucket(status) {
  const s = String(status || "TODO").toUpperCase();
  if (["DONE", "COMPLETED", "CLOSED"].includes(s)) return "COMPLETED";
  if (["IN_PROGRESS", "IN_REVIEW", "REVIEW", "QA", "TESTING"].includes(s)) return "IN_PROGRESS";
  if (s === "BLOCKED") return "BLOCKED";
  return "TODO";
}

function deriveProjectHealth(p) {
  const h = String(p.projectHealth || "").toUpperCase();
  if (h === "GREEN" || h === "HEALTHY") return "HEALTHY";
  if (h === "AMBER" || h === "AT_RISK") return "AT_RISK";
  if (h === "RED" || h === "CRITICAL" || h === "DELAYED") return "DELAYED";
  const st = String(p.status || "").toUpperCase();
  if (st === "COMPLETED" || st === "CLOSED") return "COMPLETED";
  if (st === "ON_HOLD") return "ON_HOLD";
  const prog = Number(p.progress || 0);
  if (prog >= 70) return "HEALTHY";
  if (prog >= 40) return "AT_RISK";
  return "DELAYED";
}

function buildWeeklyHoursSeries(timesheets) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { weekday: "short" });
    days.push({ date: iso, label, billable: 0, nonBillable: 0, total: 0 });
  }
  const byDate = new Map(days.map((d) => [d.date, d]));

  for (const ts of timesheets || []) {
    for (const entry of ts.dailyEntries || []) {
      const key = String(entry.date || "").slice(0, 10);
      const slot = byDate.get(key);
      if (slot) {
        const hrs = Number(entry.hours || 0);
        slot.total = Math.round((slot.total + hrs) * 100) / 100;
        if (entry.billable !== false) {
          slot.billable = Math.round((slot.billable + hrs) * 100) / 100;
        } else {
          slot.nonBillable = Math.round((slot.nonBillable + hrs) * 100) / 100;
        }
      }
    }
  }
  return days;
}

function buildBugSeverityBreakdown(bugs) {
  const map = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const b of bugs || []) {
    if (String(b.status || "").toUpperCase() === "CLOSED") continue;
    const sev = String(b.severity || "MEDIUM").toUpperCase();
    if (map[sev] !== undefined) map[sev] += 1;
    else map.MEDIUM += 1;
  }
  return [
    { severity: "CRITICAL", label: "Critical", count: map.CRITICAL, color: "#dc2626" },
    { severity: "HIGH", label: "High", count: map.HIGH, color: "#ea580c" },
    { severity: "MEDIUM", label: "Medium", count: map.MEDIUM, color: "#d97706" },
    { severity: "LOW", label: "Low", count: map.LOW, color: "#2563eb" },
  ];
}

function employeeDisplayName(emp) {
  if (!emp) return "Unassigned";
  return (
    [emp.firstName, emp.lastName].filter(Boolean).join(" ").trim() ||
    emp.fullName ||
    emp.name ||
    emp.email ||
    "Member"
  );
}

/* ============================================================
   DASH-002: PROJECT MANAGER DASHBOARD
============================================================ */
export async function getPmDashboard({ user, query = {} }) {
  const orgId = getOrgId(user);
  const now = new Date();
  const projectFilterId = toObjectId(query.projectId);

  const projectQuery = {
    organizationId: orgId,
    status: { $nin: ["ARCHIVED", "CANCELLED"] },
  };
  if (projectFilterId) projectQuery._id = projectFilterId;

  const [
    allOrgProjects,
    projects,
    tasks,
    sprints,
    milestones,
    bugs,
    approvalsPending,
    resources,
    employees,
    timesheets,
    recentLogs,
  ] = await Promise.all([
    Project.find({ organizationId: orgId, status: { $nin: ["ARCHIVED", "CANCELLED"] } })
      .select("_id projectCode projectName")
      .sort({ projectName: 1 })
      .lean(),
    Project.find(projectQuery)
      .select("_id projectCode projectName status projectHealth progress startDate targetCompletion contractValue budget riskLevel")
      .sort({ updatedAt: -1 })
      .lean(),
    Task.find({
      organizationId: orgId,
      ...(projectFilterId ? { projectId: projectFilterId } : {}),
    })
      .select("_id taskCode title status priority dueDate assigneeId projectId storyPoints estimatedHours")
      .populate("projectId", "projectName projectCode")
      .sort({ dueDate: 1 })
      .lean(),
    Sprint.find({
      organizationId: orgId,
      deletedAt: null,
      ...(projectFilterId ? { projectId: projectFilterId } : {}),
    })
      .select("_id sprintCode name status startDate endDate plannedStoryPoints completedStoryPoints capacity projectId")
      .populate("projectId", "projectName projectCode")
      .sort({ startDate: -1 })
      .limit(12)
      .lean(),
    Milestone.find({
      organizationId: orgId,
      ...(projectFilterId ? { projectId: projectFilterId } : {}),
    })
      .select("_id title status targetDate dueDate progress projectId")
      .populate("projectId", "projectName projectCode")
      .sort({ targetDate: 1, dueDate: 1 })
      .limit(12)
      .lean(),
    Bug.find({
      organizationId: orgId,
      ...(projectFilterId ? { projectId: projectFilterId } : {}),
    })
      .select("_id bugCode title severity priority status projectId createdAt")
      .populate("projectId", "projectName projectCode")
      .lean(),
    Approval.countDocuments({ organizationId: orgId, status: "PENDING" }),
    Resource.find({ organizationId: orgId }).lean(),
    Employee.find({ organizationId: orgId })
      .select("_id firstName lastName fullName email designation department status")
      .lean(),
    Timesheet.find({ organizationId: orgId })
      .select("totalHours billableHours nonBillableHours dailyEntries weekKey status")
      .sort({ createdAt: -1 })
      .limit(60)
      .lean(),
    AuditLog.find({ organizationId: orgId })
      .select("_id action module resourceType actorName outcome createdAt")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const empMap = new Map(employees.map((e) => [String(e._id), e]));

  // Project health summary
  const healthCounts = { HEALTHY: 0, AT_RISK: 0, DELAYED: 0, ON_HOLD: 0, COMPLETED: 0 };
  let progressSum = 0;
  for (const p of projects) {
    const h = deriveProjectHealth(p);
    if (healthCounts[h] !== undefined) healthCounts[h] += 1;
    progressSum += Number(p.progress || 0);
  }
  const overallProgress = projects.length ? Math.round(progressSum / projects.length) : 0;

  // Task breakdown & overdue
  const taskBuckets = { TODO: 0, IN_PROGRESS: 0, COMPLETED: 0, BLOCKED: 0 };
  const overdueTasksList = [];
  const upcomingTasksList = [];
  const workloadByEmp = new Map();

  for (const t of tasks) {
    const b = normalizeTaskBucket(t.status);
    taskBuckets[b] += 1;
    const done = isDoneTask(t.status);
    const due = t.dueDate ? new Date(t.dueDate) : null;

    if (!done && due && due < now) {
      overdueTasksList.push({
        _id: t._id,
        code: t.taskCode || "",
        title: t.title,
        priority: t.priority || "MEDIUM",
        status: t.status,
        dueDate: t.dueDate,
        projectName: t.projectId?.projectName || "Project",
        assigneeName: employeeDisplayName(empMap.get(String(t.assigneeId || ""))),
        daysOverdue: Math.max(1, Math.ceil((now.getTime() - due.getTime()) / (24 * 3600 * 1000))),
      });
    } else if (!done) {
      upcomingTasksList.push({
        _id: t._id,
        code: t.taskCode || "",
        title: t.title,
        priority: t.priority || "MEDIUM",
        status: t.status,
        dueDate: t.dueDate,
        projectName: t.projectId?.projectName || "Project",
        assigneeName: employeeDisplayName(empMap.get(String(t.assigneeId || ""))),
      });
    }

    if (t.assigneeId) {
      const k = String(t.assigneeId);
      const curr = workloadByEmp.get(k) || { assigned: 0, completed: 0, overdue: 0 };
      curr.assigned += 1;
      if (done) curr.completed += 1;
      else if (due && due < now) curr.overdue += 1;
      workloadByEmp.set(k, curr);
    }
  }

  // Team workload & utilization
  const teamWorkload = [];
  let utilTotal = 0;
  let utilCount = 0;
  for (const emp of employees) {
    const id = String(emp._id);
    const resMatch = resources.find(
      (r) => String(r.employeeId || "") === id || String(r._id) === id
    );
    const allocationPct = Number(
      resMatch?.allocationPercentage ?? resMatch?.utilization ?? resMatch?.currentAllocation ?? 0
    );
    const stats = workloadByEmp.get(id) || { assigned: 0, completed: 0, overdue: 0 };
    const effectiveUtil =
      allocationPct > 0 ? Math.min(130, Math.round(allocationPct)) : Math.min(100, stats.assigned * 20);
    utilTotal += effectiveUtil;
    utilCount += 1;
    teamWorkload.push({
      employeeId: id,
      name: employeeDisplayName(emp),
      role: emp.designation || resMatch?.role || "Team Member",
      utilization: effectiveUtil,
      assignedTasks: stats.assigned,
      completedTasks: stats.completed,
      overdueTasks: stats.overdue,
    });
  }
  teamWorkload.sort((a, b) => b.utilization - a.utilization);

  const avgUtilization = utilCount ? Math.round(utilTotal / utilCount) : 0;
  const openBugs = bugs.filter((b) => String(b.status || "").toUpperCase() !== "CLOSED");
  const activeSprints = sprints
    .filter((s) => ["ACTIVE", "IN_PROGRESS", "PLANNED"].includes(String(s.status || "").toUpperCase()))
    .slice(0, 5)
    .map((s) => {
      const planned = Number(s.plannedStoryPoints || 0);
      const done = Number(s.completedStoryPoints || 0);
      const pct = planned > 0 ? Math.min(100, Math.round((done / planned) * 100)) : 0;
      return {
        _id: s._id,
        name: s.name,
        code: s.sprintCode || "",
        projectName: s.projectId?.projectName || "Project",
        status: s.status,
        startDate: s.startDate,
        endDate: s.endDate,
        plannedPoints: planned,
        completedPoints: done,
        progressPct: pct,
      };
    });

  const weeklyHours = buildWeeklyHoursSeries(timesheets);
  const weeklyHoursTotal = Math.round(weeklyHours.reduce((s, d) => s + d.total, 0) * 10) / 10;

  return {
    kpis: {
      totalProjects: projects.length,
      overallProgress,
      totalTasks: tasks.length,
      completedTasks: taskBuckets.COMPLETED,
      overdueTasks: overdueTasksList.length,
      openBugs: openBugs.length,
      teamUtilization: avgUtilization,
      pendingApprovals: approvalsPending,
    },
    projectsSummary: [
      { key: "HEALTHY", label: "On Track", count: healthCounts.HEALTHY, color: "#079b62" },
      { key: "AT_RISK", label: "At Risk", count: healthCounts.AT_RISK, color: "#d97706" },
      { key: "DELAYED", label: "Delayed", count: healthCounts.DELAYED, color: "#dc2626" },
      { key: "ON_HOLD", label: "On Hold", count: healthCounts.ON_HOLD, color: "#64748b" },
      { key: "COMPLETED", label: "Completed", count: healthCounts.COMPLETED, color: "#0755e9" },
    ],
    tasksByStatus: [
      { key: "TODO", label: "To Do", count: taskBuckets.TODO, color: "#64748b" },
      { key: "IN_PROGRESS", label: "In Progress", count: taskBuckets.IN_PROGRESS, color: "#0755e9" },
      { key: "COMPLETED", label: "Completed", count: taskBuckets.COMPLETED, color: "#079b62" },
      { key: "BLOCKED", label: "Blocked", count: taskBuckets.BLOCKED, color: "#dc2626" },
    ],
    activeSprints,
    teamWorkload: teamWorkload.slice(0, 8),
    upcomingMilestones: milestones.slice(0, 6).map((m) => ({
      _id: m._id,
      title: m.title,
      projectName: m.projectId?.projectName || "Project",
      status: m.status || "PLANNED",
      targetDate: m.targetDate || m.dueDate,
      progress: Number(m.progress || 0),
    })),
    overdueTasks: overdueTasksList.slice(0, 8),
    upcomingTasks: upcomingTasksList.slice(0, 6),
    bugsBySeverity: buildBugSeverityBreakdown(bugs),
    weeklyHours,
    weeklyHoursTotal,
    recentActivity: recentLogs.map((l) => ({
      _id: l._id,
      action: l.action,
      module: l.module || l.resourceType,
      actorName: l.actorName || "System",
      outcome: l.outcome,
      createdAt: l.createdAt,
    })),
    projectOptions: allOrgProjects.map((p) => ({
      _id: String(p._id),
      code: p.projectCode || "",
      name: p.projectName || "Project",
    })),
  };
}

/* ============================================================
   DASH-003: TEAM LEAD DASHBOARD
============================================================ */
export async function getTeamLeadDashboard({ user, query = {} }) {
  const pm = await getPmDashboard({ user, query });
  const orgId = getOrgId(user);

  const [employees, timesheets] = await Promise.all([
    Employee.find({ organizationId: orgId, status: { $ne: "INACTIVE" } })
      .select("_id firstName lastName fullName designation department")
      .lean(),
    Timesheet.find({ organizationId: orgId })
      .select("employeeId totalHours billableHours nonBillableHours")
      .limit(100)
      .lean(),
  ]);

  const hoursByEmp = new Map();
  for (const ts of timesheets) {
    if (!ts.employeeId) continue;
    const k = String(ts.employeeId);
    hoursByEmp.set(k, (hoursByEmp.get(k) || 0) + Number(ts.totalHours || 0));
  }

  const topPerformers = pm.teamWorkload
    .map((m) => ({
      ...m,
      loggedHours: Math.round((hoursByEmp.get(m.employeeId) || 0) * 10) / 10,
      completionRate: m.assignedTasks
        ? Math.round((m.completedTasks / m.assignedTasks) * 100)
        : m.utilization > 0
        ? 100
        : 0,
    }))
    .sort((a, b) => b.completedTasks - a.completedTasks || b.loggedHours - a.loggedHours)
    .slice(0, 5);

  const inProgressTasks =
    pm.tasksByStatus.find((x) => x.key === "IN_PROGRESS")?.count || 0;

  return {
    kpis: {
      teamMembers: employees.length,
      tasksAssigned: pm.kpis.totalTasks,
      tasksCompleted: pm.kpis.completedTasks,
      tasksInProgress: inProgressTasks,
      overdueTasks: pm.kpis.overdueTasks,
      openBugs: pm.kpis.openBugs,
      teamUtilization: pm.kpis.teamUtilization,
    },
    tasksByStatus: pm.tasksByStatus,
    activeSprints: pm.activeSprints,
    teamWorkload: pm.teamWorkload,
    bugsBySeverity: pm.bugsBySeverity,
    weeklyHours: pm.weeklyHours,
    weeklyHoursTotal: pm.weeklyHoursTotal,
    overdueTasks: pm.overdueTasks,
    topPerformers,
    recentActivity: pm.recentActivity,
    projectOptions: pm.projectOptions,
  };
}

/* ============================================================
   DASH-004: EMPLOYEE / MY WORK DASHBOARD
============================================================ */
export async function getMyWorkDashboard({ user }) {
  const orgId = getOrgId(user);
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const userId = toObjectId(user?._id || user?.id);
  const employeeDoc = await Employee.findOne({
    organizationId: orgId,
    $or: [
      ...(userId ? [{ userId }] : []),
      ...(user?.email ? [{ email: user.email }] : []),
    ],
  }).lean();

  const employeeId = employeeDoc?._id || null;
  const roleCode = resolveRoleCode(user);
  const isStrictSelf = ["DEV", "QA", "CLIENT"].includes(roleCode);
  const canSeeOrgApprovals = ["SUPER_ADMIN", "CXO", "PM", "TL", "FINANCE", "HR"].includes(roleCode);

  const [allTasks, myTimesheets, pendingApprovals, notifications, activeSprints, calendars] =
    await Promise.all([
      Task.find({ organizationId: orgId })
        .select("_id taskCode title status priority dueDate assigneeId projectId storyPoints estimatedHours")
        .populate("projectId", "projectName projectCode")
        .sort({ dueDate: 1 })
        .lean(),
      Timesheet.find({
        organizationId: orgId,
        ...(userId || employeeId
          ? {
              $or: [
                ...(userId ? [{ userId }] : []),
                ...(employeeId ? [{ employeeId }] : []),
              ],
            }
          : {}),
      })
        .select("totalHours billableHours nonBillableHours dailyEntries weekKey createdAt")
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      canSeeOrgApprovals
        ? Approval.find({ organizationId: orgId, status: "PENDING" })
            .select("_id title approvalType entityType priority createdAt requestedByName")
            .sort({ createdAt: -1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      Notification.find({
        organizationId: orgId,
        archivedAt: null,
        readAt: null,
        ...(isStrictSelf && userId ? { $or: [{ userId }, { userId: null }] } : {}),
      })
        .select("_id title message type priority createdAt deepLink")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Sprint.find({
        organizationId: orgId,
        deletedAt: null,
        status: { $in: ["ACTIVE", "IN_PROGRESS", "PLANNED"] },
      })
        .select("_id name sprintCode startDate endDate plannedStoryPoints completedStoryPoints status projectId")
        .populate("projectId", "projectName")
        .sort({ startDate: -1 })
        .limit(3)
        .lean(),
      WorkingCalendar.find({ organizationId: orgId, status: "ACTIVE" })
        .select("name year workingDays holidays isDefault")
        .sort({ isDefault: -1 })
        .limit(2)
        .lean(),
    ]);

  // Strict SELF scoping for Developer/Contributor; org fallback only for Admin/Managers
  const assignedToMe = employeeId
    ? allTasks.filter((t) => String(t.assigneeId || "") === String(employeeId))
    : [];
  const scopedTasks = isStrictSelf
    ? assignedToMe
    : assignedToMe.length > 0
    ? assignedToMe
    : allTasks;
  const scopeMode = isStrictSelf || assignedToMe.length > 0 ? "PERSONAL" : "WORKSPACE";

  const buckets = { TODO: 0, IN_PROGRESS: 0, COMPLETED: 0, BLOCKED: 0 };
  let dueToday = 0;
  let overdue = 0;
  const upcoming = [];

  for (const t of scopedTasks) {
    const b = normalizeTaskBucket(t.status);
    buckets[b] += 1;
    const done = isDoneTask(t.status);
    const due = t.dueDate ? new Date(t.dueDate) : null;
    const dueIso = due ? due.toISOString().slice(0, 10) : "";

    if (!done && dueIso === todayIso) dueToday += 1;
    if (!done && due && due < now && dueIso !== todayIso) overdue += 1;

    if (!done) {
      upcoming.push({
        _id: t._id,
        code: t.taskCode || "",
        title: t.title,
        status: t.status,
        priority: t.priority || "MEDIUM",
        dueDate: t.dueDate,
        isOverdue: Boolean(due && due < now && dueIso !== todayIso),
        isDueToday: dueIso === todayIso,
        projectName: t.projectId?.projectName || "Project",
      });
    }
  }

  // Time summary MTD
  let billableMtd = 0;
  let nonBillableMtd = 0;
  const tsList =
    isStrictSelf || myTimesheets.length
      ? myTimesheets
      : await Timesheet.find({ organizationId: orgId })
          .select("totalHours billableHours nonBillableHours dailyEntries createdAt")
          .sort({ createdAt: -1 })
          .limit(20)
          .lean();

  for (const ts of tsList) {
    if (ts.createdAt && new Date(ts.createdAt) >= startOfMonth) {
      billableMtd += Number(ts.billableHours || 0);
      nonBillableMtd += Number(ts.nonBillableHours || 0);
    }
  }
  const totalMtd = Math.round((billableMtd + nonBillableMtd) * 10) / 10;
  const weeklyHours = buildWeeklyHoursSeries(tsList);

  const primaryCal = calendars[0] || null;
  const calendarHolidays = (primaryCal?.holidays || [])
    .filter((h) => h.status !== "INACTIVE")
    .map((h) => ({ date: h.date, name: h.name, type: h.type }));

  const activeSprint = activeSprints[0]
    ? {
        _id: activeSprints[0]._id,
        name: activeSprints[0].name,
        projectName: activeSprints[0].projectId?.projectName || "Project",
        startDate: activeSprints[0].startDate,
        endDate: activeSprints[0].endDate,
        plannedPoints: Number(activeSprints[0].plannedStoryPoints || 0),
        completedPoints: Number(activeSprints[0].completedStoryPoints || 0),
        progressPct:
          Number(activeSprints[0].plannedStoryPoints || 0) > 0
            ? Math.min(
                100,
                Math.round(
                  (Number(activeSprints[0].completedStoryPoints || 0) /
                    Number(activeSprints[0].plannedStoryPoints || 1)) *
                    100
                )
              )
            : 0,
      }
    : null;

  return {
    scopeMode,
    userName:
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.name ||
      user?.email ||
      "Team Member",
    kpis: {
      myTasks: scopedTasks.length,
      inProgress: buckets.IN_PROGRESS,
      dueToday,
      overdue,
      completed: buckets.COMPLETED,
      loggedHoursMtd: totalMtd,
    },
    taskStatus: [
      { key: "TODO", label: "To Do", count: buckets.TODO, color: "#64748b" },
      { key: "IN_PROGRESS", label: "In Progress", count: buckets.IN_PROGRESS, color: "#0755e9" },
      { key: "COMPLETED", label: "Completed", count: buckets.COMPLETED, color: "#079b62" },
      { key: "BLOCKED", label: "Blocked", count: buckets.BLOCKED, color: "#dc2626" },
    ],
    progressPct: scopedTasks.length
      ? Math.round((buckets.COMPLETED / scopedTasks.length) * 100)
      : 0,
    timeSummary: {
      totalHours: totalMtd,
      billableHours: Math.round(billableMtd * 10) / 10,
      nonBillableHours: Math.round(nonBillableMtd * 10) / 10,
      weeklyTargetHours: 40,
      weeklyHours,
    },
    upcomingTasks: upcoming.slice(0, 10),
    activeSprint,
    pendingApprovals: pendingApprovals.map((a) => ({
      _id: a._id,
      title: a.title || a.entityType || "Approval Request",
      type: a.approvalType || a.entityType || "GENERAL",
      priority: a.priority || "MEDIUM",
      requestedBy: a.requestedByName || "Team",
      createdAt: a.createdAt,
    })),
    unreadNotifications: notifications.map((n) => ({
      _id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      priority: n.priority,
      deepLink: n.deepLink || "/notifications",
      createdAt: n.createdAt,
    })),
    holidays: calendarHolidays,
    workingDays: primaryCal?.workingDays || ["MON", "TUE", "WED", "THU", "FRI"],
  };
}

/* ============================================================
   DASH-005: MANAGEMENT PORTFOLIO DASHBOARD
============================================================ */
export async function getPortfolioDashboard({ user }) {
  const orgId = getOrgId(user);

  const [projects, milestones, bugs, tasks, employees] = await Promise.all([
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select(
        "_id projectCode projectName clientName status projectHealth progress contractValue budget actualCost spentAmount riskLevel startDate targetCompletion"
      )
      .sort({ progress: -1, updatedAt: -1 })
      .lean(),
    Milestone.find({ organizationId: orgId })
      .select("_id title status targetDate dueDate progress projectId")
      .populate("projectId", "projectName projectCode")
      .sort({ targetDate: 1, dueDate: 1 })
      .limit(10)
      .lean(),
    Bug.find({ organizationId: orgId, status: { $ne: "CLOSED" } })
      .select("_id severity status priority projectId")
      .lean(),
    Task.find({ organizationId: orgId })
      .select("_id status projectId dueDate")
      .lean(),
    Employee.countDocuments({ organizationId: orgId, status: { $ne: "INACTIVE" } }),
  ]);

  const activeProjects = projects.filter(
    (p) => !["CLOSED", "CANCELLED", "COMPLETED"].includes(String(p.status || "").toUpperCase())
  );

  let totalBudget = 0;
  let actualSpend = 0;
  let progressSum = 0;
  const healthCounts = { HEALTHY: 0, AT_RISK: 0, DELAYED: 0, ON_HOLD: 0, COMPLETED: 0 };
  const statusMap = new Map();

  for (const p of projects) {
    const budget = Number(p.contractValue || p.budget || 0);
    const spend = Number(
      p.actualCost || p.spentAmount || Math.round((budget * Number(p.progress || 0)) / 100)
    );
    totalBudget += budget;
    actualSpend += spend;
    progressSum += Number(p.progress || 0);

    const h = deriveProjectHealth(p);
    if (healthCounts[h] !== undefined) healthCounts[h] += 1;

    const st = String(p.status || "ACTIVE").toUpperCase();
    statusMap.set(st, (statusMap.get(st) || 0) + 1);
  }

  const overallProgress = projects.length ? Math.round(progressSum / projects.length) : 0;
  const budgetUtilizationPct =
    totalBudget > 0 ? Math.min(150, Math.round((actualSpend / totalBudget) * 100)) : 0;

  const taskDone = tasks.filter((t) => isDoneTask(t.status)).length;

  return {
    kpis: {
      totalProjects: projects.length,
      activeProjects: activeProjects.length,
      overallProgress,
      openRisksAndBugs: bugs.length + healthCounts.DELAYED + healthCounts.AT_RISK,
      totalBudget,
      actualSpend,
      budgetUtilizationPct,
      headcount: employees,
      taskCompletionPct: tasks.length ? Math.round((taskDone / tasks.length) * 100) : 0,
    },
    portfolioHealth: [
      { key: "HEALTHY", label: "Healthy", count: healthCounts.HEALTHY, color: "#079b62" },
      { key: "AT_RISK", label: "At Risk", count: healthCounts.AT_RISK, color: "#d97706" },
      { key: "DELAYED", label: "Delayed / Critical", count: healthCounts.DELAYED, color: "#dc2626" },
      { key: "ON_HOLD", label: "On Hold", count: healthCounts.ON_HOLD, color: "#64748b" },
      { key: "COMPLETED", label: "Completed", count: healthCounts.COMPLETED, color: "#0755e9" },
    ],
    projectStatusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      label: status.replace(/_/g, " "),
      count,
    })),
    topProjects: projects.slice(0, 8).map((p) => ({
      _id: p._id,
      code: p.projectCode || "",
      name: p.projectName || "Project",
      status: p.status || "ACTIVE",
      health: deriveProjectHealth(p),
      progress: Number(p.progress || 0),
      budget: Number(p.contractValue || p.budget || 0),
      targetCompletion: p.targetCompletion,
    })),
    bugsBySeverity: buildBugSeverityBreakdown(bugs),
    upcomingMilestones: milestones.slice(0, 6).map((m) => ({
      _id: m._id,
      title: m.title,
      projectName: m.projectId?.projectName || "Project",
      status: m.status || "PLANNED",
      targetDate: m.targetDate || m.dueDate,
      progress: Number(m.progress || 0),
    })),
  };
}
