import { TestCase } from '../models/testCase.model.js';
import { Project } from '../../projects/models/project.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

function actorName(user) {
  return user?.name || user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || 'QA Engineer';
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (isValidId(filters.organizationId)) query.organizationId = filters.organizationId;
  if (isValidId(filters.projectId)) query.projectId = filters.projectId;
  if (filters.module && filters.module !== 'ALL') query.module = filters.module;
  if (filters.priority && filters.priority !== 'ALL') query.priority = filters.priority;
  if (filters.status && filters.status !== 'ALL') query.status = filters.status;
  if (filters.testType && filters.testType !== 'ALL') query.testType = filters.testType;
  if (filters.search) {
    const s = String(filters.search).trim();
    query.$or = [
      { title: { $regex: s, $options: 'i' } },
      { testCaseCode: { $regex: s, $options: 'i' } },
      { module: { $regex: s, $options: 'i' } },
      { description: { $regex: s, $options: 'i' } },
    ];
  }

  const [data, total] = await Promise.all([
    TestCase.find(query)
      .populate('projectId', 'projectName projectCode')
      .populate('requirementId', 'requirementCode title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TestCase.countDocuments(query),
  ]);

  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function get(id) {
  const item = await TestCase.findById(id)
    .populate('projectId', 'projectName projectCode')
    .populate('requirementId', 'requirementCode title')
    .lean();
  if (!item) {
    const e = new Error('TestCase not found');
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

  const count = await TestCase.countDocuments(organizationId ? { organizationId } : {});
  const testCaseCode = data.testCaseCode || `TC-${String(count + 1).padStart(3, '0')}`;

  let projectName = data.projectName || '';
  const projectId = isValidId(data.projectId) ? data.projectId : null;
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select('projectName').lean();
    if (p) projectName = p.projectName;
  }

  const created = await TestCase.create({
    ...data,
    organizationId,
    projectId,
    projectName,
    requirementId: isValidId(data.requirementId) ? data.requirementId : null,
    ownerId: isValidId(data.ownerId) ? data.ownerId : null,
    testCaseCode,
    authorName: data.authorName || actorName(user),
    activityLog: [
      {
        action: 'CREATED',
        byName: actorName(user),
        comments: `Created test case ${testCaseCode}`,
      },
    ],
    createdBy: user?._id || user?.id || null,
  });

  return TestCase.findById(created._id).populate('projectId', 'projectName projectCode').lean();
}

export async function update(id, data, user) {
  const existing = await TestCase.findById(id);
  if (!existing) {
    const e = new Error('TestCase not found');
    e.statusCode = 404;
    throw e;
  }

  const patch = { ...data };
  if ('projectId' in patch) patch.projectId = isValidId(patch.projectId) ? patch.projectId : null;
  if ('requirementId' in patch) patch.requirementId = isValidId(patch.requirementId) ? patch.requirementId : null;
  if ('ownerId' in patch) patch.ownerId = isValidId(patch.ownerId) ? patch.ownerId : null;
  delete patch._id;

  Object.assign(existing, patch);
  existing.activityLog.push({
    action: 'UPDATED',
    byName: actorName(user),
    comments: patch.status ? `Updated test case (Status: ${patch.status})` : 'Updated test case details',
  });
  await existing.save();

  return TestCase.findById(existing._id).populate('projectId', 'projectName projectCode').lean();
}

export async function clone(id, user) {
  const src = await TestCase.findById(id).lean();
  if (!src) {
    const e = new Error('TestCase not found');
    e.statusCode = 404;
    throw e;
  }
  const { _id, testCaseCode, createdAt, updatedAt, activityLog, ...rest } = src;
  return create(
    {
      ...rest,
      title: `${src.title} (Copy)`,
      status: 'DRAFT',
    },
    user
  );
}

export async function remove(id) {
  const item = await TestCase.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('TestCase not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
