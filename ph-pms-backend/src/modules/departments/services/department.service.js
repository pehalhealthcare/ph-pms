import mongoose from 'mongoose';

import { Department } from '../models/department.model.js';
import { Organization } from '../../organizations/models/organization.model.js';

const assertValidObjectId = (
  value,
  fieldName = 'ID'
) => {
  if (!mongoose.isValidObjectId(value)) {
    const error = new Error(
      `Invalid ${fieldName}.`
    );

    error.statusCode = 400;
    error.code = 'INVALID_ID';

    throw error;
  }
};

const throwNotFound = (
  message,
  code
) => {
  const error = new Error(message);

  error.statusCode = 404;
  error.code = code;

  throw error;
};

const throwConflict = (
  message,
  code
) => {
  const error = new Error(message);

  error.statusCode = 409;
  error.code = code;

  throw error;
};

/*
|--------------------------------------------------------------------------
| Organization Validation
|--------------------------------------------------------------------------
*/

const ensureOrganizationExists = async (
  organizationId
) => {
  assertValidObjectId(
    organizationId,
    'organization ID'
  );

  const organization =
    await Organization.findOne({
      _id: organizationId,
      deletedAt: null,
    }).lean();

  if (!organization) {
    throwNotFound(
      'Organization not found.',
      'ORGANIZATION_NOT_FOUND'
    );
  }

  return organization;
};

/*
|--------------------------------------------------------------------------
| Parent Department Validation
|--------------------------------------------------------------------------
*/

const ensureParentDepartment = async ({
  organizationId,
  parentDepartmentId,
  currentDepartmentId = null,
}) => {
  if (!parentDepartmentId) {
    return null;
  }

  assertValidObjectId(
    parentDepartmentId,
    'parent department ID'
  );

  const parentDepartment =
    await Department.findOne({
      _id: parentDepartmentId,
      organizationId,
      deletedAt: null,
    });

  if (!parentDepartment) {
    throwNotFound(
      'Parent department not found in this organization.',
      'PARENT_DEPARTMENT_NOT_FOUND'
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Self Parent Protection
  |--------------------------------------------------------------------------
  */

  if (
    currentDepartmentId &&
    parentDepartment._id.toString() ===
      currentDepartmentId.toString()
  ) {
    throwConflict(
      'A department cannot be its own parent.',
      'DEPARTMENT_SELF_PARENT'
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Circular Hierarchy Protection
  |--------------------------------------------------------------------------
  |
  | Example:
  |
  | Technology
  |   └── Development
  |         └── Backend
  |
  | Backend cannot become parent of Technology.
  |
  */

  if (currentDepartmentId) {
    let currentParentId =
      parentDepartment.parentDepartmentId;

    const visited = new Set();

    while (currentParentId) {
      const parentId =
        currentParentId.toString();

      if (visited.has(parentId)) {
        throwConflict(
          'Circular department hierarchy detected.',
          'DEPARTMENT_HIERARCHY_CYCLE'
        );
      }

      visited.add(parentId);

      if (
        parentId ===
        currentDepartmentId.toString()
      ) {
        throwConflict(
          'This parent department would create a circular hierarchy.',
          'DEPARTMENT_HIERARCHY_CYCLE'
        );
      }

      const ancestor =
        await Department.findOne({
          _id: currentParentId,
          organizationId,
          deletedAt: null,
        })
          .select('parentDepartmentId')
          .lean();

      if (!ancestor) {
        break;
      }

      currentParentId =
        ancestor.parentDepartmentId;
    }
  }

  return parentDepartment;
};

/*
|--------------------------------------------------------------------------
| Duplicate Department Validation
|--------------------------------------------------------------------------
*/

const ensureUniqueDepartment = async ({
  organizationId,
  name,
  code,
  excludeId = null,
}) => {
  const conditions = [];

  if (name) {
    conditions.push({
      name: name.trim(),
    });
  }

  if (code) {
    conditions.push({
      code: code.trim().toUpperCase(),
    });
  }

  if (!conditions.length) {
    return;
  }

  const filter = {
    organizationId,
    deletedAt: null,
    $or: conditions,
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId,
    };
  }

  const existingDepartment =
    await Department.findOne(filter)
      .select('_id name code')
      .lean();

  if (!existingDepartment) {
    return;
  }

  if (
    code &&
    existingDepartment.code ===
      code.trim().toUpperCase()
  ) {
    throwConflict(
      'Department code already exists in this organization.',
      'DEPARTMENT_CODE_EXISTS'
    );
  }

  throwConflict(
    'Department name already exists in this organization.',
    'DEPARTMENT_NAME_EXISTS'
  );
};

/*
|--------------------------------------------------------------------------
| Get Departments
|--------------------------------------------------------------------------
*/

export const getDepartments = async ({
  organizationId,
  page = 1,
  limit = 20,
  search = '',
  status = null,
  type = null,
  parentDepartmentId = undefined,
  sortBy = 'displayOrder',
  sortOrder = 'asc',
} = {}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const currentPage = Math.max(
    Number(page) || 1,
    1
  );

  const currentLimit = Math.min(
    Math.max(Number(limit) || 20, 1),
    100
  );

  const skip =
    (currentPage - 1) * currentLimit;

  const filter = {
    organizationId,
    deletedAt: null,
  };

  /*
  |--------------------------------------------------------------------------
  | Search
  |--------------------------------------------------------------------------
  */

  if (search?.trim()) {
    const regex = new RegExp(
      search.trim(),
      'i'
    );

    filter.$or = [
      { name: regex },
      { code: regex },
      { description: regex },
    ];
  }

  /*
  |--------------------------------------------------------------------------
  | Status
  |--------------------------------------------------------------------------
  */

  if (status) {
    filter.status = status;
  }

  /*
  |--------------------------------------------------------------------------
  | Type
  |--------------------------------------------------------------------------
  */

  if (type) {
    filter.type = type;
  }

  /*
  |--------------------------------------------------------------------------
  | Parent Department
  |--------------------------------------------------------------------------
  */

  if (
    parentDepartmentId !== undefined
  ) {
    if (parentDepartmentId === null) {
      filter.parentDepartmentId = null;
    } else {
      assertValidObjectId(
        parentDepartmentId,
        'parent department ID'
      );

      filter.parentDepartmentId =
        parentDepartmentId;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Sorting
  |--------------------------------------------------------------------------
  */

  const allowedSortFields = [
    'name',
    'code',
    'displayOrder',
    'createdAt',
    'updatedAt',
    'status',
  ];

  const safeSortBy =
    allowedSortFields.includes(sortBy)
      ? sortBy
      : 'displayOrder';

  const safeSortOrder =
    sortOrder === 'desc' ? -1 : 1;

  const sort = {
    [safeSortBy]: safeSortOrder,
  };

  /*
  |--------------------------------------------------------------------------
  | Query
  |--------------------------------------------------------------------------
  */

  const [departments, total] =
    await Promise.all([
      Department.find(filter)
        .populate({
          path: 'parentDepartmentId',
          select: 'name code status',
        })
        .populate({
          path: 'headEmployeeId',
          select: 'name employeeCode email',
        })
        .sort(sort)
        .skip(skip)
        .limit(currentLimit)
        .lean(),

      Department.countDocuments(filter),
    ]);

  return {
    departments,
    pagination: {
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages:
        total === 0
          ? 0
          : Math.ceil(
              total / currentLimit
            ),
    },
  };
};

/*
|--------------------------------------------------------------------------
| Get Department By ID
|--------------------------------------------------------------------------
*/

export const getDepartmentById = async ({
  organizationId,
  departmentId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    departmentId,
    'department ID'
  );

  const department =
    await Department.findOne({
      _id: departmentId,
      organizationId,
      deletedAt: null,
    })
      .populate({
        path: 'parentDepartmentId',
        select: 'name code status',
      })
      .populate({
        path: 'headEmployeeId',
        select: 'name employeeCode email',
      })
      .lean();

  if (!department) {
    throwNotFound(
      'Department not found.',
      'DEPARTMENT_NOT_FOUND'
    );
  }

  return department;
};

/*
|--------------------------------------------------------------------------
| Create Department
|--------------------------------------------------------------------------
*/

export const createDepartment = async ({
  organizationId,
  payload,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const name = payload.name.trim();

  const code = payload.code
    .trim()
    .toUpperCase();

  await ensureUniqueDepartment({
    organizationId,
    name,
    code,
  });

  await ensureParentDepartment({
    organizationId,
    parentDepartmentId:
      payload.parentDepartmentId || null,
  });

  const department =
    await Department.create({
      ...payload,

      organizationId,

      name,
      code,

      parentDepartmentId:
        payload.parentDepartmentId ||
        null,

      createdBy: userId,
      updatedBy: userId,
    });

  return getDepartmentById({
    organizationId,
    departmentId: department._id,
  });
};

/*
|--------------------------------------------------------------------------
| Update Department
|--------------------------------------------------------------------------
*/

export const updateDepartment = async ({
  organizationId,
  departmentId,
  payload,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    departmentId,
    'department ID'
  );

  const department =
    await Department.findOne({
      _id: departmentId,
      organizationId,
      deletedAt: null,
    });

  if (!department) {
    throwNotFound(
      'Department not found.',
      'DEPARTMENT_NOT_FOUND'
    );
  }

  const nextName =
    payload.name !== undefined
      ? payload.name.trim()
      : department.name;

  const nextCode =
    payload.code !== undefined
      ? payload.code.trim().toUpperCase()
      : department.code;

  await ensureUniqueDepartment({
    organizationId,
    name: nextName,
    code: nextCode,
    excludeId: departmentId,
  });

  if (
    payload.parentDepartmentId !==
    undefined
  ) {
    await ensureParentDepartment({
      organizationId,
      parentDepartmentId:
        payload.parentDepartmentId,
      currentDepartmentId:
        departmentId,
    });
  }

  if (payload.name !== undefined) {
    department.name = nextName;
  }

  if (payload.code !== undefined) {
    department.code = nextCode;
  }

  const allowedFields = [
    'description',
    'type',
    'parentDepartmentId',
    'headEmployeeId',
    'displayOrder',
    'metadata',
  ];

  for (const field of allowedFields) {
    if (
      Object.prototype.hasOwnProperty.call(
        payload,
        field
      )
    ) {
      department[field] =
        payload[field];
    }
  }

  department.updatedBy = userId;

  await department.save();

  return getDepartmentById({
    organizationId,
    departmentId,
  });
};

/*
|--------------------------------------------------------------------------
| Change Department Status
|--------------------------------------------------------------------------
*/

export const updateDepartmentStatus =
  async ({
    organizationId,
    departmentId,
    status,
    userId = null,
  }) => {
    await ensureOrganizationExists(
      organizationId
    );

    assertValidObjectId(
      departmentId,
      'department ID'
    );

    const department =
      await Department.findOne({
        _id: departmentId,
        organizationId,
        deletedAt: null,
      });

    if (!department) {
      throwNotFound(
        'Department not found.',
        'DEPARTMENT_NOT_FOUND'
      );
    }

    department.status = status;
    department.updatedBy = userId;

    await department.save();

    return getDepartmentById({
      organizationId,
      departmentId,
    });
  };

/*
|--------------------------------------------------------------------------
| Delete Department
|--------------------------------------------------------------------------
*/

export const deleteDepartment = async ({
  organizationId,
  departmentId,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    departmentId,
    'department ID'
  );

  const department =
    await Department.findOne({
      _id: departmentId,
      organizationId,
      deletedAt: null,
    });

  if (!department) {
    throwNotFound(
      'Department not found.',
      'DEPARTMENT_NOT_FOUND'
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Prevent deletion when child departments exist
  |--------------------------------------------------------------------------
  */

  const childCount =
    await Department.countDocuments({
      organizationId,
      parentDepartmentId: departmentId,
      deletedAt: null,
    });

  if (childCount > 0) {
    throwConflict(
      'Department cannot be archived while child departments exist. Reassign or remove child departments first.',
      'DEPARTMENT_HAS_CHILDREN'
    );
  }

  department.softDelete(userId);

  await department.save();

  return department.toSafeObject();
};