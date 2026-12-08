import mongoose from 'mongoose';
import { Approval, ApprovalRule, ApprovalDelegation } from '../models/approval.model.js';
import { Allocation } from '../../allocations/models/allocation.model.js';
import { syncResourceAllocation } from '../../allocations/services/allocation.service.js';
import { pagination } from '../../../utils/pagination.js';

function actorName(user) {
  return (
    user?.name ||
    user?.displayName ||
    `${user?.firstName || ''} ${user?.lastName || ''}`.trim() ||
    user?.email ||
    'Approver'
  );
}

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

const DEFAULT_RULES = [
  {
    ruleCode: 'RULE-001',
    name: 'BRD Baseline Sign-off Rule',
    entityType: 'BRD',
    description: 'Requires Project Manager and Director approval for BRD baselines.',
    conditionField: 'commercialImpact',
    conditionOperator: 'GTE',
    conditionValue: '0',
    levels: [
      { level: 1, role: 'PROJECT_MANAGER' },
      { level: 2, role: 'MD' },
    ],
    allowDelegation: true,
    requireComments: false,
    autoEscalateDays: 2,
  },
  {
    ruleCode: 'RULE-002',
    name: 'Weekly Timesheet Approval',
    entityType: 'TIMESHEET',
    description: 'Routes submitted weekly timesheets for manager verification.',
    conditionField: 'timelineImpactDays',
    conditionOperator: 'ALWAYS',
    conditionValue: '0',
    levels: [{ level: 1, role: 'PROJECT_MANAGER' }],
    allowDelegation: true,
    requireComments: false,
    autoEscalateDays: 2,
  },
  {
    ruleCode: 'RULE-003',
    name: 'Over-Allocation Override Gate',
    entityType: 'RESOURCE',
    description: 'Triggered when resource project allocation exceeds 100% capacity.',
    conditionField: 'commercialImpact',
    conditionOperator: 'ALWAYS',
    conditionValue: '100',
    levels: [{ level: 1, role: 'VP' }],
    allowDelegation: true,
    requireComments: true,
    autoEscalateDays: 1,
  },
  {
    ruleCode: 'RULE-004',
    name: 'High-Value Change Request Approval',
    entityType: 'CHANGE_REQUEST',
    description: 'Executive commercial approval for change requests above ₹1,00,000.',
    conditionField: 'commercialImpact',
    conditionOperator: 'GT',
    conditionValue: '100000',
    levels: [
      { level: 1, role: 'PROJECT_MANAGER' },
      { level: 2, role: 'CXO' },
    ],
    allowDelegation: false,
    requireComments: true,
    autoEscalateDays: 2,
  },
];

export async function getSummary(user) {
  const organizationId = user?.organizationId;
  const items = await Approval.find({ organizationId })
    .select('entityType status priority createdAt')
    .lean();

  const byType = {};
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let delegated = 0;
  let changesRequested = 0;

  for (const a of items) {
    byType[a.entityType] = (byType[a.entityType] || 0) + 1;
    if (a.status === 'PENDING' || a.status === 'ESCALATED') pending++;
    else if (a.status === 'APPROVED') approved++;
    else if (a.status === 'REJECTED') rejected++;
    else if (a.status === 'DELEGATED') delegated++;
    else if (a.status === 'CHANGES_REQUESTED') changesRequested++;
  }

  return {
    total: items.length,
    pending,
    approved,
    rejected,
    delegated,
    changesRequested,
    byType,
  };
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = { ...filters };
  if (q.search) {
    const esc = String(q.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { title: { $regex: esc, $options: 'i' } },
      { entityCode: { $regex: esc, $options: 'i' } },
      { description: { $regex: esc, $options: 'i' } },
      { requestedByName: { $regex: esc, $options: 'i' } },
    ];
  }
  if (q.priority && q.priority !== 'ALL') query.priority = q.priority;

  const [data, total] = await Promise.all([
    Approval.find(query)
      .populate('requestedBy', 'name email')
      .populate('decisionBy', 'name email')
      .populate('projectId', 'projectName projectCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Approval.countDocuments(query),
  ]);

  return {
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function get(id) {
  const item = await Approval.findById(id)
    .populate('requestedBy', 'name email')
    .populate('decisionBy', 'name email')
    .populate('projectId', 'projectName projectCode')
    .lean();

  if (!item) {
    const error = new Error('Approval request not found');
    error.statusCode = 404;
    throw error;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = data.organizationId || user?.organizationId;
  const count = await Approval.countDocuments({ organizationId });
  const entityCode = data.entityCode || `APR-${String(count + 1).padStart(4, '0')}`;
  const by = actorName(user);

  return Approval.create({
    ...data,
    organizationId,
    entityId: isValidId(data.entityId) ? data.entityId : new mongoose.Types.ObjectId(),
    projectId: isValidId(data.projectId) ? data.projectId : null,
    entityCode,
    requestedBy: user?._id || user?.id,
    requestedByName: data.requestedByName || by,
    activityLog: [{ action: 'SUBMITTED', byName: by, details: `Submitted ${entityCode} for approval` }],
  });
}

export async function decide(id, { decision, comments, delegatedToId, delegatedToName }, user) {
  const dec = String(decision || '').toUpperCase();
  const statusMap = {
    APPROVE: 'APPROVED',
    REJECT: 'REJECTED',
    ESCALATE: 'ESCALATED',
    REQUEST_CHANGES: 'CHANGES_REQUESTED',
    DELEGATE: 'DELEGATED',
  };
  const status = statusMap[dec] || 'REJECTED';
  const by = actorName(user);

  const updateFields = {
    status,
    comments: comments ?? null,
    decisionBy: user?._id || user?.id,
    decisionByName: by,
    decisionAt: new Date(),
  };
  if (status === 'DELEGATED') {
    updateFields.delegatedToId = isValidId(delegatedToId) ? delegatedToId : null;
    updateFields.delegatedToName = delegatedToName || 'Delegate';
  }

  const item = await Approval.findByIdAndUpdate(
    id,
    {
      $set: updateFields,
      $push: {
        activityLog: {
          action: status,
          byName: by,
          details:
            status === 'DELEGATED'
              ? `Delegated to ${updateFields.delegatedToName}${comments ? ` — ${comments}` : ''}`
              : comments || `Marked as ${status}`,
        },
      },
    },
    { new: true, runValidators: true }
  )
    .populate('requestedBy', 'name email')
    .populate('decisionBy', 'name email')
    .populate('projectId', 'projectName projectCode');

  if (!item) {
    const error = new Error('Approval request not found');
    error.statusCode = 404;
    throw error;
  }

  // Sync linked Over-Allocation Override Request when decided from Approval Center (PRESERVED!)
  if (item.entityType === 'RESOURCE' && item.entityId && (status === 'APPROVED' || status === 'REJECTED')) {
    try {
      const alloc = await Allocation.findById(item.entityId);
      if (alloc) {
        alloc.status = status === 'APPROVED' ? 'ACTIVE' : 'REJECTED';
        alloc.overrideStatus = status;
        alloc.overrideApprovedBy = by;
        alloc.overrideApprovedAt = new Date();
        alloc.overrideDecisionComments = comments || '';
        await alloc.save();
        await syncResourceAllocation(alloc.employeeId, alloc.organizationId);
      }
    } catch (err) {
      console.error('Failed to sync allocation after approval decision:', err.message);
    }
  }

  return item;
}

export async function addComment(id, text, user) {
  const by = actorName(user);
  const item = await Approval.findByIdAndUpdate(
    id,
    {
      $push: {
        discussionComments: { text: String(text || '').trim(), byName: by },
        activityLog: { action: 'COMMENTED', byName: by, details: String(text || '').trim().slice(0, 120) },
      },
    },
    { new: true }
  )
    .populate('requestedBy', 'name email')
    .populate('decisionBy', 'name email')
    .populate('projectId', 'projectName projectCode')
    .lean();

  if (!item) {
    const error = new Error('Approval request not found');
    error.statusCode = 404;
    throw error;
  }
  return item;
}

/* ==================== RULES (APR-005) ==================== */

export async function listRules(user) {
  const organizationId = user?.organizationId;
  const count = await ApprovalRule.countDocuments({ organizationId });
  if (count === 0) {
    await ApprovalRule.insertMany(DEFAULT_RULES.map((r) => ({ ...r, organizationId })));
  }
  return ApprovalRule.find({ organizationId }).sort({ ruleCode: 1, createdAt: -1 }).lean();
}

export async function createRule(body, user) {
  const organizationId = user?.organizationId;
  const count = await ApprovalRule.countDocuments({ organizationId });
  const ruleCode = body.ruleCode || `RULE-${String(count + 1).padStart(3, '0')}`;
  return ApprovalRule.create({
    ...body,
    organizationId,
    ruleCode,
    updatedByName: actorName(user),
  });
}

export async function updateRule(ruleId, body, user) {
  const organizationId = user?.organizationId;
  const patch = { ...body, updatedByName: actorName(user) };
  delete patch._id;
  delete patch.organizationId;
  const item = await ApprovalRule.findOneAndUpdate({ _id: ruleId, organizationId }, { $set: patch }, { new: true }).lean();
  if (!item) {
    const e = new Error('Approval rule not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function deleteRule(ruleId, user) {
  const organizationId = user?.organizationId;
  return ApprovalRule.findOneAndDelete({ _id: ruleId, organizationId }).lean();
}

/* ==================== DELEGATIONS & ESCALATIONS (APR-006) ==================== */

export async function listDelegations(user, query = {}) {
  const organizationId = user?.organizationId;
  const filter = { organizationId };
  if (query.type && query.type !== 'ALL') filter.type = query.type;
  return ApprovalDelegation.find(filter).sort({ createdAt: -1 }).lean();
}

export async function createDelegation(body, user) {
  const organizationId = user?.organizationId;
  const by = actorName(user);
  return ApprovalDelegation.create({
    ...body,
    organizationId,
    fromUserName: body.fromUserName || by,
    toUserId: isValidId(body.toUserId) ? body.toUserId : null,
    createdByName: by,
  });
}

export async function updateDelegation(delId, body, user) {
  const organizationId = user?.organizationId;
  const patch = { ...body };
  delete patch._id;
  delete patch.organizationId;
  return ApprovalDelegation.findOneAndUpdate({ _id: delId, organizationId }, { $set: patch }, { new: true }).lean();
}

export async function deleteDelegation(delId, user) {
  const organizationId = user?.organizationId;
  return ApprovalDelegation.findOneAndDelete({ _id: delId, organizationId }).lean();
}
