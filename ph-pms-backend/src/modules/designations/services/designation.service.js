import mongoose from 'mongoose';

import { Designation } from '../models/designation.model.js';
import { Department } from '../../departments/models/department.model.js';
import { Organization } from '../../organizations/models/organization.model.js';

const { Types } = mongoose;

const assertValidObjectId = (value, fieldName = 'ID') => {
  if (!Types.ObjectId.isValid(value)) {
    const error = new Error(`Invalid ${fieldName}.`);
    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_ID';
    throw error;
  }
};

const throwNotFound = (message) => {
  const error = new Error(message);
  error.statusCode = 404;
  error.code = 'NOT_FOUND';
  throw error;
};

const throwConflict = (message) => {
  const error = new Error(message);
  error.statusCode = 409;
  error.code = 'CONFLICT';
  throw error;
};

const ensureOrganizationExists = async (organizationId) => {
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
      'Organization not found or has been deleted.'
    );
  }

  return organization;
};

const ensureDepartmentExists = async ({
  organizationId,
  departmentId,
}) => {
  if (!departmentId) {
    return null;
  }

  assertValidObjectId(
    departmentId,
    'department ID'
  );

  const department =
    await Department.findOne({
      _id: departmentId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!department) {
    throwNotFound(
      'Department not found in this organization.'
    );
  }

  if (department.status !== 'ACTIVE') {
    const error = new Error(
      'Designation cannot be assigned to an inactive department.'
    );

    error.statusCode = 400;
    error.code = 'DEPARTMENT_INACTIVE';

    throw error;
  }

  return department;
};

const ensureUniqueDesignation = async ({
  organizationId,
  name,
  code,
  excludeId = null,
}) => {
  const normalizedName =
    typeof name === 'string'
      ? name.trim()
      : name;

  const normalizedCode =
    typeof code === 'string'
      ? code.trim().toUpperCase()
      : code;

  const query = {
    organizationId,
    deletedAt: null,
    $or: [
      { name: normalizedName },
      { code: normalizedCode },
    ],
  };

  if (excludeId) {
    query._id = {
      $ne: excludeId,
    };
  }

  const existing =
    await Designation.findOne(query)
      .select('_id name code')
      .lean();

  if (!existing) {
    return;
  }

  if (
    existing.name?.toLowerCase() ===
    normalizedName?.toLowerCase()
  ) {
    throwConflict(
      'A designation with this name already exists in this organization.'
    );
  }

  if (
    existing.code?.toUpperCase() ===
    normalizedCode?.toUpperCase()
  ) {
    throwConflict(
      'A designation with this code already exists in this organization.'
    );
  }

  throwConflict(
    'A designation with the same name or code already exists.'
  );
};

/**
 * Get designations.
 */
export const getDesignations = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  departmentId,
  status,
  level,
  sortBy = 'displayOrder',
  sortOrder = 'asc',
}) => {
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

  if (search) {
    const escapedSearch = search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    filter.$or = [
      {
        name: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        code: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        description: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
    ];
  }

  if (departmentId !== undefined) {
    if (departmentId === null) {
      filter.departmentId = null;
    } else {
      assertValidObjectId(
        departmentId,
        'department ID'
      );

      filter.departmentId =
        departmentId;
    }
  }

  if (status) {
    filter.status = status;
  }

  if (level) {
    filter.level = level;
  }

  const sortMap = {
    name: 'name',
    code: 'code',
    rank: 'rank',
    displayOrder: 'displayOrder',
    level: 'level',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    status: 'status',
  };

  const sortField =
    sortMap[sortBy] || 'displayOrder';

  const sortDirection =
    sortOrder === 'desc' ? -1 : 1;

  const sort = {
    [sortField]: sortDirection,
  };

  if (sortField !== 'name') {
    sort.name = 1;
  }

  const [designations, total] =
    await Promise.all([
      Designation.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(currentLimit)
        .populate({
          path: 'departmentId',
          select: 'name code status',
        })
        .lean(),

      Designation.countDocuments(filter),
    ]);

  return {
    designations,
    pagination: {
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages: Math.ceil(
        total / currentLimit
      ),
    },
  };
};

/**
 * Get single designation.
 */
export const getDesignationById = async ({
  organizationId,
  designationId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    designationId,
    'designation ID'
  );

  const designation =
    await Designation.findOne({
      _id: designationId,
      organizationId,
      deletedAt: null,
    })
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .lean();

  if (!designation) {
    throwNotFound(
      'Designation not found.'
    );
  }

  return designation;
};

/**
 * Create designation.
 */
export const createDesignation = async ({
  organizationId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const {
    departmentId = null,
    name,
    code,
    ...rest
  } = payload;

  await ensureDepartmentExists({
    organizationId,
    departmentId,
  });

  await ensureUniqueDesignation({
    organizationId,
    name,
    code,
  });

  try {
    const designation =
      await Designation.create({
        organizationId,
        departmentId,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        ...rest,
        createdBy: userId,
        updatedBy: userId,
      });

    return await Designation.findById(
      designation._id
    )
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .lean();
  } catch (error) {
    if (error?.code === 11000) {
      throwConflict(
        'A designation with this name or code already exists in this organization.'
      );
    }

    throw error;
  }
};

/**
 * Update designation.
 */
export const updateDesignation = async ({
  organizationId,
  designationId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    designationId,
    'designation ID'
  );

  const existing =
    await Designation.findOne({
      _id: designationId,
      organizationId,
      deletedAt: null,
    });

  if (!existing) {
    throwNotFound(
      'Designation not found.'
    );
  }

  const nextDepartmentId =
    payload.departmentId !== undefined
      ? payload.departmentId
      : existing.departmentId;

  await ensureDepartmentExists({
    organizationId,
    departmentId: nextDepartmentId,
  });

  await ensureUniqueDesignation({
    organizationId,
    name:
      payload.name !== undefined
        ? payload.name
        : existing.name,
    code:
      payload.code !== undefined
        ? payload.code
        : existing.code,
    excludeId: designationId,
  });

  const updatePayload = {
    ...payload,
    updatedBy: userId,
  };

  if (updatePayload.name !== undefined) {
    updatePayload.name =
      updatePayload.name.trim();
  }

  if (updatePayload.code !== undefined) {
    updatePayload.code =
      updatePayload.code.trim().toUpperCase();
  }

  const designation =
    await Designation.findOneAndUpdate(
      {
        _id: designationId,
        organizationId,
        deletedAt: null,
      },
      {
        $set: updatePayload,
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate({
        path: 'departmentId',
        select: 'name code status',
      });

  return designation.toObject();
};

/**
 * Update status.
 */
export const updateDesignationStatus =
  async ({
    organizationId,
    designationId,
    status,
    userId,
  }) => {
    await ensureOrganizationExists(
      organizationId
    );

    assertValidObjectId(
      designationId,
      'designation ID'
    );

    const designation =
      await Designation.findOne({
        _id: designationId,
        organizationId,
        deletedAt: null,
      });

    if (!designation) {
      throwNotFound(
        'Designation not found.'
      );
    }

    designation.status = status;
    designation.updatedBy = userId;

    if (status !== 'ARCHIVED') {
      designation.deletedAt = null;
      designation.deletedBy = null;
    }

    await designation.save();

    return await Designation.findById(
      designation._id
    )
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .lean();
  };

/**
 * Soft delete designation.
 */
export const deleteDesignation = async ({
  organizationId,
  designationId,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    designationId,
    'designation ID'
  );

  const designation =
    await Designation.findOne({
      _id: designationId,
      organizationId,
      deletedAt: null,
    });

  if (!designation) {
    throwNotFound(
      'Designation not found.'
    );
  }

  /**
   * Employee module will later reference this
   * designation. Before deleting in production,
   * employee-reference validation should be enforced
   * there as well.
   */
  designation.softDelete(userId);

  await designation.save();

  return {
    _id: designation._id,
    status: designation.status,
    deletedAt: designation.deletedAt,
  };
};