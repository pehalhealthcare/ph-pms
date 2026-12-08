import mongoose from 'mongoose';

import { Skill } from '../models/skill.model.js';
import { Organization } from '../../organizations/models/organization.model.js';

const { Types } = mongoose;

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const assertValidObjectId = (
  value,
  fieldName = 'ID'
) => {
  if (!value || !Types.ObjectId.isValid(value)) {
    const error = new Error(
      `Invalid ${fieldName}.`
    );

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
      'Organization not found or has been deleted.'
    );
  }

  return organization;
};

const ensureUniqueSkill = async ({
  organizationId,
  name,
  code,
  excludeId = null,
}) => {
  const normalizedName =
    name?.trim();

  const normalizedCode =
    code?.trim().toUpperCase();

  const query = {
    organizationId,
    deletedAt: null,

    $or: [
      {
        name: normalizedName,
      },
      {
        code: normalizedCode,
      },
    ],
  };

  if (excludeId) {
    query._id = {
      $ne: excludeId,
    };
  }

  const existing =
    await Skill.findOne(query)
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
      'A skill with this name already exists in this organization.'
    );
  }

  if (
    existing.code?.toUpperCase() ===
    normalizedCode
  ) {
    throwConflict(
      'A skill with this code already exists in this organization.'
    );
  }

  throwConflict(
    'A skill with the same name or code already exists.'
  );
};

/* -------------------------------------------------------------------------- */
/* GET Skills                                                                 */
/* -------------------------------------------------------------------------- */

export const getSkills = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  type,
  category,
  status,
  sortBy = 'name',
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
    (currentPage - 1) *
    currentLimit;

  const filter = {
    organizationId,
    deletedAt: null,
  };

  if (search) {
    const escapedSearch =
      search
        .trim()
        .replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&'
        );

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
      {
        category: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
    ];
  }

  if (type) {
    filter.type = type;
  }

  if (category) {
    filter.category = category;
  }

  if (status) {
    filter.status = status;
  }

  const sortMap = {
    name: 'name',
    code: 'code',
    type: 'type',
    category: 'category',
    displayOrder: 'displayOrder',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    status: 'status',
  };

  const sortField =
    sortMap[sortBy] || 'name';

  const sortDirection =
    sortOrder === 'desc'
      ? -1
      : 1;

  const sort = {
    [sortField]: sortDirection,
  };

  if (sortField !== 'name') {
    sort.name = 1;
  }

  const [skills, total] =
    await Promise.all([
      Skill.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(currentLimit)
        .lean(),

      Skill.countDocuments(filter),
    ]);

  return {
    skills,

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

/* -------------------------------------------------------------------------- */
/* GET Skill                                                                  */
/* -------------------------------------------------------------------------- */

export const getSkillById = async ({
  organizationId,
  skillId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    skillId,
    'skill ID'
  );

  const skill =
    await Skill.findOne({
      _id: skillId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!skill) {
    throwNotFound(
      'Skill not found.'
    );
  }

  return skill;
};

/* -------------------------------------------------------------------------- */
/* CREATE Skill                                                               */
/* -------------------------------------------------------------------------- */

export const createSkill = async ({
  organizationId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const {
    name,
    code,
    ...rest
  } = payload;

  await ensureUniqueSkill({
    organizationId,
    name,
    code,
  });

  try {
    const skill =
      await Skill.create({
        organizationId,

        name: name.trim(),

        code:
          code
            .trim()
            .toUpperCase(),

        ...rest,

        createdBy: userId,
        updatedBy: userId,
      });

    return skill.toSafeObject();
  } catch (error) {
    if (error?.code === 11000) {
      throwConflict(
        'A skill with this name or code already exists in this organization.'
      );
    }

    throw error;
  }
};

/* -------------------------------------------------------------------------- */
/* UPDATE Skill                                                               */
/* -------------------------------------------------------------------------- */

export const updateSkill = async ({
  organizationId,
  skillId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    skillId,
    'skill ID'
  );

  const existing =
    await Skill.findOne({
      _id: skillId,
      organizationId,
      deletedAt: null,
    });

  if (!existing) {
    throwNotFound(
      'Skill not found.'
    );
  }

  await ensureUniqueSkill({
    organizationId,

    name:
      payload.name !== undefined
        ? payload.name
        : existing.name,

    code:
      payload.code !== undefined
        ? payload.code
        : existing.code,

    excludeId: skillId,
  });

  const updatePayload = {
    ...payload,
    updatedBy: userId,
  };

  if (
    updatePayload.name !==
    undefined
  ) {
    updatePayload.name =
      updatePayload.name.trim();
  }

  if (
    updatePayload.code !==
    undefined
  ) {
    updatePayload.code =
      updatePayload.code
        .trim()
        .toUpperCase();
  }

  try {
    const skill =
      await Skill.findOneAndUpdate(
        {
          _id: skillId,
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
      );

    return skill.toSafeObject();
  } catch (error) {
    if (error?.code === 11000) {
      throwConflict(
        'A skill with this name or code already exists in this organization.'
      );
    }

    throw error;
  }
};

/* -------------------------------------------------------------------------- */
/* UPDATE STATUS                                                              */
/* -------------------------------------------------------------------------- */

export const updateSkillStatus =
  async ({
    organizationId,
    skillId,
    status,
    userId,
  }) => {
    await ensureOrganizationExists(
      organizationId
    );

    assertValidObjectId(
      skillId,
      'skill ID'
    );

    const skill =
      await Skill.findOne({
        _id: skillId,
        organizationId,
        deletedAt: null,
      });

    if (!skill) {
      throwNotFound(
        'Skill not found.'
      );
    }

    skill.status = status;
    skill.updatedBy = userId;

    if (status !== 'ARCHIVED') {
      skill.deletedAt = null;
      skill.deletedBy = null;
    }

    await skill.save();

    return skill.toSafeObject();
  };

/* -------------------------------------------------------------------------- */
/* DELETE Skill                                                               */
/* -------------------------------------------------------------------------- */

export const deleteSkill = async ({
  organizationId,
  skillId,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    skillId,
    'skill ID'
  );

  const skill =
    await Skill.findOne({
      _id: skillId,
      organizationId,
      deletedAt: null,
    });

  if (!skill) {
    throwNotFound(
      'Skill not found.'
    );
  }

  skill.softDelete(userId);

  await skill.save();

  return {
    _id: skill._id,
    name: skill.name,
    code: skill.code,
    status: skill.status,
    deletedAt: skill.deletedAt,
  };
};