import { Resource } from '../models/resource.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { Allocation } from '../../allocations/models/allocation.model.js';
import { pagination } from '../../../utils/pagination.js';
import mongoose from 'mongoose';

const EMP_POPULATE =
  'employeeCode name firstName lastName email displayName phone location joiningDate employmentType status bio avatarUrl departmentId designationId';

function cleanObjectId(val) {
  if (!val) return null;
  const s = typeof val === 'object' && val._id ? String(val._id) : String(val).trim();
  return mongoose.Types.ObjectId.isValid(s) ? s : null;
}

export async function ensureResourcesForEmployees(organizationId) {
  try {
    const filter = organizationId ? { organizationId } : {};
    const employees = await Employee.find(filter).lean();
    if (!employees.length) return;

    const existing = await Resource.find(filter).select('employeeId').lean();
    const existingSet = new Set(existing.map((r) => String(r.employeeId)));

    for (const emp of employees) {
      if (existingSet.has(String(emp._id))) continue;
      const empTypeMap = {
        FULL_TIME: 'FULL_TIME',
        PART_TIME: 'PART_TIME',
        CONTRACT: 'CONTRACT',
        INTERN: 'INTERN',
        FREELANCE: 'FREELANCER',
        CONSULTANT: 'CONSULTANT',
      };

      await Resource.create({
        organizationId: emp.organizationId || organizationId,
        employeeId: emp._id,
        departmentId: emp.departmentId || null,
        designationId: emp.designationId || null,
        employmentType: empTypeMap[emp.employmentType] || 'FULL_TIME',
        location: emp.location || '',
        timeZone: emp.timeZone || 'Asia/Kolkata',
        phone: emp.phone || '',
        aboutMe: emp.bio || '',
        avatarUrl: emp.avatarUrl || '',
        dateOfJoining: emp.joiningDate || emp.createdAt || null,
        primarySkill: '',
        secondarySkills: [],
        skillsMatrix: [],
        currentAllocationPercent: 0,
        availabilityPercent: 100,
        allocationStatus: 'GREEN',
        activeProjectsCount: 0,
        status: emp.status === 'ON_LEAVE' ? 'ON_LEAVE' : emp.status === 'INACTIVE' ? 'INACTIVE' : 'BENCH',
        benchSince: emp.joiningDate || emp.createdAt || new Date(),
        billingRate: Number(emp.billingRate || 0),
        hourlyCost: Number(emp.hourlyCostRate || 0),
      });
    }
  } catch (err) {
    console.error('Error ensuring resources for employees:', err.message);
  }
}

export async function list(filters = {}, q = {}) {
  const { page, limit, skip } = pagination(q);

  if (filters.organizationId) {
    await ensureResourcesForEmployees(filters.organizationId);
  }

  const query = {};
  if (filters.organizationId && mongoose.Types.ObjectId.isValid(String(filters.organizationId))) {
    query.organizationId = filters.organizationId;
  }
  if (filters.departmentId && mongoose.Types.ObjectId.isValid(String(filters.departmentId))) {
    query.departmentId = filters.departmentId;
  }
  if (filters.designationId && mongoose.Types.ObjectId.isValid(String(filters.designationId))) {
    query.designationId = filters.designationId;
  }
  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }
  if (filters.employmentType && filters.employmentType !== 'ALL') {
    query.employmentType = filters.employmentType;
  }

  const [data, total] = await Promise.all([
    Resource.find(query)
      .populate('employeeId', EMP_POPULATE)
      .populate('departmentId', 'name code')
      .populate('designationId', 'name title level')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Resource.countDocuments(query),
  ]);

  return {
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function get(id) {
  let item = null;

  if (mongoose.Types.ObjectId.isValid(id)) {
    item = await Resource.findById(id)
      .populate('employeeId', EMP_POPULATE)
      .populate('departmentId', 'name code')
      .populate('designationId', 'name title level');

    if (!item) {
      item = await Resource.findOne({ employeeId: id })
        .populate('employeeId', EMP_POPULATE)
        .populate('departmentId', 'name code')
        .populate('designationId', 'name title level');
    }
  }

  if (!item && mongoose.Types.ObjectId.isValid(id)) {
    const emp = await Employee.findById(id).lean();
    if (emp) {
      const created = await Resource.create({
        organizationId: emp.organizationId,
        employeeId: emp._id,
        departmentId: emp.departmentId || null,
        designationId: emp.designationId || null,
        location: emp.location || '',
        phone: emp.phone || '',
        aboutMe: emp.bio || '',
        avatarUrl: emp.avatarUrl || '',
        dateOfJoining: emp.joiningDate || emp.createdAt || null,
        primarySkill: '',
        secondarySkills: [],
        skillsMatrix: [],
        currentAllocationPercent: 0,
        availabilityPercent: 100,
        allocationStatus: 'GREEN',
        activeProjectsCount: 0,
        status: 'BENCH',
        benchSince: emp.joiningDate || new Date(),
        billingRate: Number(emp.billingRate || 0),
        hourlyCost: Number(emp.hourlyCostRate || 0),
      });

      item = await Resource.findById(created._id)
        .populate('employeeId', EMP_POPULATE)
        .populate('departmentId', 'name code')
        .populate('designationId', 'name title level');
    }
  }

  if (!item) {
    const e = new Error('Resource not found');
    e.statusCode = 404;
    throw e;
  }

  const empId = item.employeeId?._id || item.employeeId;
  const allocations = empId
    ? await Allocation.find({ employeeId: empId })
        .populate('projectId', 'projectCode projectName status clientName startDate endDate')
        .sort({ startDate: -1 })
        .lean()
    : [];

  const plain = item.toObject ? item.toObject() : item;
  return { ...plain, allocations };
}

export async function create(data, user) {
  const organizationId = cleanObjectId(data.organizationId || user?.organizationId);
  if (!organizationId) {
    const e = new Error('organizationId is required');
    e.statusCode = 400;
    throw e;
  }

  let employeeId = cleanObjectId(data.employeeId);
  const departmentId = cleanObjectId(data.departmentId);
  const designationId = cleanObjectId(data.designationId);

  // If no existing employeeId is passed, create a new Employee document automatically
  if (!employeeId) {
    const firstName = (data.firstName || '').trim();
    const lastName = (data.lastName || '').trim();
    const fullName = (data.displayName || data.name || `${firstName} ${lastName}`).trim();
    if (!fullName) {
      const e = new Error('Resource name or employeeId is required');
      e.statusCode = 400;
      throw e;
    }

    const parts = fullName.split(/\s+/);
    const derivedFirst = firstName || parts[0] || 'Member';
    const derivedLast = lastName || parts.slice(1).join(' ');

    const count = await Employee.countDocuments({ organizationId });
    const empCode =
      (data.employeeCode || '').trim() ||
      `EMP-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

    const empTypeMap = {
      FULL_TIME: 'FULL_TIME',
      PART_TIME: 'PART_TIME',
      CONTRACT: 'CONTRACT',
      INTERN: 'INTERN',
      FREELANCER: 'FREELANCE',
      CONSULTANT: 'CONSULTANT',
    };

    const emp = await Employee.create({
      organizationId,
      employeeCode: empCode,
      firstName: derivedFirst,
      lastName: derivedLast,
      displayName: fullName,
      email: (data.email || '').trim().toLowerCase() || undefined,
      phone: (data.phone || '').trim() || undefined,
      departmentId,
      designationId,
      location: (data.location || '').trim() || undefined,
      timeZone: data.timeZone || 'Asia/Kolkata',
      employmentType: empTypeMap[data.employmentType] || 'FULL_TIME',
      joiningDate: data.dateOfJoining ? new Date(data.dateOfJoining) : new Date(),
      hourlyCostRate: data.hourlyCost != null ? Number(data.hourlyCost) : undefined,
      billingRate: data.billingRate != null ? Number(data.billingRate) : undefined,
      bio: data.aboutMe || undefined,
      avatarUrl: data.avatarUrl || '',
      status: data.status === 'INACTIVE' ? 'INACTIVE' : data.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ACTIVE',
      createdBy: user?._id || user?.id,
    });
    employeeId = emp._id;
  }

  const existing = await Resource.findOne({ employeeId });
  const payload = {
    organizationId,
    employeeId,
    departmentId,
    designationId,
    primarySkill: data.primarySkill ?? '',
    secondarySkills: Array.isArray(data.secondarySkills) ? data.secondarySkills : [],
    skillsMatrix: Array.isArray(data.skillsMatrix) ? data.skillsMatrix : [],
    certifications: Array.isArray(data.certifications) ? data.certifications : [],
    languages: Array.isArray(data.languages) && data.languages.length ? data.languages : ['English'],
    employmentType: data.employmentType || 'FULL_TIME',
    workMode: data.workMode || 'HYBRID',
    location: data.location || '',
    timeZone: data.timeZone || 'Asia/Kolkata',
    phone: data.phone || '',
    alternatePhone: data.alternatePhone || '',
    aboutMe: data.aboutMe || '',
    avatarUrl: data.avatarUrl || '',
    reportingManagerName: data.reportingManagerName || '',
    dateOfJoining: data.dateOfJoining ? new Date(data.dateOfJoining) : new Date(),
    workingHoursPerDay: Number(data.workingHoursPerDay || 8),
    workingDaysPerWeek: Number(data.workingDaysPerWeek || 5),
    workingDays:
      Array.isArray(data.workingDays) && data.workingDays.length
        ? data.workingDays
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    monthlyCapacityHours: Number(
      data.monthlyCapacityHours || Number(data.workingHoursPerDay || 8) * Number(data.workingDaysPerWeek || 5) * 4.33
    ),
    hourlyCost: Number(data.hourlyCost || 0),
    billingRate: Number(data.billingRate || 0),
    status: data.status || 'BENCH',
    benchSince: data.status === 'BENCH' || !data.status ? new Date() : null,
    benchReason: data.benchReason || '',
    availableFrom: data.availableFrom ? new Date(data.availableFrom) : new Date(),
    expectedAllocationDate: data.expectedAllocationDate ? new Date(data.expectedAllocationDate) : null,
    noticePeriodDays: Number(data.noticePeriodDays ?? 30),
    availabilityNotes: data.availabilityNotes || '',
    createdBy: user?._id || user?.id,
  };

  let saved;
  if (existing) {
    Object.assign(existing, payload);
    saved = await existing.save();
  } else {
    saved = await Resource.create(payload);
  }

  return Resource.findById(saved._id)
    .populate('employeeId', EMP_POPULATE)
    .populate('departmentId', 'name code')
    .populate('designationId', 'name title level');
}

export async function update(id, data) {
  const existing = await Resource.findById(id);
  if (!existing) {
    const e = new Error('Resource not found');
    e.statusCode = 404;
    throw e;
  }

  const updateFields = { ...data };
  if ('departmentId' in updateFields) updateFields.departmentId = cleanObjectId(updateFields.departmentId);
  if ('designationId' in updateFields) updateFields.designationId = cleanObjectId(updateFields.designationId);
  delete updateFields._id;
  delete updateFields.organizationId;
  delete updateFields.employeeId;

  // Sync core employee fields if provided
  const empPatch = {};
  if (data.firstName !== undefined) empPatch.firstName = data.firstName;
  if (data.lastName !== undefined) empPatch.lastName = data.lastName;
  if (data.displayName !== undefined) empPatch.displayName = data.displayName;
  if (data.email !== undefined) empPatch.email = data.email;
  if (data.phone !== undefined) empPatch.phone = data.phone;
  if (data.location !== undefined) empPatch.location = data.location;
  if (data.aboutMe !== undefined) empPatch.bio = data.aboutMe;
  if (data.avatarUrl !== undefined) empPatch.avatarUrl = data.avatarUrl;
  if ('departmentId' in updateFields) empPatch.departmentId = updateFields.departmentId;
  if ('designationId' in updateFields) empPatch.designationId = updateFields.designationId;

  if (Object.keys(empPatch).length > 0 && existing.employeeId) {
    await Employee.findByIdAndUpdate(existing.employeeId, empPatch);
  }

  Object.assign(existing, updateFields);
  await existing.save();

  return Resource.findById(existing._id)
    .populate('employeeId', EMP_POPULATE)
    .populate('departmentId', 'name code')
    .populate('designationId', 'name title level');
}

export async function remove(id) {
  const item = await Resource.findByIdAndDelete(id);
  if (!item) {
    const e = new Error('Resource not found');
    e.statusCode = 404;
    throw e;
  }
  return item;
}
