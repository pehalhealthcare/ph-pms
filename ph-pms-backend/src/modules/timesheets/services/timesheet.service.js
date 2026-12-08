import { Timesheet } from '../models/timesheet.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Sprint } from '../../sprints/models/sprint.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { Department } from '../../departments/models/department.model.js';
import { Approval } from '../../approvals/models/approval.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

const EMP_POPULATE = 'employeeCode firstName lastName displayName email avatarUrl departmentId designationId';

function isValidId(val) {
  return Boolean(val && mongoose.Types.ObjectId.isValid(String(val)));
}

function cleanId(val) {
  return isValidId(val) ? String(val) : null;
}

function actorName(user) {
  if (!user) return 'User';
  return user.name || user.displayName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'User';
}

function empName(emp) {
  if (!emp) return 'Team Member';
  return emp.displayName || emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email || 'Team Member';
}

/**
 * Given any YYYY-MM-DD date string or Date, compute Monday..Sunday week boundaries.
 */
export function getWeekMeta(inputDate) {
  const base = inputDate ? new Date(String(inputDate).length === 10 ? `${inputDate}T12:00:00Z` : inputDate) : new Date();
  const d = Number.isNaN(base.getTime()) ? new Date() : base;
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMon, 0, 0, 0, 0));
  const sun = new Date(Date.UTC(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate() + 6, 23, 59, 59, 999));

  const weekKey = mon.toISOString().slice(0, 10);
  const yearStart = new Date(Date.UTC(mon.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil(((mon - yearStart) / 86400000 + yearStart.getUTCDay() + 1) / 7);

  const days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate() + i));
    return dt.toISOString().slice(0, 10);
  });

  return {
    weekKey,
    weekStart: mon,
    weekEnd: sun,
    weekNumber,
    year: mon.getUTCFullYear(),
    days,
  };
}

/**
 * Resolve the linked Employee for the logged-in user (by userId, email, or org fallback).
 */
async function resolveUserEmployee(user, organizationId) {
  const orgId = cleanId(organizationId || user?.organizationId);
  const orgQuery = orgId ? { organizationId: orgId } : {};

  if (user?._id || user?.id) {
    const byUser = await Employee.findOne({ ...orgQuery, userId: user._id || user.id })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean();
    if (byUser) return byUser;
  }

  if (user?.email) {
    const byEmail = await Employee.findOne({ ...orgQuery, email: String(user.email).toLowerCase() })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean();
    if (byEmail) return byEmail;
  }

  return null;
}

async function hydrateEntryMeta(entry) {
  const projectId = cleanId(entry.projectId);
  const sprintId = cleanId(entry.sprintId);
  const taskId = cleanId(entry.taskId);

  let projectName = (entry.projectName || '').trim();
  let sprintName = (entry.sprintName || '').trim();
  let taskTitle = (entry.taskTitle || '').trim();

  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select('projectName').lean();
    if (p) projectName = p.projectName;
  }
  if (sprintId && !sprintName) {
    const s = await Sprint.findById(sprintId).select('name sprintName').lean();
    if (s) sprintName = s.name || s.sprintName || '';
  }
  if (taskId && !taskTitle) {
    const t = await Task.findById(taskId).select('title taskCode').lean();
    if (t) taskTitle = t.taskCode ? `${t.taskCode} - ${t.title}` : t.title;
  }

  return {
    date: String(entry.date).slice(0, 10),
    projectId,
    projectName: projectName || 'General / Internal',
    sprintId,
    sprintName,
    taskId,
    taskTitle: taskTitle || entry.workType || 'Work Activity',
    workType: entry.workType || 'Development',
    startTime: entry.startTime || '',
    endTime: entry.endTime || '',
    hours: Math.max(0.25, Math.min(24, Number(entry.hours || 0))),
    billable: entry.billable !== false,
    description: (entry.description || '').trim(),
    attachmentName: (entry.attachmentName || '').trim(),
    attachmentUrl: (entry.attachmentUrl || '').trim(),
    source: entry.source || 'MANUAL',
  };
}

function buildOwnerQuery({ organizationId, employeeId, userId, weekKey }) {
  const q = { weekKey };
  if (isValidId(organizationId)) q.organizationId = organizationId;
  if (isValidId(employeeId)) {
    q.employeeId = employeeId;
  } else if (isValidId(userId)) {
    q.userId = userId;
  }
  return q;
}

/**
 * TIME-001 / TIME-003: Fetch current user's timesheet for a week + history
 */
export async function getMyTimesheet(filters = {}, user) {
  const organizationId = cleanId(filters.organizationId || user?.organizationId);
  const week = getWeekMeta(filters.weekStart);
  const emp = await resolveUserEmployee(user, organizationId);
  const employeeId = cleanId(filters.employeeId) || (emp ? String(emp._id) : null);
  const userId = cleanId(user?._id || user?.id);

  const ownerOr = [];
  if (employeeId) ownerOr.push({ employeeId });
  if (userId) ownerOr.push({ userId });

  const baseFilter = {};
  if (organizationId) baseFilter.organizationId = organizationId;
  if (ownerOr.length > 0) baseFilter.$or = ownerOr;

  const [currentDoc, history] = await Promise.all([
    Timesheet.findOne({ ...baseFilter, weekKey: week.weekKey })
      .populate('employeeId', EMP_POPULATE)
      .populate('approvedBy', 'name firstName lastName email')
      .lean(),
    Timesheet.find(baseFilter)
      .sort({ weekKey: -1 })
      .limit(12)
      .select('weekKey weekStart weekEnd status totalHours billableHours nonBillableHours submittedAt approvedAt approvedByName approvalNotes rejectionReason')
      .lean(),
  ]);

  const timesheet = currentDoc || {
    _id: null,
    organizationId,
    employeeId: emp || null,
    userId,
    weekKey: week.weekKey,
    weekStart: week.weekStart,
    weekEnd: week.weekEnd,
    weekNumber: week.weekNumber,
    year: week.year,
    status: 'DRAFT',
    expectedHours: 40,
    totalHours: 0,
    billableHours: 0,
    nonBillableHours: 0,
    dailyEntries: [],
    auditLog: [],
  };

  return {
    week,
    employee: emp
      ? {
          id: emp._id,
          name: empName(emp),
          code: emp.employeeCode || '',
          email: emp.email || user?.email || '',
          department: emp.departmentId?.name || 'Unassigned',
          designation: emp.designationId?.name || emp.designationId?.title || 'Team Member',
          avatarUrl: emp.avatarUrl || '',
        }
      : {
          id: userId,
          name: actorName(user),
          code: '',
          email: user?.email || '',
          department: 'Organization',
          designation: 'Member',
          avatarUrl: '',
        },
    timesheet,
    history,
  };
}

/**
 * TIME-002: Add a single time entry (from 5-step wizard, Live Timer, or Quick Add)
 */
export async function addEntry(data, user) {
  const organizationId = cleanId(data.organizationId || user?.organizationId);
  const dateStr = String(data.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const week = getWeekMeta(dateStr);

  const emp = data.employeeId
    ? await Employee.findById(data.employeeId).lean()
    : await resolveUserEmployee(user, organizationId);
  const employeeId = emp ? String(emp._id) : null;
  const userId = cleanId(user?._id || user?.id);

  const query = buildOwnerQuery({ organizationId, employeeId, userId, weekKey: week.weekKey });
  let ts = await Timesheet.findOne(query);

  if (ts && ts.status === 'LOCKED') {
    const e = new Error('This weekly timesheet is locked and cannot be modified.');
    e.statusCode = 400;
    throw e;
  }

  const hydrated = await hydrateEntryMeta({ ...data, date: dateStr });

  if (!ts) {
    ts = await Timesheet.create({
      organizationId,
      employeeId,
      userId,
      weekKey: week.weekKey,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      weekNumber: week.weekNumber,
      year: week.year,
      status: 'DRAFT',
      expectedHours: 40,
      dailyEntries: [hydrated],
      auditLog: [
        {
          action: 'ENTRY_ADDED',
          byName: actorName(user),
          byUserId: userId,
          fromStatus: '',
          toStatus: 'DRAFT',
          comments: `Logged ${hydrated.hours}h on ${hydrated.projectName} (${hydrated.date})`,
        },
      ],
      createdBy: userId,
    });
  } else {
    if (ts.status === 'REJECTED' || ts.status === 'CHANGES_REQUESTED') {
      ts.status = 'DRAFT';
    }
    ts.dailyEntries.push(hydrated);
    ts.auditLog.push({
      action: 'ENTRY_ADDED',
      byName: actorName(user),
      byUserId: userId,
      fromStatus: ts.status,
      toStatus: ts.status,
      comments: `Logged ${hydrated.hours}h on ${hydrated.projectName} (${hydrated.date})`,
    });
    await ts.save();
  }

  return Timesheet.findById(ts._id)
    .populate('employeeId', EMP_POPULATE)
    .populate('approvedBy', 'name firstName lastName email')
    .lean();
}

export async function updateEntry(timesheetId, entryId, data, user) {
  const ts = await Timesheet.findById(timesheetId);
  if (!ts) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  if (ts.status === 'LOCKED') {
    const e = new Error('Locked timesheets cannot be edited.');
    e.statusCode = 400;
    throw e;
  }

  const entry = ts.dailyEntries.id(entryId);
  if (!entry) {
    const e = new Error('Time entry not found');
    e.statusCode = 404;
    throw e;
  }

  const merged = await hydrateEntryMeta({ ...entry.toObject(), ...data });
  Object.assign(entry, merged);
  if (ts.status === 'REJECTED' || ts.status === 'CHANGES_REQUESTED') {
    ts.status = 'DRAFT';
  }
  ts.auditLog.push({
    action: 'ENTRY_UPDATED',
    byName: actorName(user),
    byUserId: cleanId(user?._id || user?.id),
    fromStatus: ts.status,
    toStatus: ts.status,
    comments: `Updated entry to ${merged.hours}h on ${merged.projectName} (${merged.date})`,
  });
  await ts.save();

  return Timesheet.findById(ts._id).populate('employeeId', EMP_POPULATE).lean();
}

export async function deleteEntry(timesheetId, entryId, user) {
  const ts = await Timesheet.findById(timesheetId);
  if (!ts) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  if (ts.status === 'LOCKED') {
    const e = new Error('Locked timesheets cannot be edited.');
    e.statusCode = 400;
    throw e;
  }

  const entry = ts.dailyEntries.id(entryId);
  if (!entry) {
    const e = new Error('Time entry not found');
    e.statusCode = 404;
    throw e;
  }
  const summary = `${entry.hours}h on ${entry.projectName} (${entry.date})`;
  entry.deleteOne();
  ts.auditLog.push({
    action: 'ENTRY_DELETED',
    byName: actorName(user),
    byUserId: cleanId(user?._id || user?.id),
    fromStatus: ts.status,
    toStatus: ts.status,
    comments: `Removed entry: ${summary}`,
  });
  await ts.save();

  return Timesheet.findById(ts._id).populate('employeeId', EMP_POPULATE).lean();
}

/**
 * TIME-003: Save Weekly Grid Matrix atomically
 * rows: [{ projectId, projectName, taskId, taskTitle, workType, billable, hoursByDate: { 'YYYY-MM-DD': number }, description }]
 */
export async function saveWeeklyGrid(data, user) {
  const organizationId = cleanId(data.organizationId || user?.organizationId);
  const week = getWeekMeta(data.weekStart);
  const emp = data.employeeId
    ? await Employee.findById(data.employeeId).lean()
    : await resolveUserEmployee(user, organizationId);
  const employeeId = emp ? String(emp._id) : null;
  const userId = cleanId(user?._id || user?.id);

  const query = buildOwnerQuery({ organizationId, employeeId, userId, weekKey: week.weekKey });
  let ts = await Timesheet.findOne(query);

  if (ts && ts.status === 'LOCKED') {
    const e = new Error('This weekly timesheet is locked and cannot be edited.');
    e.statusCode = 400;
    throw e;
  }

  const rows = Array.isArray(data.rows) ? data.rows : [];
  const nextDailyEntries = [];
  for (const row of rows) {
    const hoursByDate = row.hoursByDate || {};
    for (const dateKey of week.days) {
      const h = Number(hoursByDate[dateKey] || 0);
      if (h > 0) {
        const hydrated = await hydrateEntryMeta({
          date: dateKey,
          projectId: row.projectId,
          projectName: row.projectName,
          sprintId: row.sprintId,
          sprintName: row.sprintName,
          taskId: row.taskId,
          taskTitle: row.taskTitle,
          workType: row.workType || 'Development',
          hours: h,
          billable: row.billable !== false,
          description: row.description || `${row.taskTitle || row.workType || 'Work'} (${dateKey})`,
          source: 'WEEKLY_GRID',
        });
        nextDailyEntries.push(hydrated);
      }
    }
  }

  if (!ts) {
    ts = await Timesheet.create({
      organizationId,
      employeeId,
      userId,
      weekKey: week.weekKey,
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      weekNumber: week.weekNumber,
      year: week.year,
      status: 'DRAFT',
      expectedHours: 40,
      dailyEntries: nextDailyEntries,
      auditLog: [
        {
          action: 'CREATED',
          byName: actorName(user),
          byUserId: userId,
          fromStatus: '',
          toStatus: 'DRAFT',
          comments: `Saved weekly grid (${nextDailyEntries.length} daily entries)`,
        },
      ],
      createdBy: userId,
    });
  } else {
    if (ts.status === 'REJECTED' || ts.status === 'CHANGES_REQUESTED') {
      ts.status = 'DRAFT';
    }
    ts.dailyEntries = nextDailyEntries;
    ts.auditLog.push({
      action: 'ENTRY_UPDATED',
      byName: actorName(user),
      byUserId: userId,
      fromStatus: ts.status,
      toStatus: ts.status,
      comments: `Updated weekly grid (${nextDailyEntries.length} daily entries)`,
    });
    await ts.save();
  }

  return Timesheet.findById(ts._id).populate('employeeId', EMP_POPULATE).lean();
}

/**
 * TIME-001 Quick Action: Copy Previous Day entries into target date
 */
export async function copyPreviousDay(data, user) {
  const organizationId = cleanId(data.organizationId || user?.organizationId);
  const targetDate = String(data.targetDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const targetWeek = getWeekMeta(targetDate);

  const emp = await resolveUserEmployee(user, organizationId);
  const employeeId = emp ? String(emp._id) : null;
  const userId = cleanId(user?._id || user?.id);

  // Look back up to 7 days across current & previous week
  const prevWeek = getWeekMeta(new Date(new Date(`${targetDate}T12:00:00Z`).getTime() - 7 * 86400000));
  const ownerOr = [];
  if (employeeId) ownerOr.push({ employeeId });
  if (userId) ownerOr.push({ userId });

  const sheets = await Timesheet.find({
    ...(organizationId ? { organizationId } : {}),
    ...(ownerOr.length ? { $or: ownerOr } : {}),
    weekKey: { $in: [targetWeek.weekKey, prevWeek.weekKey] },
  }).lean();

  const allEntries = sheets
    .flatMap((s) => s.dailyEntries || [])
    .filter((e) => e.date < targetDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  if (allEntries.length === 0) {
    const e = new Error('No previous day entries found to copy.');
    e.statusCode = 404;
    throw e;
  }

  const latestPrevDate = allEntries[0].date;
  const toCopy = allEntries.filter((e) => e.date === latestPrevDate);

  let updated = null;
  for (const item of toCopy) {
    updated = await addEntry(
      {
        organizationId,
        date: targetDate,
        projectId: item.projectId,
        projectName: item.projectName,
        sprintId: item.sprintId,
        sprintName: item.sprintName,
        taskId: item.taskId,
        taskTitle: item.taskTitle,
        workType: item.workType,
        startTime: item.startTime,
        endTime: item.endTime,
        hours: item.hours,
        billable: item.billable,
        description: item.description,
        source: 'COPY',
      },
      user
    );
  }
  return { copiedCount: toCopy.length, fromDate: latestPrevDate, timesheet: updated };
}

/**
 * Submit Weekly Timesheet for Manager Approval
 */
export async function submitTimesheet(id, { comments }, user) {
  const ts = await Timesheet.findById(id);
  if (!ts) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  if (ts.status === 'LOCKED' || ts.status === 'APPROVED') {
    const e = new Error('Approved or locked timesheets cannot be resubmitted.');
    e.statusCode = 400;
    throw e;
  }
  if (!ts.dailyEntries || ts.dailyEntries.length === 0) {
    const e = new Error('Add at least one time entry before submitting your timesheet.');
    e.statusCode = 400;
    throw e;
  }

  const prevStatus = ts.status;
  ts.status = 'SUBMITTED';
  ts.submittedAt = new Date();
  ts.submittedByName = actorName(user);
  ts.submissionComments = (comments || '').trim();
  ts.auditLog.push({
    action: prevStatus === 'REJECTED' || prevStatus === 'CHANGES_REQUESTED' ? 'RESUBMITTED' : 'SUBMITTED',
    byName: actorName(user),
    byUserId: cleanId(user?._id || user?.id),
    fromStatus: prevStatus,
    toStatus: 'SUBMITTED',
    comments: ts.submissionComments || `Submitted ${ts.totalHours}h for approval`,
  });
  await ts.save();

  // Upsert linked Approval Center entry for TIMESHEET review
  if (ts.organizationId && (user?._id || user?.id)) {
    try {
      await Approval.findOneAndUpdate(
        { organizationId: ts.organizationId, entityType: 'TIMESHEET', entityId: ts._id },
        {
          organizationId: ts.organizationId,
          entityType: 'TIMESHEET',
          entityId: ts._id,
          entityCode: `TS-${ts.weekKey}`,
          title: `Weekly Timesheet: ${actorName(user)} (${ts.weekKey} · ${ts.totalHours}h)`,
          description: `Total: ${ts.totalHours}h (Billable: ${ts.billableHours}h, Non-Billable: ${ts.nonBillableHours}h). ${ts.submissionComments || ''}`.trim(),
          requestedBy: user._id || user.id,
          requiredRole: 'PROJECT_MANAGER',
          status: 'PENDING',
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error('Failed to sync Timesheet approval record:', err.message);
    }
  }

  return Timesheet.findById(ts._id).populate('employeeId', EMP_POPULATE).lean();
}

/**
 * TIME-005: Manager Approval Decision (APPROVE | REJECT | REQUEST_CHANGES | LOCK)
 */
export async function decideTimesheet(id, { decision, comments }, user) {
  const ts = await Timesheet.findById(id);
  if (!ts) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }

  const act = String(decision || '').toUpperCase();
  const prevStatus = ts.status;
  const note = (comments || '').trim();

  if ((act === 'REJECT' || act === 'REQUEST_CHANGES') && !note) {
    const e = new Error('Comments are required when rejecting or requesting changes.');
    e.statusCode = 400;
    throw e;
  }

  if (act === 'APPROVE') {
    ts.status = 'APPROVED';
    ts.approvedBy = cleanId(user?._id || user?.id);
    ts.approvedByName = actorName(user);
    ts.approvedAt = new Date();
    ts.approvalNotes = note;
    ts.rejectionReason = '';
  } else if (act === 'LOCK') {
    ts.status = 'LOCKED';
    ts.lockedAt = new Date();
    ts.approvalNotes = note || ts.approvalNotes;
  } else if (act === 'REQUEST_CHANGES') {
    ts.status = 'CHANGES_REQUESTED';
    ts.rejectionReason = note;
  } else {
    ts.status = 'REJECTED';
    ts.rejectionReason = note;
  }

  ts.auditLog.push({
    action: act === 'APPROVE' ? 'APPROVED' : act === 'LOCK' ? 'LOCKED' : act === 'REQUEST_CHANGES' ? 'CHANGES_REQUESTED' : 'REJECTED',
    byName: actorName(user),
    byUserId: cleanId(user?._id || user?.id),
    fromStatus: prevStatus,
    toStatus: ts.status,
    comments: note,
  });

  await ts.save();

  // Sync linked Approval Center entry
  if (ts.organizationId) {
    const apprStatus =
      ts.status === 'APPROVED' || ts.status === 'LOCKED'
        ? 'APPROVED'
        : ts.status === 'REJECTED' || ts.status === 'CHANGES_REQUESTED'
        ? 'REJECTED'
        : 'PENDING';
    await Approval.findOneAndUpdate(
      { organizationId: ts.organizationId, entityType: 'TIMESHEET', entityId: ts._id },
      {
        status: apprStatus,
        comments: note || `Timesheet ${ts.status}`,
        decisionBy: cleanId(user?._id || user?.id),
        decisionAt: new Date(),
      }
    ).catch(() => {});
  }

  return Timesheet.findById(ts._id)
    .populate('employeeId', EMP_POPULATE)
    .populate('approvedBy', 'name firstName lastName email')
    .lean();
}

/**
 * TIME-004: Team Timesheets Overview
 */
export async function getTeamTimesheets(filters = {}) {
  const orgId = cleanId(filters.organizationId);
  const deptId = cleanId(filters.departmentId);
  const projectId = cleanId(filters.projectId);
  const week = getWeekMeta(filters.weekStart);

  const empQuery = { ...(orgId ? { organizationId: orgId } : {}), status: { $ne: 'TERMINATED' } };
  if (deptId) empQuery.departmentId = deptId;

  const [employees, sheets] = await Promise.all([
    Employee.find(empQuery)
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean(),
    Timesheet.find({ ...(orgId ? { organizationId: orgId } : {}), weekKey: week.weekKey })
      .populate('employeeId', EMP_POPULATE)
      .lean(),
  ]);

  const sheetByEmp = new Map();
  sheets.forEach((s) => {
    const k = s.employeeId?._id ? String(s.employeeId._id) : s.employeeId ? String(s.employeeId) : null;
    if (k) sheetByEmp.set(k, s);
  });

  // Also include orphan sheets (logged by a User without linked Employee)
  const matchedSheetIds = new Set();

  const members = employees.map((emp) => {
    const sheet = sheetByEmp.get(String(emp._id));
    if (sheet) matchedSheetIds.add(String(sheet._id));

    const entries = (sheet?.dailyEntries || []).filter(
      (e) => !projectId || String(e.projectId) === projectId
    );
    const hoursByDay = {};
    week.days.forEach((d) => (hoursByDay[d] = 0));

    let total = 0;
    let billable = 0;
    entries.forEach((e) => {
      const h = Number(e.hours || 0);
      total += h;
      if (e.billable !== false) billable += h;
      if (e.date in hoursByDay) hoursByDay[e.date] = Math.round((hoursByDay[e.date] + h) * 100) / 100;
    });

    const billablePct = total > 0 ? Math.round((billable / total) * 100) : 0;
    return {
      timesheetId: sheet?._id || null,
      employeeId: emp._id,
      name: empName(emp),
      code: emp.employeeCode || '',
      email: emp.email || '',
      avatarUrl: emp.avatarUrl || '',
      role: emp.designationId?.name || emp.designationId?.title || 'Team Member',
      department: emp.departmentId?.name || 'Unassigned',
      departmentId: emp.departmentId?._id || null,
      hoursByDay,
      totalHours: Math.round(total * 100) / 100,
      billableHours: Math.round(billable * 100) / 100,
      nonBillableHours: Math.round(Math.max(0, total - billable) * 100) / 100,
      billablePercent: billablePct,
      status: sheet?.status || 'NOT_SUBMITTED',
      submittedAt: sheet?.submittedAt || null,
      entries,
      auditLog: sheet?.auditLog || [],
    };
  });

  // Include any sheets created by users without an Employee record
  sheets.forEach((s) => {
    if (matchedSheetIds.has(String(s._id))) return;
    const entries = (s.dailyEntries || []).filter((e) => !projectId || String(e.projectId) === projectId);
    const hoursByDay = {};
    week.days.forEach((d) => (hoursByDay[d] = 0));
    let total = 0;
    let billable = 0;
    entries.forEach((e) => {
      const h = Number(e.hours || 0);
      total += h;
      if (e.billable !== false) billable += h;
      if (e.date in hoursByDay) hoursByDay[e.date] = Math.round((hoursByDay[e.date] + h) * 100) / 100;
    });
    members.push({
      timesheetId: s._id,
      employeeId: s.userId || s._id,
      name: s.submittedByName || 'Organization User',
      code: '',
      email: '',
      avatarUrl: '',
      role: 'Team Member',
      department: 'Organization',
      departmentId: null,
      hoursByDay,
      totalHours: Math.round(total * 100) / 100,
      billableHours: Math.round(billable * 100) / 100,
      nonBillableHours: Math.round(Math.max(0, total - billable) * 100) / 100,
      billablePercent: total > 0 ? Math.round((billable / total) * 100) : 0,
      status: s.status || 'DRAFT',
      submittedAt: s.submittedAt || null,
      entries,
      auditLog: s.auditLog || [],
    });
  });

  const filteredMembers =
    filters.status && filters.status !== 'ALL'
      ? members.filter((m) => m.status === filters.status)
      : members;

  // Project-wise rollup
  const projMap = new Map();
  filteredMembers.forEach((m) => {
    m.entries.forEach((e) => {
      const key = e.projectId ? String(e.projectId) : e.projectName || 'General';
      if (!projMap.has(key)) {
        projMap.set(key, {
          projectId: e.projectId || null,
          projectName: e.projectName || 'General / Internal',
          totalHours: 0,
          billableHours: 0,
          nonBillableHours: 0,
          members: new Set(),
        });
      }
      const p = projMap.get(key);
      const h = Number(e.hours || 0);
      p.totalHours += h;
      if (e.billable !== false) p.billableHours += h;
      else p.nonBillableHours += h;
      p.members.add(m.name);
    });
  });

  const projectWise = Array.from(projMap.values()).map((p) => ({
    projectId: p.projectId,
    projectName: p.projectName,
    totalHours: Math.round(p.totalHours * 100) / 100,
    billableHours: Math.round(p.billableHours * 100) / 100,
    nonBillableHours: Math.round(p.nonBillableHours * 100) / 100,
    memberCount: p.members.size,
  }));

  const auditLog = filteredMembers
    .flatMap((m) =>
      (m.auditLog || []).map((al) => ({
        ...al,
        memberName: m.name,
      }))
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 20);

  const totalHours = Math.round(filteredMembers.reduce((s, m) => s + m.totalHours, 0) * 100) / 100;
  const billableHours = Math.round(filteredMembers.reduce((s, m) => s + m.billableHours, 0) * 100) / 100;
  const nonBillableHours = Math.round(filteredMembers.reduce((s, m) => s + m.nonBillableHours, 0) * 100) / 100;

  return {
    week,
    summary: {
      teamMembers: filteredMembers.length,
      totalHours,
      billableHours,
      nonBillableHours,
      billablePercent: totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0,
      submittedCount: filteredMembers.filter((m) => m.status === 'SUBMITTED' || m.status === 'UNDER_REVIEW').length,
      pendingCount: filteredMembers.filter((m) => m.status === 'DRAFT' || m.status === 'NOT_SUBMITTED').length,
      approvedCount: filteredMembers.filter((m) => m.status === 'APPROVED' || m.status === 'LOCKED').length,
      rejectedCount: filteredMembers.filter((m) => m.status === 'REJECTED' || m.status === 'CHANGES_REQUESTED').length,
    },
    members: filteredMembers,
    projectWise,
    auditLog,
  };
}

/**
 * TIME-006: Timesheet Analytics Engine (100% live MongoDB aggregation)
 */
export async function getAnalytics(filters = {}) {
  const orgId = cleanId(filters.organizationId);
  const projectId = cleanId(filters.projectId);
  const deptId = cleanId(filters.departmentId);
  const employeeId = cleanId(filters.employeeId);

  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const startDate = filters.startDate ? String(filters.startDate).slice(0, 10) : defaultStart;
  const endDate = filters.endDate ? String(filters.endDate).slice(0, 10) : defaultEnd;

  const [sheets, employees, departments] = await Promise.all([
    Timesheet.find({ ...(orgId ? { organizationId: orgId } : {}) })
      .populate('employeeId', EMP_POPULATE)
      .lean(),
    Employee.find({ ...(orgId ? { organizationId: orgId } : {}), status: { $ne: 'TERMINATED' } })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean(),
    Department.find(orgId ? { organizationId: orgId } : {}).lean(),
  ]);

  const deptNameById = new Map();
  departments.forEach((d) => deptNameById.set(String(d._id), d.name));

  const empInfoById = new Map();
  employees.forEach((e) => {
    empInfoById.set(String(e._id), {
      id: String(e._id),
      name: empName(e),
      avatarUrl: e.avatarUrl || '',
      role: e.designationId?.name || e.designationId?.title || 'Team Member',
      departmentId: e.departmentId?._id ? String(e.departmentId._id) : null,
      department: e.departmentId?.name || 'Unassigned',
    });
  });

  // Flatten entries within date range & filters
  const filteredEntries = [];
  sheets.forEach((s) => {
    const eId = s.employeeId?._id ? String(s.employeeId._id) : s.employeeId ? String(s.employeeId) : String(s.userId || s._id);
    const empMeta = empInfoById.get(eId) || {
      id: eId,
      name: s.employeeId ? empName(s.employeeId) : s.submittedByName || 'Member',
      avatarUrl: s.employeeId?.avatarUrl || '',
      role: 'Team Member',
      departmentId: s.employeeId?.departmentId ? String(s.employeeId.departmentId) : null,
      department: s.employeeId?.departmentId ? deptNameById.get(String(s.employeeId.departmentId)) || 'Unassigned' : 'Unassigned',
    };

    if (deptId && empMeta.departmentId !== deptId) return;
    if (employeeId && empMeta.id !== employeeId) return;

    (s.dailyEntries || []).forEach((en) => {
      if (en.date < startDate || en.date > endDate) return;
      if (projectId && String(en.projectId) !== projectId) return;
      filteredEntries.push({ ...en, empMeta });
    });
  });

  let totalHours = 0;
  let billableHours = 0;
  const activeMembers = new Set();
  const activeProjects = new Set();

  const dailyMap = new Map();
  const projectMap = new Map();
  const memberMap = new Map();
  const workTypeMap = new Map();
  const deptMap = new Map();

  filteredEntries.forEach((e) => {
    const h = Number(e.hours || 0);
    const isBill = e.billable !== false;
    totalHours += h;
    if (isBill) billableHours += h;

    activeMembers.add(e.empMeta.id);
    const pKey = e.projectId ? String(e.projectId) : e.projectName || 'General';
    activeProjects.add(pKey);

    // Daily trend
    if (!dailyMap.has(e.date)) dailyMap.set(e.date, { date: e.date, total: 0, billable: 0, nonBillable: 0 });
    const dRow = dailyMap.get(e.date);
    dRow.total += h;
    if (isBill) dRow.billable += h;
    else dRow.nonBillable += h;

    // Project rollup
    if (!projectMap.has(pKey)) {
      projectMap.set(pKey, {
        projectId: e.projectId || null,
        projectName: e.projectName || 'General / Internal',
        totalHours: 0,
        billableHours: 0,
        nonBillableHours: 0,
        members: new Set(),
      });
    }
    const pRow = projectMap.get(pKey);
    pRow.totalHours += h;
    if (isBill) pRow.billableHours += h;
    else pRow.nonBillableHours += h;
    pRow.members.add(e.empMeta.id);

    // Member rollup
    if (!memberMap.has(e.empMeta.id)) {
      memberMap.set(e.empMeta.id, {
        employeeId: e.empMeta.id,
        name: e.empMeta.name,
        avatarUrl: e.empMeta.avatarUrl,
        role: e.empMeta.role,
        department: e.empMeta.department,
        totalHours: 0,
        billableHours: 0,
        nonBillableHours: 0,
      });
    }
    const mRow = memberMap.get(e.empMeta.id);
    mRow.totalHours += h;
    if (isBill) mRow.billableHours += h;
    else mRow.nonBillableHours += h;

    // Work type
    const wt = e.workType || 'Development';
    workTypeMap.set(wt, (workTypeMap.get(wt) || 0) + h);

    // Department
    const dn = e.empMeta.department || 'Unassigned';
    if (!deptMap.has(dn)) deptMap.set(dn, { department: dn, billable: 0, nonBillable: 0, total: 0 });
    const deptRow = deptMap.get(dn);
    deptRow.total += h;
    if (isBill) deptRow.billable += h;
    else deptRow.nonBillable += h;
  });

  const nonBillableHours = Math.max(0, totalHours - billableHours);
  const rangeDays = Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
  const workingDays = Math.max(1, Math.round((rangeDays * 5) / 7));
  const headcount = Math.max(1, activeMembers.size || employees.length);
  const expectedPeriodHours = headcount * workingDays * 8;
  const avgUtilization = expectedPeriodHours > 0 ? Math.min(150, Math.round((totalHours / expectedPeriodHours) * 1000) / 10) : 0;

  const hoursByProject = Array.from(projectMap.values())
    .map((p) => ({
      projectId: p.projectId,
      projectName: p.projectName,
      totalHours: Math.round(p.totalHours * 10) / 10,
      billableHours: Math.round(p.billableHours * 10) / 10,
      nonBillableHours: Math.round(p.nonBillableHours * 10) / 10,
      teamMembers: p.members.size,
      billablePercent: p.totalHours > 0 ? Math.round((p.billableHours / p.totalHours) * 100) : 0,
    }))
    .sort((a, b) => b.totalHours - a.totalHours);

  const hoursByMember = Array.from(memberMap.values())
    .map((m) => {
      const cap = workingDays * 8;
      return {
        ...m,
        totalHours: Math.round(m.totalHours * 10) / 10,
        billableHours: Math.round(m.billableHours * 10) / 10,
        nonBillableHours: Math.round(m.nonBillableHours * 10) / 10,
        utilization: cap > 0 ? Math.round((m.totalHours / cap) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.totalHours - a.totalHours);

  const hoursByWorkType = Array.from(workTypeMap.entries())
    .map(([workType, hrs]) => ({
      workType,
      hours: Math.round(hrs * 10) / 10,
      percent: totalHours > 0 ? Math.round((hrs / totalHours) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.hours - a.hours);

  const departmentHours = Array.from(deptMap.values())
    .map((d) => ({
      department: d.department,
      billable: Math.round(d.billable * 10) / 10,
      nonBillable: Math.round(d.nonBillable * 10) / 10,
      total: Math.round(d.total * 10) / 10,
    }))
    .sort((a, b) => b.total - a.total);

  const dailyTrend = Array.from(dailyMap.values())
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((d) => ({
      date: d.date,
      total: Math.round(d.total * 10) / 10,
      billable: Math.round(d.billable * 10) / 10,
      nonBillable: Math.round(d.nonBillable * 10) / 10,
    }));

  const insights = [];
  if (hoursByProject[0]) {
    const pct = totalHours > 0 ? Math.round((hoursByProject[0].totalHours / totalHours) * 100) : 0;
    insights.push({
      tone: 'info',
      title: `Top Project: ${hoursByProject[0].projectName}`,
      detail: `${hoursByProject[0].totalHours}h logged (${pct}% of total effort).`,
    });
  }
  const nonBillPct = totalHours > 0 ? Math.round((nonBillableHours / totalHours) * 1000) / 10 : 0;
  insights.push({
    tone: nonBillPct > 30 ? 'warning' : 'healthy',
    title: `Non-Billable Ratio: ${nonBillPct}%`,
    detail: nonBillPct > 30 ? 'Exceeds 30% benchmark — review internal/admin hours.' : 'Within healthy delivery benchmark.',
  });
  const lowUtil = hoursByMember.filter((m) => m.utilization < 50).length;
  if (lowUtil > 0) {
    insights.push({
      tone: 'warning',
      title: `${lowUtil} member(s) below 50% logged utilization`,
      detail: 'Follow up for missing timesheet entries or bench allocation.',
    });
  }

  return {
    range: { startDate, endDate },
    summary: {
      totalHours: Math.round(totalHours * 10) / 10,
      billableHours: Math.round(billableHours * 10) / 10,
      nonBillableHours: Math.round(nonBillableHours * 10) / 10,
      billablePercent: totalHours > 0 ? Math.round((billableHours / totalHours) * 1000) / 10 : 0,
      nonBillablePercent: nonBillPct,
      activeTeamMembers: activeMembers.size,
      projectsCount: activeProjects.size,
      avgUtilization,
    },
    dailyTrend,
    hoursByProject,
    hoursByMember,
    hoursByWorkType,
    departmentHours,
    insights,
  };
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (isValidId(filters.organizationId)) query.organizationId = filters.organizationId;
  if (isValidId(filters.employeeId)) query.employeeId = filters.employeeId;
  if (filters.weekKey) query.weekKey = filters.weekKey;
  if (filters.status && filters.status !== 'ALL') query.status = filters.status;

  if (filters.search) {
    const s = String(filters.search).trim();
    query.$or = [
      { notes: { $regex: s, $options: 'i' } },
      { submittedByName: { $regex: s, $options: 'i' } },
      { 'dailyEntries.projectName': { $regex: s, $options: 'i' } },
      { 'dailyEntries.taskTitle': { $regex: s, $options: 'i' } },
    ];
  }

  const [data, total] = await Promise.all([
    Timesheet.find(query)
      .populate('employeeId', EMP_POPULATE)
      .populate('approvedBy', 'name firstName lastName email')
      .sort({ weekKey: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Timesheet.countDocuments(query),
  ]);

  return {
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function get(id) {
  const item = await Timesheet.findById(id)
    .populate('employeeId', EMP_POPULATE)
    .populate('approvedBy', 'name firstName lastName email')
    .lean();

  if (!item) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = cleanId(data.organizationId || user?.organizationId);
  const week = getWeekMeta(data.weekStart || data.weekKey);
  return Timesheet.create({
    ...data,
    organizationId,
    weekKey: data.weekKey || week.weekKey,
    weekStart: data.weekStart || week.weekStart,
    weekEnd: data.weekEnd || week.weekEnd,
    weekNumber: data.weekNumber || week.weekNumber,
    year: data.year || week.year,
    userId: cleanId(data.userId || user?._id || user?.id),
    createdBy: cleanId(user?._id || user?.id),
  });
}

export async function update(id, data) {
  const item = await Timesheet.findById(id);
  if (!item) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  if (item.status === 'LOCKED') {
    const e = new Error('Locked timesheets cannot be modified.');
    e.statusCode = 400;
    throw e;
  }
  Object.assign(item, data);
  await item.save();
  return Timesheet.findById(item._id).populate('employeeId', EMP_POPULATE).lean();
}

export async function remove(id) {
  const item = await Timesheet.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('Timesheet not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
