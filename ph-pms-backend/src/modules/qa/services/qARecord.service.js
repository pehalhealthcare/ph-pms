import { QARecord } from '../models/qARecord.model.js';
import { TestCase } from '../../test-cases/models/testCase.model.js';
import { TestRun } from '../../test-runs/models/testRun.model.js';
import { Bug } from '../../bugs/models/bug.model.js';
import { Project } from '../../projects/models/project.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

export async function getDashboard(filters = {}) {
  const orgFilter = isValidId(filters.organizationId) ? { organizationId: filters.organizationId } : {};
  const projFilter = isValidId(filters.projectId) ? { projectId: filters.projectId } : {};

  const [testCases, testRuns, bugs, projects] = await Promise.all([
    TestCase.find({ ...orgFilter, ...projFilter }).lean(),
    TestRun.find({ ...orgFilter, ...projFilter }).sort({ createdAt: -1 }).lean(),
    Bug.find({ ...orgFilter, ...projFilter }).sort({ createdAt: -1 }).lean(),
    Project.find(orgFilter).select('projectName projectCode status').lean(),
  ]);

  let passed = 0;
  let failed = 0;
  let blocked = 0;
  let notRun = 0;
  testRuns.forEach((tr) => {
    passed += Number(tr.passed || 0);
    failed += Number(tr.failed || 0);
    blocked += Number(tr.blocked || 0);
    const rem = Math.max(0, Number(tr.totalTests || 0) - Number(tr.passed || 0) - Number(tr.failed || 0) - Number(tr.blocked || 0));
    notRun += rem;
  });

  const executed = passed + failed + blocked;
  const passRate = executed > 0 ? Math.round((passed / executed) * 100) : 0;

  const bugBySeverity = {
    CRITICAL: bugs.filter((b) => b.severity === 'CRITICAL').length,
    HIGH: bugs.filter((b) => b.severity === 'HIGH').length,
    MEDIUM: bugs.filter((b) => b.severity === 'MEDIUM').length,
    LOW: bugs.filter((b) => b.severity === 'LOW').length,
  };

  const openStatuses = ['NEW', 'REPORTED', 'TRIAGED', 'TRIAGE', 'ASSIGNED', 'REOPENED'];
  const inProgressStatuses = ['IN_PROGRESS', 'FIX_IN_PROGRESS', 'READY_FOR_RETEST', 'RETEST'];
  const resolvedStatuses = ['FIXED'];
  const closedStatuses = ['CLOSED', 'DUPLICATE', 'NOT_A_BUG', 'WONT_FIX'];

  const bugByStatus = {
    open: bugs.filter((b) => openStatuses.includes(b.status)).length,
    inProgress: bugs.filter((b) => inProgressStatuses.includes(b.status)).length,
    resolved: bugs.filter((b) => resolvedStatuses.includes(b.status)).length,
    closed: bugs.filter((b) => closedStatuses.includes(b.status)).length,
  };

  // Average resolution time in days for closed/fixed bugs
  const resolvedBugs = bugs.filter((b) => b.closedOn || b.fixedOn);
  const avgResolutionDays =
    resolvedBugs.length > 0
      ? Math.round(
          (resolvedBugs.reduce((sum, b) => {
            const end = new Date(b.closedOn || b.fixedOn).getTime();
            const start = new Date(b.createdAt).getTime();
            return sum + Math.max(0.1, (end - start) / 86400000);
          }, 0) /
            resolvedBugs.length) *
            10
        ) / 10
      : 0;

  // Project-wise QA Summary (QA-007 Panel 2)
  const projectSummary = projects.map((p) => {
    const pid = String(p._id);
    const pCases = testCases.filter((tc) => String(tc.projectId) === pid);
    const pRuns = testRuns.filter((tr) => String(tr.projectId) === pid);
    const pBugs = bugs.filter((b) => String(b.projectId) === pid);
    const pPass = pRuns.reduce((s, r) => s + Number(r.passed || 0), 0);
    const pExec = pRuns.reduce((s, r) => s + Number(r.passed || 0) + Number(r.failed || 0) + Number(r.blocked || 0), 0);
    return {
      projectId: p._id,
      projectName: p.projectName,
      projectCode: p.projectCode || '',
      totalTestCases: pCases.length,
      executed: pExec,
      passRate: pExec > 0 ? Math.round((pPass / pExec) * 100) : 0,
      openBugs: pBugs.filter((b) => openStatuses.includes(b.status)).length,
      inProgressBugs: pBugs.filter((b) => inProgressStatuses.includes(b.status)).length,
      resolvedBugs: pBugs.filter((b) => resolvedStatuses.includes(b.status)).length,
      closedBugs: pBugs.filter((b) => closedStatuses.includes(b.status)).length,
      totalBugs: pBugs.length,
    };
  });

  // Module-wise QA Status (QA-007 Panel 8)
  const modSet = new Set([
    ...testCases.map((tc) => tc.module || 'General'),
    ...bugs.map((b) => b.module || 'General'),
  ]);
  const moduleSummary = Array.from(modSet).map((mod) => {
    const mCases = testCases.filter((tc) => (tc.module || 'General') === mod);
    const mBugs = bugs.filter((b) => (b.module || 'General') === mod);
    return {
      module: mod,
      totalTestCases: mCases.length,
      approvedTestCases: mCases.filter((tc) => tc.status === 'APPROVED').length,
      openBugs: mBugs.filter((b) => openStatuses.includes(b.status)).length,
      inProgressBugs: mBugs.filter((b) => inProgressStatuses.includes(b.status)).length,
      closedBugs: mBugs.filter((b) => closedStatuses.includes(b.status)).length,
      totalBugs: mBugs.length,
    };
  });

  // Test Type breakdown
  const typeMap = new Map();
  testCases.forEach((tc) => {
    const t = tc.testType || 'Functional';
    typeMap.set(t, (typeMap.get(t) || 0) + 1);
  });
  const byTestType = Array.from(typeMap.entries()).map(([testType, count]) => ({ testType, count }));

  // Recent Activity
  const recentActivity = [
    ...bugs.slice(0, 6).map((b) => ({
      type: 'Bug',
      code: b.bugId || 'BUG',
      title: `${b.bugId || 'BUG'} — ${b.title}`,
      by: b.reporterName || 'QA',
      status: b.status,
      timestamp: b.updatedAt || b.createdAt,
      href: `/qa/bugs/${b._id}`,
    })),
    ...testRuns.slice(0, 4).map((tr) => ({
      type: 'Test Run',
      code: tr.runCode || 'TR',
      title: `${tr.runCode || 'TR'} — ${tr.title}`,
      by: tr.executedBy || 'QA',
      status: tr.status,
      timestamp: tr.updatedAt || tr.createdAt,
      href: '/qa/test-runs',
    })),
    ...testCases.slice(0, 4).map((tc) => ({
      type: 'Test Case',
      code: tc.testCaseCode || 'TC',
      title: `${tc.testCaseCode || 'TC'} — ${tc.title}`,
      by: tc.authorName || 'QA',
      status: tc.status,
      timestamp: tc.updatedAt || tc.createdAt,
      href: '/qa/test-cases',
    })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);

  return {
    kpis: {
      totalTestCases: testCases.length,
      totalTestRuns: testRuns.length,
      executed,
      passRate,
      totalBugs: bugs.length,
      openBugs: bugByStatus.open,
      criticalBugs: bugBySeverity.CRITICAL,
      avgResolutionDays,
    },
    executionBreakdown: { passed, failed, blocked, notRun },
    bugBySeverity,
    bugByStatus,
    byTestType,
    projectSummary,
    moduleSummary,
    recentTestRuns: testRuns.slice(0, 6),
    recentActivity,
  };
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const [data, total] = await Promise.all([
    QARecord.find(filters).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    QARecord.countDocuments(filters),
  ]);
  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function get(id) {
  const item = await QARecord.findById(id);
  if (!item) {
    const e = new Error('QARecord not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
export async function create(data, user) {
  return QARecord.create({ ...data, createdBy: user?._id });
}
export async function update(id, data) {
  const item = await QARecord.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!item) {
    const e = new Error('QARecord not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
export async function remove(id) {
  const item = await QARecord.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('QARecord not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
