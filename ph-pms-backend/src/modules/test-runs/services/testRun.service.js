import { TestRun } from '../models/testRun.model.js';
import { TestCase } from '../../test-cases/models/testCase.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Bug } from '../../bugs/models/bug.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

function actorName(user) {
  return user?.name || user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || 'QA Lead';
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (isValidId(filters.organizationId)) query.organizationId = filters.organizationId;
  if (isValidId(filters.projectId)) query.projectId = filters.projectId;
  if (filters.status && filters.status !== 'ALL') query.status = filters.status;
  if (filters.environment && filters.environment !== 'ALL') query.environment = filters.environment;
  if (filters.search) {
    const s = String(filters.search).trim();
    query.$or = [
      { title: { $regex: s, $options: 'i' } },
      { runCode: { $regex: s, $options: 'i' } },
      { projectName: { $regex: s, $options: 'i' } },
      { releaseVersion: { $regex: s, $options: 'i' } },
    ];
  }

  const [data, total] = await Promise.all([
    TestRun.find(query)
      .populate('projectId', 'projectName projectCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TestRun.countDocuments(query),
  ]);

  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function get(id) {
  const item = await TestRun.findById(id)
    .populate('projectId', 'projectName projectCode')
    .lean();
  if (!item) {
    const e = new Error('TestRun not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = isValidId(data.organizationId)
    ? data.organizationId
    : isValidId(user?.organizationId)
    ? user.organizationId
    : null;

  const count = await TestRun.countDocuments(organizationId ? { organizationId } : {});
  const runCode = data.runCode || `TR-${String(count + 1).padStart(3, '0')}`;

  const projectId = isValidId(data.projectId) ? data.projectId : null;
  let projectName = data.projectName || '';
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select('projectName').lean();
    if (p) projectName = p.projectName;
  }

  let results = Array.isArray(data.results) ? data.results : [];
  // Hydrate from testCaseIds array if provided
  if (results.length === 0 && Array.isArray(data.testCaseIds) && data.testCaseIds.length > 0) {
    const validIds = data.testCaseIds.filter(isValidId);
    const cases = await TestCase.find({ _id: { $in: validIds } }).lean();
    results = cases.map((tc) => ({
      testCaseId: tc._id,
      testCaseCode: tc.testCaseCode || '',
      testCaseTitle: tc.title,
      module: tc.module || 'General',
      priority: tc.priority || 'MEDIUM',
      status: 'NOT_RUN',
      assignedToName: actorName(user),
    }));
  }

  const created = await TestRun.create({
    ...data,
    organizationId,
    projectId,
    projectName,
    runCode,
    executedBy: data.executedBy || actorName(user),
    results,
    status: results.some((r) => r.status !== 'NOT_RUN') ? 'IN_PROGRESS' : data.status || 'NOT_STARTED',
    activityLog: [
      {
        action: 'CREATED',
        byName: actorName(user),
        comments: `Created test run ${runCode} with ${results.length} test case(s)`,
      },
    ],
    createdBy: user?._id || user?.id || null,
  });

  return TestRun.findById(created._id).populate('projectId', 'projectName projectCode').lean();
}

export async function updateResult(runId, resultId, data, user) {
  const run = await TestRun.findById(runId);
  if (!run) {
    const e = new Error('TestRun not found');
    e.statusCode = 404;
    throw e;
  }

  const resItem = run.results.id(resultId);
  if (!resItem) {
    const e = new Error('Test case result not found in run');
    e.statusCode = 404;
    throw e;
  }

  resItem.status = data.status || resItem.status;
  if (data.actualResult !== undefined) resItem.actualResult = data.actualResult;
  if (data.comments !== undefined) resItem.comments = data.comments;
  if (data.evidenceUrl !== undefined) resItem.evidenceUrl = data.evidenceUrl;
  resItem.executedAt = new Date();

  let createdBug = null;
  // 1-Click Log Bug on Failed Test Case (QA-003 Panel 5)
  if (resItem.status === 'FAIL' && data.logBug && run.projectId && run.organizationId) {
    const bugCount = await Bug.countDocuments({ organizationId: run.organizationId });
    const bugCode = `BUG-${String(bugCount + 1).padStart(3, '0')}`;
    createdBug = await Bug.create({
      organizationId: run.organizationId,
      projectId: run.projectId,
      projectName: run.projectName || '',
      bugId: bugCode,
      module: resItem.module || 'General',
      title: data.bugTitle || `Failed Test: ${resItem.testCaseTitle}`,
      description: data.comments || data.actualResult || `Test case ${resItem.testCaseCode} failed during run ${run.runCode}.`,
      actualResult: data.actualResult || '',
      testRunId: run._id,
      testCaseId: resItem.testCaseId || null,
      severity: data.bugSeverity || 'HIGH',
      priority: resItem.priority === 'CRITICAL' ? 'URGENT' : resItem.priority || 'HIGH',
      environment: String(run.environment || 'QA').toUpperCase(),
      foundInVersion: run.releaseVersion || 'v1.0',
      status: 'NEW',
      reporterName: actorName(user),
      activityLog: [
        {
          action: 'CREATED',
          byName: actorName(user),
          toStatus: 'NEW',
          comments: `Auto-logged from failed test run ${run.runCode} (${resItem.testCaseCode})`,
        },
      ],
      createdBy: user?._id || user?.id || null,
    });
    resItem.bugId = createdBug._id;
    resItem.bugCode = bugCode;
  }

  if (run.status === 'NOT_STARTED') {
    run.status = 'IN_PROGRESS';
  }
  run.executedAt = new Date();
  run.activityLog.push({
    action: `TEST_${resItem.status}`,
    byName: actorName(user),
    comments: `${resItem.testCaseCode || resItem.testCaseTitle} marked ${resItem.status}${createdBug ? ` (Logged ${createdBug.bugId})` : ''}`,
  });

  await run.save();
  const updated = await TestRun.findById(run._id).populate('projectId', 'projectName projectCode').lean();
  return { testRun: updated, createdBug };
}

export async function update(id, data, user) {
  const run = await TestRun.findById(id);
  if (!run) {
    const e = new Error('TestRun not found');
    e.statusCode = 404;
    throw e;
  }
  Object.assign(run, data);
  run.activityLog.push({
    action: 'UPDATED',
    byName: actorName(user),
    comments: data.status ? `Test run status changed to ${data.status}` : 'Updated test run',
  });
  await run.save();
  return TestRun.findById(run._id).populate('projectId', 'projectName projectCode').lean();
}

export async function remove(id) {
  const item = await TestRun.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('TestRun not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
