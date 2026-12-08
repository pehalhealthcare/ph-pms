import { Bug } from '../models/bug.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

function cleanId(v) {
  return isValidId(v) ? String(v) : null;
}

function actorName(user) {
  return user?.name || user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || 'QA User';
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (isValidId(filters.organizationId)) query.organizationId = filters.organizationId;
  if (isValidId(filters.projectId)) query.projectId = filters.projectId;
  if (isValidId(filters.assigneeId)) query.assigneeId = filters.assigneeId;
  if (filters.module && filters.module !== 'ALL') query.module = filters.module;
  if (filters.severity && filters.severity !== 'ALL') query.severity = filters.severity;
  if (filters.priority && filters.priority !== 'ALL') query.priority = filters.priority;
  if (filters.status && filters.status !== 'ALL') query.status = filters.status;
  if (filters.bugType && filters.bugType !== 'ALL') query.bugType = filters.bugType;
  if (filters.environment && filters.environment !== 'ALL') query.environment = filters.environment;
  if (filters.search) {
    const s = String(filters.search).trim();
    query.$or = [
      { title: { $regex: s, $options: 'i' } },
      { bugId: { $regex: s, $options: 'i' } },
      { module: { $regex: s, $options: 'i' } },
      { description: { $regex: s, $options: 'i' } },
      { assigneeName: { $regex: s, $options: 'i' } },
    ];
  }

  const [data, total] = await Promise.all([
    Bug.find(query)
      .populate('projectId', 'projectName projectCode')
      .populate('assigneeId', 'firstName lastName displayName email avatarUrl')
      .populate('testCaseId', 'testCaseCode title')
      .populate('sprintId', 'name sprintName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Bug.countDocuments(query),
  ]);

  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function get(id) {
  const item = await Bug.findById(id)
    .populate('projectId', 'projectName projectCode')
    .populate('assigneeId', 'firstName lastName displayName email avatarUrl')
    .populate('reporterId', 'firstName lastName displayName email')
    .populate('requirementId', 'requirementCode title')
    .populate('milestoneId', 'milestoneCode title name')
    .populate('sprintId', 'name sprintName')
    .populate('taskId', 'taskCode title')
    .populate('testCaseId', 'testCaseCode title module')
    .populate('testRunId', 'runCode title')
    .lean();

  if (!item) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = cleanId(data.organizationId || user?.organizationId);
  if (!organizationId) {
    const e = new Error('organizationId is required');
    e.statusCode = 400;
    throw e;
  }
  const projectId = cleanId(data.projectId);
  if (!projectId) {
    const e = new Error('projectId is required');
    e.statusCode = 400;
    throw e;
  }

  const count = await Bug.countDocuments({ organizationId });
  const bugId = data.bugId || `BUG-${String(count + 1).padStart(3, '0')}`;

  let projectName = data.projectName || '';
  if (!projectName) {
    const p = await Project.findById(projectId).select('projectName').lean();
    if (p) projectName = p.projectName;
  }

  const assigneeId = cleanId(data.assigneeId);
  let assigneeName = data.assigneeName || '';
  if (assigneeId && !assigneeName) {
    const emp = await Employee.findById(assigneeId).select('displayName firstName lastName').lean();
    if (emp) assigneeName = emp.displayName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
  }

  const created = await Bug.create({
    ...data,
    organizationId,
    projectId,
    projectName,
    bugId,
    requirementId: cleanId(data.requirementId),
    milestoneId: cleanId(data.milestoneId),
    sprintId: cleanId(data.sprintId),
    taskId: cleanId(data.taskId),
    testRunId: cleanId(data.testRunId),
    testCaseId: cleanId(data.testCaseId),
    assigneeId,
    assigneeName,
    reporterId: cleanId(data.reporterId),
    reporterName: data.reporterName || actorName(user),
    status: data.status || 'NEW',
    activityLog: [
      {
        action: 'CREATED',
        byName: actorName(user),
        fromStatus: '',
        toStatus: data.status || 'NEW',
        comments: `Reported ${bugId} with ${data.severity || 'MEDIUM'} severity`,
      },
    ],
    createdBy: cleanId(user?._id || user?.id),
  });

  return get(created._id);
}

export async function update(id, data, user) {
  const bug = await Bug.findById(id);
  if (!bug) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }

  const patch = { ...data };
  ['projectId', 'requirementId', 'milestoneId', 'sprintId', 'taskId', 'testRunId', 'testCaseId', 'assigneeId', 'reporterId'].forEach((f) => {
    if (f in patch) patch[f] = cleanId(patch[f]);
  });
  delete patch._id;
  delete patch.organizationId;

  if (patch.assigneeId && !patch.assigneeName) {
    const emp = await Employee.findById(patch.assigneeId).select('displayName firstName lastName').lean();
    if (emp) patch.assigneeName = emp.displayName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
  }

  const prevStatus = bug.status;
  Object.assign(bug, patch);

  if (patch.status && patch.status !== prevStatus) {
    if (patch.status === 'FIXED') bug.fixedOn = new Date();
    if (patch.status === 'CLOSED') bug.closedOn = new Date();
    if (patch.status === 'REOPENED') bug.reopenCount = (bug.reopenCount || 0) + 1;
    bug.activityLog.push({
      action: 'STATUS_CHANGED',
      byName: actorName(user),
      fromStatus: prevStatus,
      toStatus: patch.status,
      comments: patch.statusReason || patch.resolution || '',
    });
  } else {
    bug.activityLog.push({
      action: 'UPDATED',
      byName: actorName(user),
      fromStatus: bug.status,
      toStatus: bug.status,
      comments: 'Updated bug details',
    });
  }

  await bug.save();
  return get(bug._id);
}

export async function transitionStatus(id, data, user) {
  const bug = await Bug.findById(id);
  if (!bug) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }

  const nextStatus = String(data.status || '').toUpperCase();
  const prevStatus = bug.status;
  bug.status = nextStatus;

  if (data.statusReason !== undefined) bug.statusReason = data.statusReason;
  if (data.rootCause !== undefined) bug.rootCause = data.rootCause;
  if (data.resolution !== undefined) bug.resolution = data.resolution;
  if (data.resolutionCode !== undefined) bug.resolutionCode = data.resolutionCode;
  if (data.fixedVersion !== undefined) bug.fixedVersion = data.fixedVersion;
  if (data.commitPrUrl !== undefined) bug.commitPrUrl = data.commitPrUrl;
  if (data.retestBuildVersion !== undefined) bug.retestBuildVersion = data.retestBuildVersion;
  if (data.retestResult !== undefined) bug.retestResult = data.retestResult;
  if (data.reopenReason !== undefined) bug.reopenReason = data.reopenReason;
  if (data.assigneeId !== undefined) {
    bug.assigneeId = cleanId(data.assigneeId);
    if (bug.assigneeId) {
      const emp = await Employee.findById(bug.assigneeId).select('displayName firstName lastName').lean();
      if (emp) bug.assigneeName = emp.displayName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
    }
  }

  if (nextStatus === 'FIXED') bug.fixedOn = new Date();
  if (nextStatus === 'CLOSED') bug.closedOn = new Date();
  if (nextStatus === 'REOPENED') bug.reopenCount = (bug.reopenCount || 0) + 1;

  bug.activityLog.push({
    action: 'STATUS_CHANGED',
    byName: actorName(user),
    fromStatus: prevStatus,
    toStatus: nextStatus,
    comments: data.comments || data.reopenReason || data.resolution || data.statusReason || '',
  });

  if (data.comments && String(data.comments).trim()) {
    bug.comments.push({
      text: String(data.comments).trim(),
      byName: actorName(user),
      byUserId: cleanId(user?._id || user?.id),
    });
  }

  await bug.save();
  return get(bug._id);
}

export async function addComment(id, { text }, user) {
  const bug = await Bug.findById(id);
  if (!bug) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }
  const clean = String(text || '').trim();
  if (!clean) {
    const e = new Error('Comment text is required');
    e.statusCode = 400;
    throw e;
  }

  bug.comments.push({
    text: clean,
    byName: actorName(user),
    byUserId: cleanId(user?._id || user?.id),
  });
  bug.activityLog.push({
    action: 'COMMENTED',
    byName: actorName(user),
    fromStatus: bug.status,
    toStatus: bug.status,
    comments: clean,
  });
  await bug.save();
  return get(bug._id);
}

export async function clone(id, user) {
  const src = await Bug.findById(id).lean();
  if (!src) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }
  const { _id, bugId, comments, activityLog, createdAt, updatedAt, fixedOn, closedOn, reopenCount, ...rest } = src;
  return create({ ...rest, title: `${src.title} (Copy)`, status: 'NEW' }, user);
}

export async function remove(id) {
  const item = await Bug.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('Bug not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
