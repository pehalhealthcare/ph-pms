import { Capacity } from '../models/capacity.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { Resource } from '../../resources/models/resource.model.js';
import { Department } from '../../departments/models/department.model.js';
import { Allocation } from '../../allocations/models/allocation.model.js';
import { Leave } from '../../leaves/models/leave.model.js';
import { Milestone } from '../../milestones/models/milestone.model.js';
import { Project } from '../../projects/models/project.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

function isValidId(val) {
  return Boolean(val && mongoose.Types.ObjectId.isValid(String(val)));
}

function empDisplayName(emp) {
  if (!emp) return 'Team Member';
  return (
    emp.displayName ||
    emp.name ||
    `${emp.firstName || ''} ${emp.lastName || ''}`.trim() ||
    emp.email ||
    'Team Member'
  );
}

function getMonthBounds(monthStr) {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed
  if (monthStr && /^\d{4}-\d{2}$/.test(String(monthStr))) {
    const [y, m] = String(monthStr).split('-').map(Number);
    if (y > 2000 && m >= 1 && m <= 12) {
      year = y;
      month = m - 1;
    }
  }
  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
  return { year, month, start, end, daysInMonth: end.getDate() };
}

function getWeeksOfMonth(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const shortMonth = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month];
  const ranges = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28],
    [29, daysInMonth],
  ];
  return ranges
    .filter(([s]) => s <= daysInMonth)
    .map(([s, e], idx) => {
      const clampedEnd = Math.min(e, daysInMonth);
      return {
        key: `W${idx + 1}`,
        label: `${s}-${clampedEnd} ${shortMonth}`,
        start: new Date(year, month, s, 0, 0, 0, 0),
        end: new Date(year, month, clampedEnd, 23, 59, 59, 999),
      };
    });
}

function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = aStart ? new Date(aStart).getTime() : 0;
  const e1 = aEnd ? new Date(aEnd).getTime() : Number.MAX_SAFE_INTEGER;
  const s2 = bStart.getTime();
  const e2 = bEnd.getTime();
  return s1 <= e2 && e1 >= s2;
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);
  const query = {};
  if (isValidId(filters.organizationId)) query.organizationId = filters.organizationId;
  if (isValidId(filters.employeeId)) query.employeeId = filters.employeeId;
  if (isValidId(filters.departmentId)) query.departmentId = filters.departmentId;

  const [data, total] = await Promise.all([
    Capacity.find(query)
      .populate('employeeId', 'employeeCode name firstName lastName email displayName')
      .populate('departmentId', 'name code')
      .populate('createdBy', 'name firstName lastName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Capacity.countDocuments(query),
  ]);
  return {
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function get(id) {
  const item = await Capacity.findById(id)
    .populate('employeeId', 'employeeCode name firstName lastName email displayName')
    .populate('departmentId', 'name code');
  if (!item) {
    const e = new Error('Capacity record not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function create(data, user) {
  const organizationId = data.organizationId || user?.organizationId;
  const payload = { ...data, organizationId, createdBy: user?._id || user?.id };
  if (!isValidId(payload.employeeId)) payload.employeeId = null;
  if (!isValidId(payload.departmentId)) payload.departmentId = null;

  const created = await Capacity.create(payload);
  return Capacity.findById(created._id)
    .populate('employeeId', 'employeeCode name firstName lastName email displayName')
    .populate('departmentId', 'name code')
    .populate('createdBy', 'name firstName lastName email');
}

export async function update(id, data) {
  const item = await Capacity.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (!item) {
    const e = new Error('Capacity record not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

export async function remove(id) {
  const item = await Capacity.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('Capacity record not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}

/**
 * CAP-001: Team Capacity Engine
 * Real-time capacity aggregation across employees, resources, departments, allocations, leaves, and adjustments.
 */
export async function getTeamCapacity(filters = {}) {
  const orgFilter = isValidId(filters.organizationId) ? { organizationId: filters.organizationId } : {};
  const deptFilter = isValidId(filters.departmentId) ? { departmentId: filters.departmentId } : {};
  const { year, month, start, end } = getMonthBounds(filters.month);

  const [employees, resources, departments, allocations, adjustments] = await Promise.all([
    Employee.find({ ...orgFilter, ...deptFilter, status: { $ne: 'TERMINATED' } })
      .populate('departmentId', 'name code')
      .populate('designationId', 'name title')
      .lean(),
    Resource.find({ ...orgFilter, ...deptFilter })
      .populate('departmentId', 'name code')
      .populate('designationId', 'name title')
      .lean(),
    Department.find(orgFilter).lean(),
    Allocation.find({
      ...orgFilter,
      status: { $nin: ['CANCELLED', 'RELEASED'] },
    })
      .populate('projectId', 'projectName projectCode status')
      .lean(),
    Capacity.find({ ...orgFilter, adjustmentType: { $ne: 'SNAPSHOT' } })
      .populate('employeeId', 'employeeCode firstName lastName displayName')
      .populate('departmentId', 'name')
      .populate('createdBy', 'name firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(25)
      .lean(),
  ]);

  const employeeIds = employees.map((e) => e._id);
  const leaves = employeeIds.length
    ? await Leave.find({
        employeeId: { $in: employeeIds },
        status: { $in: ['APPROVED', 'CONFIRMED', 'Approved'] },
      }).lean()
    : [];

  const resourceByEmp = new Map();
  resources.forEach((r) => resourceByEmp.set(String(r.employeeId), r));

  const allocsByEmp = new Map();
  allocations.forEach((a) => {
    const eId = String(a.employeeId);
    if (!allocsByEmp.has(eId)) allocsByEmp.set(eId, []);
    allocsByEmp.get(eId).push(a);
  });

  const leaveDaysByEmp = new Map();
  leaves.forEach((l) => {
    if (l.startDate && !rangesOverlap(l.startDate, l.endDate || l.startDate, start, end)) return;
    const eId = String(l.employeeId);
    leaveDaysByEmp.set(eId, (leaveDaysByEmp.get(eId) || 0) + (Number(l.days ?? l.totalDays ?? 1) || 0));
  });

  const adjHoursByEmp = new Map();
  adjustments.forEach((adj) => {
    if (!adj.employeeId) return;
    const eId = String(adj.employeeId._id || adj.employeeId);
    const delta =
      adj.adjustmentType === 'REDUCE_CAPACITY'
        ? -Math.abs(Number(adj.adjustmentHours || 0))
        : Math.abs(Number(adj.adjustmentHours || 0));
    adjHoursByEmp.set(eId, (adjHoursByEmp.get(eId) || 0) + delta);
  });

  // Build per-member capacity rows
  const workingDaysPerMonth = 22;
  const teamMembers = employees.map((emp) => {
    const eId = String(emp._id);
    const res = resourceByEmp.get(eId);
    const hrsPerDay = Number(res?.workingHoursPerDay || 8);
    const baseMonthlyHrs = Number(res?.monthlyCapacityHours || workingDaysPerMonth * hrsPerDay);
    const leaveDays = leaveDaysByEmp.get(eId) || 0;
    const leaveHrs = Math.round(leaveDays * hrsPerDay);
    const adjHrs = adjHoursByEmp.get(eId) || 0;
    const capacityHours = Math.max(0, Math.round(baseMonthlyHrs - leaveHrs + adjHrs));

    const empAllocs = (allocsByEmp.get(eId) || []).filter((a) =>
      rangesOverlap(a.startDate, a.endDate, start, end)
    );
    const totalAllocPct = empAllocs.reduce((sum, a) => sum + Number(a.allocationPercent || 0), 0);
    const allocatedHours = Math.round((totalAllocPct / 100) * capacityHours);
    const availableHours = Math.max(0, capacityHours - allocatedHours);
    const utilization = capacityHours > 0 ? Math.round((allocatedHours / capacityHours) * 100) : 0;

    let status = 'OPTIMAL';
    if (utilization > 100) status = 'OVERALLOCATED';
    else if (utilization > 80) status = 'HIGH';
    else if (utilization === 0) status = 'BENCH';

    return {
      id: res?._id || emp._id,
      resourceId: res?._id || null,
      employeeId: emp._id,
      name: empDisplayName(emp),
      code: emp.employeeCode || '',
      email: emp.email || '',
      role: emp.designationId?.name || emp.designationId?.title || res?.designationId?.name || 'Member',
      departmentId: emp.departmentId?._id || res?.departmentId?._id || null,
      department: emp.departmentId?.name || res?.departmentId?.name || 'Unassigned',
      capacityHours,
      allocatedHours,
      availableHours,
      leaveDays,
      leaveHours: leaveHrs,
      allocationPercent: totalAllocPct,
      utilizationPercent: utilization,
      status,
      projects: empAllocs.map((a) => ({
        id: a._id,
        projectId: a.projectId?._id || a.projectId,
        projectName: a.projectId?.projectName || 'Project',
        projectCode: a.projectId?.projectCode || '',
        percent: Number(a.allocationPercent || 0),
        role: a.role || 'Developer',
      })),
    };
  });

  const totalMembers = teamMembers.length;
  const totalCapacityHours = teamMembers.reduce((s, m) => s + m.capacityHours, 0);
  const totalAllocatedHours = teamMembers.reduce((s, m) => s + m.allocatedHours, 0);
  const totalAvailableHours = Math.max(0, totalCapacityHours - totalAllocatedHours);
  const utilizationRate = totalCapacityHours > 0 ? Math.round((totalAllocatedHours / totalCapacityHours) * 100) : 0;
  const overallocatedCount = teamMembers.filter((m) => m.utilizationPercent > 100).length;
  const availableMembersCount = teamMembers.filter((m) => m.utilizationPercent < 80).length;
  const totalLeaveHours = teamMembers.reduce((s, m) => s + m.leaveHours, 0);

  // Department breakdown from real departments + Unassigned if needed
  const deptMap = new Map();
  departments.forEach((d) => {
    deptMap.set(String(d._id), {
      departmentId: d._id,
      departmentName: d.name,
      headcount: 0,
      capacityHours: 0,
      allocatedHours: 0,
      availableHours: 0,
      utilizationRate: 0,
      status: 'OPTIMAL',
    });
  });

  teamMembers.forEach((m) => {
    const key = m.departmentId ? String(m.departmentId) : 'UNASSIGNED';
    if (!deptMap.has(key)) {
      deptMap.set(key, {
        departmentId: m.departmentId,
        departmentName: m.department || 'Unassigned',
        headcount: 0,
        capacityHours: 0,
        allocatedHours: 0,
        availableHours: 0,
        utilizationRate: 0,
        status: 'OPTIMAL',
      });
    }
    const row = deptMap.get(key);
    row.headcount += 1;
    row.capacityHours += m.capacityHours;
    row.allocatedHours += m.allocatedHours;
    row.availableHours += m.availableHours;
  });

  const departmentBreakdown = Array.from(deptMap.values())
    .filter((d) => d.headcount > 0 || departments.length > 0)
    .map((d) => {
      const util = d.capacityHours > 0 ? Math.round((d.allocatedHours / d.capacityHours) * 100) : 0;
      return {
        ...d,
        utilizationRate: util,
        status: util > 100 ? 'OVERALLOCATED' : util > 80 ? 'HIGH' : util === 0 ? 'BENCH' : 'OPTIMAL',
      };
    });

  // Live capacity alerts
  const alerts = [];
  teamMembers
    .filter((m) => m.utilizationPercent > 100)
    .forEach((m) => {
      alerts.push({
        severity: 'CRITICAL',
        title: `${m.name} is over-allocated (${m.utilizationPercent}%)`,
        detail: `${m.allocatedHours}h allocated against ${m.capacityHours}h capacity across ${m.projects.length} project(s).`,
        employeeId: m.employeeId,
      });
    });
  teamMembers
    .filter((m) => m.utilizationPercent >= 85 && m.utilizationPercent <= 100)
    .slice(0, 5)
    .forEach((m) => {
      alerts.push({
        severity: 'WARNING',
        title: `${m.name} nearing capacity (${m.utilizationPercent}%)`,
        detail: `Only ${m.availableHours}h remaining available this month.`,
        employeeId: m.employeeId,
      });
    });
  const benchMembers = teamMembers.filter((m) => m.utilizationPercent === 0);
  if (benchMembers.length > 0) {
    alerts.push({
      severity: 'INFO',
      title: `${benchMembers.length} resource(s) currently on bench`,
      detail: `${benchMembers.slice(0, 3).map((b) => b.name).join(', ')}${benchMembers.length > 3 ? ` +${benchMembers.length - 3} more` : ''} ready for allocation.`,
    });
  }

  // PHEOS 80% net effective reference figures
  const totalNominalHours = totalMembers * 26 * 9;
  const netEffectiveTeamHours = Math.round(totalCapacityHours * 0.8);

  return {
    period: 'MONTHLY',
    month: `${year}-${String(month + 1).padStart(2, '0')}`,
    totalEngineeringHeadcount: totalMembers,
    summary: {
      totalMembers,
      totalCapacityHours,
      totalAllocatedHours,
      totalAvailableHours,
      utilizationRate,
      overallocatedCount,
      availableMembersCount,
      status: utilizationRate > 100 ? 'RED' : utilizationRate > 80 ? 'AMBER' : 'GREEN',
    },
    nominalStandard: {
      workWeekDays: 6,
      nominalHoursPerDay: 9,
      weeklyNominalHours: 54,
      totalNominalHours,
    },
    deductions: {
      gazettedHolidaysCount: 1,
      holidayDeductionHours: totalMembers * 8,
      approvedLeavesCount: leaves.length,
      leaveDeductionHours: totalLeaveHours,
    },
    netEffectiveCapacity: {
      deliveryFactor: '80%',
      netEffectiveHoursPerDay: 7.2,
      weeklyEffectiveHoursPerPerson: 43.2,
      monthlyEffectiveHoursPerPerson: totalMembers > 0 ? Math.round(totalCapacityHours / totalMembers) : 176,
      totalTeamNetEffectiveHours: totalCapacityHours || netEffectiveTeamHours,
    },
    workload: {
      totalAllocatedHours,
      availableCapacityHours: totalAvailableHours,
      utilizationRate,
      status: utilizationRate > 100 ? 'RED' : utilizationRate > 80 ? 'AMBER' : 'GREEN',
    },
    departmentBreakdown,
    teamMembers,
    alerts,
    adjustments,
  };
}

/**
 * CAP-002: Individual Capacity Engine
 * Real per-resource capacity, allocations, leaves, weekly trend (W1-W5), and adjustment history.
 */
export async function getIndividualCapacity(filters = {}) {
  const orgFilter = isValidId(filters.organizationId) ? { organizationId: filters.organizationId } : {};
  const deptFilter = isValidId(filters.departmentId) ? { departmentId: filters.departmentId } : {};
  const { year, month, start, end } = getMonthBounds(filters.month);
  const weeks = getWeeksOfMonth(year, month);

  const [employees, resources, allocations, adjustments] = await Promise.all([
    Employee.find({ ...orgFilter, ...deptFilter, status: { $ne: 'TERMINATED' } })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean(),
    Resource.find({ ...orgFilter, ...deptFilter }).lean(),
    Allocation.find({
      ...orgFilter,
      status: { $nin: ['CANCELLED', 'RELEASED'] },
    })
      .populate('projectId', 'projectName projectCode status')
      .lean(),
    Capacity.find({ ...orgFilter, adjustmentType: { $ne: 'SNAPSHOT' } })
      .populate('createdBy', 'name firstName lastName email')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const employeeIds = employees.map((e) => e._id);
  const leaves = employeeIds.length
    ? await Leave.find({ employeeId: { $in: employeeIds } }).sort({ startDate: -1 }).lean()
    : [];

  const resourceByEmp = new Map();
  resources.forEach((r) => resourceByEmp.set(String(r.employeeId), r));

  const allocMap = new Map();
  allocations.forEach((a) => {
    const eId = String(a.employeeId);
    if (!allocMap.has(eId)) allocMap.set(eId, []);
    allocMap.get(eId).push(a);
  });

  const leaveMap = new Map();
  leaves.forEach((l) => {
    const eId = String(l.employeeId);
    if (!leaveMap.has(eId)) leaveMap.set(eId, []);
    leaveMap.get(eId).push(l);
  });

  const adjMap = new Map();
  adjustments.forEach((adj) => {
    if (!adj.employeeId) return;
    const eId = String(adj.employeeId);
    if (!adjMap.has(eId)) adjMap.set(eId, []);
    adjMap.get(eId).push(adj);
  });

  return employees.map((emp) => {
    const eId = String(emp._id);
    const res = resourceByEmp.get(eId);
    const userAllocs = allocMap.get(eId) || [];
    const monthAllocs = userAllocs.filter((a) => rangesOverlap(a.startDate, a.endDate, start, end));
    const userLeaves = leaveMap.get(eId) || [];
    const approvedMonthLeaves = userLeaves.filter(
      (l) =>
        ['APPROVED', 'CONFIRMED', 'Approved'].includes(l.status) &&
        (!l.startDate || rangesOverlap(l.startDate, l.endDate || l.startDate, start, end))
    );
    const userLeaveDays = approvedMonthLeaves.reduce((s, l) => s + Number(l.days ?? l.totalDays ?? 1), 0);

    const hrsPerDay = Number(res?.workingHoursPerDay || 8);
    const daysPerWeek = Number(res?.workingDaysPerWeek || 5);
    const baseMonthly = Number(res?.monthlyCapacityHours || 22 * hrsPerDay);
    const leaveHours = Math.round(userLeaveDays * hrsPerDay);
    const userAdjs = adjMap.get(eId) || [];
    const adjDelta = userAdjs.reduce(
      (s, a) => s + (a.adjustmentType === 'REDUCE_CAPACITY' ? -Math.abs(Number(a.adjustmentHours || 0)) : Math.abs(Number(a.adjustmentHours || 0))),
      0
    );

    const netCapacity = Math.max(0, Math.round(baseMonthly - leaveHours + adjDelta));
    const totalAllocPercent = monthAllocs.reduce((sum, a) => sum + Number(a.allocationPercent || 0), 0);
    const committedHours = Math.round((totalAllocPercent / 100) * netCapacity);
    const remainingHours = Math.max(0, netCapacity - committedHours);

    const weeklyCapacity = hrsPerDay * daysPerWeek;
    const weeklyTrend = weeks.map((w) => {
      const weekAllocs = userAllocs.filter((a) => rangesOverlap(a.startDate, a.endDate, w.start, w.end));
      const pct = weekAllocs.reduce((s, a) => s + Number(a.allocationPercent || 0), 0);
      const allocHrs = Math.round((pct / 100) * weeklyCapacity);
      return {
        week: w.key,
        label: w.label,
        capacityHours: weeklyCapacity,
        allocatedHours: allocHrs,
        utilizationPercent: pct,
      };
    });

    let tone = 'GREEN';
    if (totalAllocPercent > 100) tone = 'RED';
    else if (totalAllocPercent > 80) tone = 'AMBER';
    else if (totalAllocPercent === 0) tone = 'BENCH';

    return {
      id: emp._id,
      resourceId: res?._id || null,
      name: empDisplayName(emp),
      code: emp.employeeCode || '',
      email: emp.email || '',
      phone: res?.phone || emp.phone || '',
      location: res?.location || emp.location || '',
      employmentType: res?.employmentType || emp.employmentType || 'FULL_TIME',
      timeZone: res?.timeZone || emp.timeZone || 'Asia/Kolkata',
      department: emp.departmentId?.name || 'Unassigned',
      designation: emp.designationId?.name || emp.designationId?.title || 'Member',
      workingHoursPerDay: hrsPerDay,
      workingDaysPerWeek: daysPerWeek,
      workingDays: res?.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      nominalHoursPerDay: hrsPerDay,
      effectiveHoursPerDay: Number((hrsPerDay * 0.8).toFixed(1)),
      nominalMonthlyHours: baseMonthly,
      leaveDays: userLeaveDays,
      leaveHours,
      netEffectiveCapacityHours: netCapacity,
      committedDeliveryHours: committedHours,
      remainingAvailableHours: remainingHours,
      allocationPercent: totalAllocPercent,
      activeProjectsCount: monthAllocs.length,
      status: tone,
      allocations: monthAllocs.map((a) => ({
        id: a._id,
        projectId: a.projectId?._id || a.projectId,
        project: a.projectId?.projectName || 'Project',
        code: a.projectId?.projectCode || '',
        role: a.role || 'Developer',
        percent: Number(a.allocationPercent || 0),
        hours: Math.round((Number(a.allocationPercent || 0) / 100) * netCapacity),
        startDate: a.startDate,
        endDate: a.endDate,
        status: a.status,
      })),
      leaves: userLeaves.map((l) => ({
        id: l._id,
        leaveType: l.leaveType || 'Leave',
        startDate: l.startDate,
        endDate: l.endDate,
        days: Number(l.days ?? l.totalDays ?? 1),
        reason: l.reason || '',
        status: l.status || 'PENDING',
      })),
      weeklyTrend,
      adjustments: userAdjs.slice(0, 10),
    };
  });
}

/**
 * CAP-003: Capacity Forecast Engine
 * Forward multi-month projection using real allocations, real milestones, and real employee capacity.
 */
export async function getCapacityForecast(filters = {}) {
  const orgFilter = isValidId(filters.organizationId) ? { organizationId: filters.organizationId } : {};
  const deptFilter = isValidId(filters.departmentId) ? { departmentId: filters.departmentId } : {};
  const projectFilter = isValidId(filters.projectId) ? { _id: filters.projectId } : {};
  const horizonMonths = Math.min(12, Math.max(3, Number(filters.months || 6)));

  const [employees, resources, departments, allocations, milestones, projects] = await Promise.all([
    Employee.find({ ...orgFilter, ...deptFilter, status: { $ne: 'TERMINATED' } })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean(),
    Resource.find({ ...orgFilter, ...deptFilter }).lean(),
    Department.find(orgFilter).lean(),
    Allocation.find({
      ...orgFilter,
      status: { $nin: ['CANCELLED', 'RELEASED'] },
    })
      .populate('projectId', 'projectName projectCode status startDate endDate')
      .lean(),
    Milestone.find(orgFilter).lean(),
    Project.find({ ...orgFilter, ...projectFilter }).lean(),
  ]);

  const resourceByEmp = new Map();
  resources.forEach((r) => resourceByEmp.set(String(r.employeeId), r));

  const employeeIdsSet = new Set(employees.map((e) => String(e._id)));
  const filteredAllocs = allocations.filter((a) => {
    if (!employeeIdsSet.has(String(a.employeeId))) return false;
    if (isValidId(filters.projectId) && String(a.projectId?._id || a.projectId) !== String(filters.projectId)) {
      return false;
    }
    return true;
  });

  const now = new Date();
  const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const monthlyPerEmp = employees.map((e) => {
    const res = resourceByEmp.get(String(e._id));
    return {
      emp: e,
      res,
      cap: Number(res?.monthlyCapacityHours || Number(res?.workingHoursPerDay || 8) * 22),
    };
  });

  const totalMonthlyCapacity = monthlyPerEmp.reduce((s, x) => s + x.cap, 0);

  const forecast = [];
  for (let i = 0; i < horizonMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const mStart = new Date(y, m, 1, 0, 0, 0, 0);
    const mEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);

    // Sum real overlapping allocation demand for this month
    let allocatedDemandHours = 0;
    filteredAllocs.forEach((a) => {
      if (!rangesOverlap(a.startDate, a.endDate, mStart, mEnd)) return;
      const empEntry = monthlyPerEmp.find((x) => String(x.emp._id) === String(a.employeeId));
      const empCap = empEntry ? empEntry.cap : 176;
      allocatedDemandHours += Math.round((Number(a.allocationPercent || 0) / 100) * empCap);
    });

    const matchingMilestones = milestones.filter((ms) => {
      const target = ms.dueDate || ms.targetDate || ms.plannedEndDate;
      if (!target) return false;
      const md = new Date(target);
      return md.getMonth() === m && md.getFullYear() === y;
    });

    const milestoneEstimatedHours = matchingMilestones.reduce(
      (sum, ms) => sum + Number(ms.estimatedHours || 0),
      0
    );

    const demandHours = allocatedDemandHours + milestoneEstimatedHours;
    const utilizationRate = totalMonthlyCapacity > 0 ? Math.round((demandHours / totalMonthlyCapacity) * 100) : 0;
    const gapHours = demandHours - totalMonthlyCapacity;

    forecast.push({
      monthIndex: i + 1,
      period: `${monthFull[m]} ${y}`,
      shortPeriod: `${monthShort[m]} ${y}`,
      year: y,
      month: m + 1,
      headcount: employees.length,
      availableCapacityHours: totalMonthlyCapacity,
      committedMilestoneHours: demandHours,
      allocatedDemandHours,
      milestoneEstimatedHours,
      milestonesDueCount: matchingMilestones.length,
      milestones: matchingMilestones.map((ms) => ({
        id: ms._id,
        title: ms.title || ms.name,
        targetDate: ms.dueDate || ms.targetDate || ms.plannedEndDate,
      })),
      capacityVarianceHours: totalMonthlyCapacity - demandHours,
      gapHours,
      projectedUtilizationRate: utilizationRate,
      riskLevel: utilizationRate > 100 ? 'CRITICAL' : utilizationRate > 80 ? 'HIGH' : 'HEALTHY',
    });
  }

  const totalCapacity = forecast.reduce((s, f) => s + f.availableCapacityHours, 0);
  const totalDemand = forecast.reduce((s, f) => s + f.committedMilestoneHours, 0);
  const totalGap = totalDemand - totalCapacity;
  const overallUtilization = totalCapacity > 0 ? Math.round((totalDemand / totalCapacity) * 1000) / 10 : 0;

  // Department-wise forecast across horizon
  const deptForecast = departments
    .map((dept) => {
      const deptMembers = monthlyPerEmp.filter((x) => String(x.emp.departmentId?._id || x.emp.departmentId) === String(dept._id));
      const cap = deptMembers.reduce((s, x) => s + x.cap, 0) * horizonMonths;
      const deptEmpIds = new Set(deptMembers.map((x) => String(x.emp._id)));
      let dem = 0;
      for (let i = 0; i < horizonMonths; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
        const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
        filteredAllocs.forEach((a) => {
          if (!deptEmpIds.has(String(a.employeeId))) return;
          if (!rangesOverlap(a.startDate, a.endDate, mStart, mEnd)) return;
          const empEntry = deptMembers.find((x) => String(x.emp._id) === String(a.employeeId));
          dem += Math.round((Number(a.allocationPercent || 0) / 100) * (empEntry?.cap || 176));
        });
      }
      const util = cap > 0 ? Math.round((dem / cap) * 1000) / 10 : 0;
      return {
        departmentId: dept._id,
        department: dept.name,
        headcount: deptMembers.length,
        capacityHours: cap,
        demandHours: dem,
        gapHours: dem - cap,
        utilization: util,
        status: util > 100 ? 'OVERUSED' : util > 80 ? 'HIGH' : util === 0 ? 'IDLE' : 'OPTIMAL',
      };
    })
    .filter((d) => d.headcount > 0 || d.demandHours > 0);

  // Role-wise forecast across horizon
  const roleBuckets = new Map();
  monthlyPerEmp.forEach((x) => {
    const roleName = x.emp.designationId?.name || x.emp.designationId?.title || 'Engineer';
    if (!roleBuckets.has(roleName)) roleBuckets.set(roleName, []);
    roleBuckets.get(roleName).push(x);
  });
  const roleForecast = Array.from(roleBuckets.entries()).map(([role, members]) => {
    const cap = members.reduce((s, x) => s + x.cap, 0) * horizonMonths;
    const ids = new Set(members.map((x) => String(x.emp._id)));
    let dem = 0;
    for (let i = 0; i < horizonMonths; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      filteredAllocs.forEach((a) => {
        if (!ids.has(String(a.employeeId))) return;
        if (!rangesOverlap(a.startDate, a.endDate, mStart, mEnd)) return;
        const empEntry = members.find((x) => String(x.emp._id) === String(a.employeeId));
        dem += Math.round((Number(a.allocationPercent || 0) / 100) * (empEntry?.cap || 176));
      });
    }
    const util = cap > 0 ? Math.round((dem / cap) * 1000) / 10 : 0;
    return {
      role,
      headcount: members.length,
      capacityHours: cap,
      demandHours: dem,
      gapHours: dem - cap,
      utilization: util,
      status: util > 100 ? 'OVERUSED' : util > 80 ? 'HIGH' : util === 0 ? 'IDLE' : 'OPTIMAL',
    };
  });

  // Project-wise forecast
  const projectForecast = projects.map((proj) => {
    const pAllocs = filteredAllocs.filter((a) => String(a.projectId?._id || a.projectId) === String(proj._id));
    let allocHrs = 0;
    for (let i = 0; i < horizonMonths; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      pAllocs.forEach((a) => {
        if (!rangesOverlap(a.startDate, a.endDate, mStart, mEnd)) return;
        const empEntry = monthlyPerEmp.find((x) => String(x.emp._id) === String(a.employeeId));
        allocHrs += Math.round((Number(a.allocationPercent || 0) / 100) * (empEntry?.cap || 176));
      });
    }
    const pMilestones = milestones.filter((ms) => String(ms.projectId) === String(proj._id));
    const msDemand = pMilestones.reduce((s, ms) => s + Number(ms.estimatedHours || 0), 0);
    const demandHrs = Math.max(allocHrs, msDemand);
    const additionalNeed = Math.max(0, demandHrs - allocHrs);
    return {
      projectId: proj._id,
      projectCode: proj.projectCode || '',
      projectName: proj.projectName || proj.name || 'Project',
      demandHours: demandHrs,
      allocatedHours: allocHrs,
      additionalNeedHours: additionalNeed,
      startDate: proj.startDate || null,
      endDate: proj.endDate || null,
      status: additionalNeed > 200 ? 'AT_RISK' : additionalNeed > 0 ? 'HIGH' : 'ON_TRACK',
    };
  });

  // Employment Type & Location breakdowns
  const empTypeMap = new Map();
  const locMap = new Map();
  monthlyPerEmp.forEach((x) => {
    const type = x.res?.employmentType || x.emp.employmentType || 'FULL_TIME';
    empTypeMap.set(type, (empTypeMap.get(type) || 0) + x.cap * horizonMonths);
    const loc = x.res?.location || x.emp.location || 'Unspecified';
    locMap.set(loc, (locMap.get(loc) || 0) + x.cap * horizonMonths);
  });

  const employmentTypeBreakdown = Array.from(empTypeMap.entries()).map(([type, hours]) => ({
    type,
    hours,
    percent: totalCapacity > 0 ? Math.round((hours / totalCapacity) * 1000) / 10 : 0,
  }));
  const locationBreakdown = Array.from(locMap.entries()).map(([location, hours]) => ({
    location,
    hours,
    percent: totalCapacity > 0 ? Math.round((hours / totalCapacity) * 1000) / 10 : 0,
  }));

  const scenarios = [
    {
      name: 'Base Case',
      capacityHours: totalCapacity,
      demandHours: totalDemand,
      gapHours: totalGap,
      utilization: overallUtilization,
    },
    {
      name: 'Optimistic (10% lower demand)',
      capacityHours: totalCapacity,
      demandHours: Math.round(totalDemand * 0.9),
      gapHours: Math.round(totalDemand * 0.9) - totalCapacity,
      utilization: totalCapacity > 0 ? Math.round(((totalDemand * 0.9) / totalCapacity) * 1000) / 10 : 0,
    },
    {
      name: 'Pessimistic (20% higher demand)',
      capacityHours: totalCapacity,
      demandHours: Math.round(totalDemand * 1.2),
      gapHours: Math.round(totalDemand * 1.2) - totalCapacity,
      utilization: totalCapacity > 0 ? Math.round(((totalDemand * 1.2) / totalCapacity) * 1000) / 10 : 0,
    },
    {
      name: 'With 2 Additional Hires',
      capacityHours: totalCapacity + 2 * 176 * horizonMonths,
      demandHours: totalDemand,
      gapHours: totalDemand - (totalCapacity + 2 * 176 * horizonMonths),
      utilization:
        totalCapacity + 2 * 176 * horizonMonths > 0
          ? Math.round((totalDemand / (totalCapacity + 2 * 176 * horizonMonths)) * 1000) / 10
          : 0,
    },
  ];

  const insights = [];
  deptForecast
    .filter((d) => d.utilization > 100)
    .forEach((d) => {
      insights.push({
        severity: 'CRITICAL',
        title: `${d.department} projected over-allocated by ${d.gapHours} hrs (${d.utilization}%)`,
        detail: 'Consider hiring, redistributing work, or adjusting milestone timelines.',
      });
    });
  roleForecast
    .filter((r) => r.utilization > 90)
    .slice(0, 3)
    .forEach((r) => {
      insights.push({
        severity: 'WARNING',
        title: `${r.role} utilization projected at ${r.utilization}%`,
        detail: `Demand (${r.demandHours}h) vs Capacity (${r.capacityHours}h) across next ${horizonMonths} months.`,
      });
    });
  if (insights.length === 0) {
    insights.push({
      severity: 'HEALTHY',
      title: `Team capacity is balanced (${overallUtilization}% projected utilization)`,
      detail: `${Math.max(0, totalCapacity - totalDemand)} hrs of headroom available across the next ${horizonMonths} months.`,
    });
  }

  return {
    forecastWindowMonths: horizonMonths,
    totalEngineeringHeadcount: employees.length,
    summary: {
      totalDemand,
      totalCapacity,
      gap: totalGap,
      utilization: overallUtilization,
    },
    forecast,
    departmentForecast: deptForecast,
    roleForecast,
    projectForecast,
    employmentTypeBreakdown,
    locationBreakdown,
    scenarios,
    insights,
  };
}

/**
 * CAP-004: Utilization Heatmap
 * Real W1-W5 utilization heatmap by member, project, department, and leave overlay.
 */
export async function getUtilizationHeatmap(filters = {}) {
  const orgFilter = isValidId(filters.organizationId) ? { organizationId: filters.organizationId } : {};
  const deptFilter = isValidId(filters.departmentId) ? { departmentId: filters.departmentId } : {};
  const { year, month } = getMonthBounds(filters.month);
  const weeks = getWeeksOfMonth(year, month);

  const [departments, employees, resources, allocations, projects] = await Promise.all([
    Department.find(orgFilter).lean(),
    Employee.find({ ...orgFilter, ...deptFilter, status: { $ne: 'TERMINATED' } })
      .populate('departmentId', 'name')
      .populate('designationId', 'name title')
      .lean(),
    Resource.find({ ...orgFilter, ...deptFilter }).lean(),
    Allocation.find({
      ...orgFilter,
      status: { $nin: ['CANCELLED', 'RELEASED'] },
    })
      .populate('projectId', 'projectName projectCode status')
      .lean(),
    Project.find(orgFilter).lean(),
  ]);

  const employeeIds = employees.map((e) => e._id);
  const leaves = employeeIds.length
    ? await Leave.find({
        employeeId: { $in: employeeIds },
        status: { $in: ['APPROVED', 'CONFIRMED', 'Approved'] },
      }).lean()
    : [];

  const resourceByEmp = new Map();
  resources.forEach((r) => resourceByEmp.set(String(r.employeeId), r));

  // Member-level W1..W5 heatmap
  const memberHeatmap = employees.map((emp) => {
    const eId = String(emp._id);
    const res = resourceByEmp.get(eId);
    const empAllocs = allocations.filter((a) => {
      if (String(a.employeeId) !== eId) return false;
      if (isValidId(filters.projectId) && String(a.projectId?._id || a.projectId) !== String(filters.projectId)) {
        return false;
      }
      return true;
    });
    const empLeaves = leaves.filter((l) => String(l.employeeId) === eId);

    const weekCells = weeks.map((w) => {
      const active = empAllocs.filter((a) => rangesOverlap(a.startDate, a.endDate, w.start, w.end));
      const pct = active.reduce((s, a) => s + Number(a.allocationPercent || 0), 0);
      const hasLeave = empLeaves.some((l) => rangesOverlap(l.startDate, l.endDate || l.startDate, w.start, w.end));
      return {
        week: w.key,
        label: w.label,
        utilization: pct,
        hasLeave,
        allocations: active.map((a) => ({
          projectId: a.projectId?._id || a.projectId,
          projectName: a.projectId?.projectName || 'Project',
          percent: Number(a.allocationPercent || 0),
          hours: Math.round((Number(a.allocationPercent || 0) / 100) * (Number(res?.workingHoursPerDay || 8) * Number(res?.workingDaysPerWeek || 5))),
        })),
      };
    });

    const avg = weekCells.length
      ? Math.round(weekCells.reduce((s, c) => s + c.utilization, 0) / weekCells.length)
      : 0;

    return {
      employeeId: emp._id,
      resourceId: res?._id || null,
      name: empDisplayName(emp),
      code: emp.employeeCode || '',
      role: emp.designationId?.name || emp.designationId?.title || 'Member',
      department: emp.departmentId?.name || 'Unassigned',
      departmentId: emp.departmentId?._id || null,
      status: res?.status || emp.status || 'ACTIVE',
      weeks: weekCells,
      averageUtilization: avg,
    };
  });

  // Project-level W1..W5 heatmap
  const projectHeatmap = projects
    .map((proj) => {
      const pAllocs = allocations.filter((a) => String(a.projectId?._id || a.projectId) === String(proj._id));
      const weekCells = weeks.map((w) => {
        const active = pAllocs.filter((a) => rangesOverlap(a.startDate, a.endDate, w.start, w.end));
        const uniqueEmps = new Set(active.map((a) => String(a.employeeId)));
        const totalPct = active.reduce((s, a) => s + Number(a.allocationPercent || 0), 0);
        const avgPct = uniqueEmps.size > 0 ? Math.round(totalPct / uniqueEmps.size) : 0;
        return {
          week: w.key,
          label: w.label,
          utilization: avgPct,
          resourceCount: uniqueEmps.size,
        };
      });
      const avg = weekCells.length
        ? Math.round(weekCells.reduce((s, c) => s + c.utilization, 0) / weekCells.length)
        : 0;
      return {
        projectId: proj._id,
        projectName: proj.projectName || proj.name || 'Project',
        projectCode: proj.projectCode || '',
        weeks: weekCells,
        averageUtilization: avg,
        hasAllocations: pAllocs.length > 0,
      };
    })
    .filter((p) => p.hasAllocations || projects.length <= 10);

  // Department-level heatmap (W1..W5)
  const departmentHeatmap = departments.map((dept) => {
    const deptMembers = memberHeatmap.filter((m) => String(m.departmentId) === String(dept._id));
    const weeklyDistribution = weeks.map((w, idx) => {
      const avgWeek =
        deptMembers.length > 0
          ? Math.round(deptMembers.reduce((s, m) => s + (m.weeks[idx]?.utilization || 0), 0) / deptMembers.length)
          : 0;
      return { week: w.key, label: w.label, utilization: avgWeek };
    });
    const avgUtilization =
      deptMembers.length > 0
        ? Math.round(deptMembers.reduce((s, m) => s + m.averageUtilization, 0) / deptMembers.length)
        : 0;
    const tone = avgUtilization > 100 ? 'RED' : avgUtilization > 80 ? 'AMBER' : avgUtilization > 0 ? 'GREEN' : 'BENCH';

    return {
      departmentId: dept._id,
      departmentName: dept.name,
      headcount: deptMembers.length,
      averageUtilization: avgUtilization,
      statusTone: tone,
      weeklyDistribution,
    };
  });

  // Capacity vs Demand weekly summary
  const weeklyCapPerEmp = 40;
  const capacityVsDemand = weeks.map((w, idx) => {
    const capacityHours = employees.length * weeklyCapPerEmp;
    const demandHours = memberHeatmap.reduce(
      (s, m) => s + Math.round(((m.weeks[idx]?.utilization || 0) / 100) * weeklyCapPerEmp),
      0
    );
    const util = capacityHours > 0 ? Math.round((demandHours / capacityHours) * 100) : 0;
    return {
      week: w.key,
      label: w.label,
      capacityHours,
      demandHours,
      gapHours: capacityHours - demandHours,
      utilization: util,
    };
  });

  const insights = [];
  memberHeatmap
    .filter((m) => m.weeks.some((w) => w.utilization > 100))
    .slice(0, 4)
    .forEach((m) => {
      const peak = m.weeks.reduce((max, w) => (w.utilization > max.utilization ? w : max), m.weeks[0]);
      insights.push({
        severity: 'CRITICAL',
        title: `${m.name} reaches ${peak.utilization}% utilization in ${peak.week}`,
        detail: `Review project allocations or redistribute load (${m.department}).`,
      });
    });
  departmentHeatmap
    .filter((d) => d.averageUtilization > 90)
    .forEach((d) => {
      insights.push({
        severity: 'WARNING',
        title: `${d.departmentName} averaging ${d.averageUtilization}% utilization`,
        detail: `${d.headcount} active member(s) nearing full capacity.`,
      });
    });
  const overallAvg =
    memberHeatmap.length > 0
      ? Math.round(memberHeatmap.reduce((s, m) => s + m.averageUtilization, 0) / memberHeatmap.length)
      : 0;
  insights.push({
    severity: overallAvg > 100 ? 'CRITICAL' : overallAvg > 80 ? 'WARNING' : 'HEALTHY',
    title: `Overall team utilization is ${overallAvg}%`,
    detail: `Calculated across ${memberHeatmap.length} active resource(s) for ${year}-${String(month + 1).padStart(2, '0')}.`,
  });

  return {
    month: `${year}-${String(month + 1).padStart(2, '0')}`,
    weeks: weeks.map((w) => ({ key: w.key, label: w.label })),
    overallUtilization: overallAvg,
    memberHeatmap,
    projectHeatmap,
    departmentHeatmap,
    capacityVsDemand,
    insights,
  };
}
