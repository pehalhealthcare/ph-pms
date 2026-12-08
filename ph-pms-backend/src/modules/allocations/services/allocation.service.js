import { Allocation } from '../models/allocation.model.js';
import { Resource } from '../../resources/models/resource.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Approval } from '../../approvals/models/approval.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

const PROJECT_POPULATE = 'projectCode projectName status clientName startDate endDate progress';
const EMP_POPULATE = 'employeeCode name firstName lastName email displayName avatarUrl departmentId designationId';
const NON_ACTIVE_STATUSES = ['CANCELLED', 'RELEASED', 'COMPLETED', 'PENDING_APPROVAL', 'REJECTED'];

function computeAllocatedHours(allocationPercent, startDate, endDate) {
  const pct = Number(allocationPercent || 0);
  if (!startDate || !endDate) {
    return Math.round((pct / 100) * 160);
  }
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return Math.round((pct / 100) * 160);
  }
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  const workingDays = Math.max(1, Math.round((days * 5) / 7));
  return Math.round(workingDays * 8 * (pct / 100));
}

export async function syncResourceAllocation(employeeId, organizationId) {
  if (!employeeId) return;
  try {
    const allocations = await Allocation.find({
      employeeId,
      status: { $nin: NON_ACTIVE_STATUSES },
    }).lean();

    const totalPercent = allocations.reduce((acc, curr) => acc + (Number(curr.allocationPercent) || 0), 0);
    const uniqueProjectIds = new Set(allocations.map((a) => a.projectId?.toString()).filter(Boolean));

    let allocationStatus = 'GREEN';
    if (totalPercent > 100) {
      allocationStatus = 'RED';
    } else if (totalPercent > 80) {
      allocationStatus = 'AMBER';
    }

    const availabilityPercent = Math.max(0, 100 - totalPercent);
    const status = totalPercent === 0 ? 'BENCH' : 'ACTIVE';

    let resDoc = await Resource.findOne({ employeeId });
    if (!resDoc) {
      const emp = await Employee.findById(employeeId).lean();
      resDoc = await Resource.create({
        organizationId: organizationId || emp?.organizationId,
        employeeId,
        departmentId: emp?.departmentId || null,
        designationId: emp?.designationId || null,
        avatarUrl: emp?.avatarUrl || '',
        primarySkill: '',
        secondarySkills: [],
        skillsMatrix: [],
        currentAllocationPercent: totalPercent,
        availabilityPercent,
        allocationStatus,
        activeProjectsCount: uniqueProjectIds.size,
        status,
        benchSince: status === 'BENCH' ? new Date() : null,
        billingRate: Number(emp?.billingRate || 0),
        hourlyCost: Number(emp?.hourlyCostRate || 0),
      });
    } else {
      const wasBench = resDoc.status === 'BENCH';
      resDoc.currentAllocationPercent = totalPercent;
      resDoc.allocationStatus = allocationStatus;
      resDoc.availabilityPercent = availabilityPercent;
      resDoc.activeProjectsCount = uniqueProjectIds.size;
      if (resDoc.status !== 'ON_LEAVE' && resDoc.status !== 'INACTIVE') {
        resDoc.status = status;
      }
      if (status === 'BENCH' && !wasBench) {
        resDoc.benchSince = new Date();
      } else if (status === 'ACTIVE') {
        resDoc.benchSince = null;
      }
      if (organizationId && !resDoc.organizationId) {
        resDoc.organizationId = organizationId;
      }
      await resDoc.save();
    }
  } catch (err) {
    console.error('Failed to sync resource allocation:', err.message);
  }
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (filters.organizationId && mongoose.Types.ObjectId.isValid(String(filters.organizationId))) {
    query.organizationId = filters.organizationId;
  }
  if (filters.projectId && mongoose.Types.ObjectId.isValid(String(filters.projectId))) {
    query.projectId = filters.projectId;
  }
  if (filters.employeeId && mongoose.Types.ObjectId.isValid(String(filters.employeeId))) {
    query.employeeId = filters.employeeId;
  }
  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }
  if (filters.activityType && filters.activityType !== 'ALL') {
    query.activityType = filters.activityType;
  }

  const [data, total] = await Promise.all([
    Allocation.find(query)
      .populate('projectId', PROJECT_POPULATE)
      .populate('employeeId', EMP_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Allocation.countDocuments(query),
  ]);
  return {
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function get(id) {
  const item = await Allocation.findById(id)
    .populate('projectId', PROJECT_POPULATE)
    .populate('employeeId', EMP_POPULATE);

  if (!item) {
    const e = new Error('Allocation not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = data.organizationId || user?.organizationId;

  // Resolve resourceId -> employeeId transparently
  let employeeId = data.employeeId;
  if (!employeeId && data.resourceId && mongoose.Types.ObjectId.isValid(String(data.resourceId))) {
    const resDoc = await Resource.findById(data.resourceId).lean();
    if (resDoc?.employeeId) {
      employeeId = resDoc.employeeId;
    }
  } else if (employeeId && mongoose.Types.ObjectId.isValid(String(employeeId))) {
    const resDoc = await Resource.findById(employeeId).lean();
    if (resDoc?.employeeId) {
      employeeId = resDoc.employeeId;
    }
  }

  // Check current active allocation load for over-allocation rule
  const existingActive = await Allocation.find({
    employeeId,
    status: { $nin: NON_ACTIVE_STATUSES },
  }).lean();
  const currentPercent = existingActive.reduce((sum, a) => sum + (Number(a.allocationPercent) || 0), 0);
  const requestedPercent = Number(data.allocationPercent || 0);
  const projectedPercent = currentPercent + requestedPercent;

  const allocatedHours =
    data.allocatedHours != null && Number(data.allocatedHours) > 0
      ? Number(data.allocatedHours)
      : computeAllocatedHours(requestedPercent, data.startDate, data.endDate);

  const isOver = projectedPercent > 100;
  const wantsApprovalWorkflow = isOver && (data.requestOverrideApproval === true || !data.overrideApprovedBy);

  const payload = {
    ...data,
    employeeId,
    allocatedHours,
    organizationId,
    projectedUtilizationPercent: projectedPercent,
    createdBy: user?._id || user?.id,
  };

  if (wantsApprovalWorkflow) {
    payload.status = 'PENDING_APPROVAL';
    payload.isOverAllocationOverride = true;
    payload.overrideStatus = 'PENDING';
    payload.overrideJustification = (data.overrideJustification || data.notes || '').trim();
    payload.overrideImpactAssessment = (data.overrideImpactAssessment || 'No major impact on delivery').trim();
    payload.overrideApprovedBy = null;
  } else if (isOver && data.overrideApprovedBy) {
    payload.isOverAllocationOverride = true;
    payload.overrideStatus = 'APPROVED';
    payload.overrideApprovedAt = new Date();
    payload.overrideJustification = (data.overrideJustification || data.notes || '').trim();
    payload.overrideImpactAssessment = (data.overrideImpactAssessment || 'No major impact on delivery').trim();
  }

  const created = await Allocation.create(payload);

  // Route pending over-allocation override request to Approval Center
  if (wantsApprovalWorkflow && organizationId && (user?._id || user?.id)) {
    try {
      const [emp, proj] = await Promise.all([
        Employee.findById(employeeId).select('displayName firstName lastName employeeCode').lean(),
        Project.findById(data.projectId).select('projectName projectCode').lean(),
      ]);
      const empName =
        emp?.displayName || `${emp?.firstName || ''} ${emp?.lastName || ''}`.trim() || 'Resource';
      const projName = proj?.projectName || 'Project';

      const approval = await Approval.create({
        organizationId,
        entityType: 'RESOURCE',
        entityId: created._id,
        entityCode: emp?.employeeCode || proj?.projectCode || 'RES-OVERRIDE',
        title: `Over-Allocation Override: ${empName} on ${projName} (${projectedPercent}%)`,
        description: `Requested +${requestedPercent}% (Projected total: ${projectedPercent}%). Impact: ${payload.overrideImpactAssessment}. Justification: ${payload.overrideJustification || 'Not provided'}`,
        projectId: data.projectId || null,
        requestedBy: user?._id || user?.id,
        requiredRole: 'PROJECT_MANAGER',
        status: 'PENDING',
      });
      created.approvalId = approval._id;
      await created.save();
    } catch (err) {
      console.error('Failed to create Approval record for over-allocation override:', err.message);
    }
  }

  await syncResourceAllocation(employeeId, organizationId);

  return Allocation.findById(created._id)
    .populate('projectId', PROJECT_POPULATE)
    .populate('employeeId', EMP_POPULATE);
}

export async function decideOverride(id, { decision, comments }, user) {
  const existing = await Allocation.findById(id);
  if (!existing) {
    const e = new Error('Allocation not found');
    e.statusCode = 404;
    throw e;
  }

  const normalized = String(decision || '').toUpperCase();
  const approved = normalized === 'APPROVE' || normalized === 'APPROVED';

  existing.status = approved ? 'ACTIVE' : 'REJECTED';
  existing.overrideStatus = approved ? 'APPROVED' : 'REJECTED';
  existing.overrideApprovedBy =
    user?.name || user?.displayName || user?.email || 'Manager';
  existing.overrideApprovedAt = new Date();
  existing.overrideDecisionComments = comments || '';
  await existing.save();

  // Keep linked Approval Center record in sync
  if (existing.approvalId) {
    await Approval.findByIdAndUpdate(existing.approvalId, {
      status: approved ? 'APPROVED' : 'REJECTED',
      comments: comments || (approved ? 'Override approved' : 'Override rejected'),
      decisionBy: user?._id || user?.id || null,
      decisionAt: new Date(),
    }).catch(() => {});
  }

  await syncResourceAllocation(existing.employeeId, existing.organizationId);

  return Allocation.findById(existing._id)
    .populate('projectId', PROJECT_POPULATE)
    .populate('employeeId', EMP_POPULATE);
}

export async function update(id, data) {
  const existing = await Allocation.findById(id);
  if (!existing) {
    const e = new Error('Allocation not found');
    e.statusCode = 404;
    throw e;
  }

  const patch = { ...data };
  if (patch.allocationPercent !== undefined || patch.startDate !== undefined || patch.endDate !== undefined) {
    if (patch.allocatedHours === undefined) {
      patch.allocatedHours = computeAllocatedHours(
        patch.allocationPercent ?? existing.allocationPercent,
        patch.startDate ?? existing.startDate,
        patch.endDate ?? existing.endDate
      );
    }
  }

  const item = await Allocation.findByIdAndUpdate(id, patch, {
    new: true,
    runValidators: true,
  })
    .populate('projectId', PROJECT_POPULATE)
    .populate('employeeId', EMP_POPULATE);

  await syncResourceAllocation(item.employeeId?._id || item.employeeId, item.organizationId);

  return item;
}

export async function remove(id) {
  const item = await Allocation.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('Allocation not found');
    e.statusCode = 404;
    throw e;
  }

  await syncResourceAllocation(item.employeeId, item.organizationId);

  return item;
}
