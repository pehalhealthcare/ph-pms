
import mongoose from 'mongoose';

import { ProjectMember } from '../models/projectMember.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Employee } from '../../employees/models/employee.model.js';

import { pagination } from '../../../utils/pagination.js';

function httpError(
  message,
  statusCode = 400,
  code = 'PROJECT_MEMBER_ERROR'
) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

function assertObjectId(value, fieldName) {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw httpError(
      `Invalid ${fieldName}.`,
      400,
      'INVALID_ID'
    );
  }
}

async function validateProjectAndEmployee({
  organizationId,
  projectId,
  employeeId,
}) {
  assertObjectId(projectId, 'projectId');
  assertObjectId(employeeId, 'employeeId');

  const [project, employee] = await Promise.all([
    Project.findOne({
      _id: projectId,
      organizationId,
    })
      .select('_id')
      .lean(),

    Employee.findOne({
      _id: employeeId,
      organizationId,
    })
      .select('_id status')
      .lean(),
  ]);

  if (!project) {
    throw httpError(
      'Project not found in this organization.',
      404,
      'PROJECT_NOT_FOUND'
    );
  }

  if (!employee) {
    throw httpError(
      'Employee not found in this organization.',
      404,
      'EMPLOYEE_NOT_FOUND'
    );
  }

  if (employee.status !== 'ACTIVE') {
    throw httpError(
      'Only active employees can be assigned to a project.',
      409,
      'EMPLOYEE_NOT_ACTIVE'
    );
  }
}

function sanitizeFilters(filters = {}) {
  const allowed = [
    'projectId',
    'employeeId',
    'status',
    'role',
  ];

  const result = {};

  for (const key of allowed) {
    if (
      filters[key] !== undefined &&
      filters[key] !== ''
    ) {
      result[key] = filters[key];
    }
  }

  return result;
}

export async function list(
  organizationId,
  filters = {},
  query = {}
) {
  const { page, limit, skip } = pagination(query);

  const scopedFilters = {
    organizationId,
    ...sanitizeFilters(filters),
  };

  const [data, total] = await Promise.all([
    ProjectMember.find(scopedFilters)
      .populate(
        'employeeId',
        'employeeCode userId departmentId designationId status'
      )
      .populate(
        'projectId',
        'projectCode projectName status'
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    ProjectMember.countDocuments(scopedFilters),
  ]);

  return {
    data,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

export async function get(id, organizationId) {
  assertObjectId(id, 'project member id');

  const item = await ProjectMember.findOne({
    _id: id,
    organizationId,
  })
    .populate(
      'employeeId',
      'employeeCode userId departmentId designationId status'
    )
    .populate(
      'projectId',
      'projectCode projectName status'
    );

  if (!item) {
    throw httpError(
      'Project member not found.',
      404,
      'PROJECT_MEMBER_NOT_FOUND'
    );
  }

  return item;
}

export async function create(data, user) {
  const organizationId = user?.organizationId;

  if (!organizationId) {
    throw httpError(
      'Organization context is required.',
      403,
      'ORGANIZATION_REQUIRED'
    );
  }

  await validateProjectAndEmployee({
    organizationId,
    projectId: data.projectId,
    employeeId: data.employeeId,
  });

  const payload = {
    organizationId,
    projectId: data.projectId,
    employeeId: data.employeeId,
    role: data.role || 'MEMBER',
    allocationPercent: data.allocationPercent ?? 0,
    startDate: data.startDate || null,
    endDate: data.endDate || null,
    status: data.status || 'ACTIVE',
    createdBy: user.id || user._id,
  };

  try {
    return await ProjectMember.create(payload);
  } catch (error) {
    if (error?.code === 11000) {
      throw httpError(
        'This employee is already assigned to this project.',
        409,
        'PROJECT_MEMBER_ALREADY_EXISTS'
      );
    }

    throw error;
  }
}

export async function update(id, data, user) {
  assertObjectId(id, 'project member id');

  const organizationId = user?.organizationId;

  if (!organizationId) {
    throw httpError(
      'Organization context is required.',
      403,
      'ORGANIZATION_REQUIRED'
    );
  }

  const existing = await ProjectMember.findOne({
    _id: id,
    organizationId,
  }).lean();

  if (!existing) {
    throw httpError(
      'Project member not found.',
      404,
      'PROJECT_MEMBER_NOT_FOUND'
    );
  }

  const projectId = data.projectId || existing.projectId;
  const employeeId = data.employeeId || existing.employeeId;

  await validateProjectAndEmployee({
    organizationId,
    projectId,
    employeeId,
  });

  const allowed = [
    'projectId',
    'employeeId',
    'role',
    'allocationPercent',
    'startDate',
    'endDate',
    'status',
  ];

  const updateData = {};

  for (const key of allowed) {
    if (data[key] !== undefined) {
      updateData[key] = data[key];
    }
  }

  updateData.updatedBy = user.id || user._id;

  try {
    const item = await ProjectMember.findOneAndUpdate(
      {
        _id: id,
        organizationId,
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!item) {
      throw httpError(
        'Project member not found.',
        404,
        'PROJECT_MEMBER_NOT_FOUND'
      );
    }

    return item;
  } catch (error) {
    if (error?.code === 11000) {
      throw httpError(
        'This employee is already assigned to this project.',
        409,
        'PROJECT_MEMBER_ALREADY_EXISTS'
      );
    }

    throw error;
  }
}

export async function remove(id, organizationId) {
  assertObjectId(id, 'project member id');

  const item = await ProjectMember.findOneAndDelete({
    _id: id,
    organizationId,
  });

  if (!item) {
    throw httpError(
      'Project member not found.',
      404,
      'PROJECT_MEMBER_NOT_FOUND'
    );
  }

  return item;
}
