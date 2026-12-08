import mongoose from 'mongoose';

import { Story } from '../models/story.model.js';

import { Organization } from '../../organizations/models/organization.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Milestone } from '../../milestones/models/milestone.model.js';
import { Sprint } from '../../sprints/models/sprint.model.js';
import { Requirement } from '../../requirements/models/requirement.model.js';
import { Employee } from '../../employees/models/employee.model.js';

import {
  STORY_STATUS_VALUES,
} from '../constants/story.constants.js';

const ensureOrganizationExists = async (
  organizationId,
  session = null
) => {
  const query = Organization.findOne({
    _id: organizationId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const organization = await query;

  if (!organization) {
    const error = new Error(
      'Organization not found.'
    );

    error.statusCode = 404;
    error.code = 'ORGANIZATION_NOT_FOUND';

    throw error;
  }

  return organization;
};

const ensureProjectExists = async (
  organizationId,
  projectId,
  session = null
) => {
  const query = Project.findOne({
    _id: projectId,
    organizationId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const project = await query;

  if (!project) {
    const error = new Error(
      'Project not found or does not belong to this organization.'
    );

    error.statusCode = 404;
    error.code = 'PROJECT_NOT_FOUND';

    throw error;
  }

  return project;
};

const ensureMilestoneExists = async (
  organizationId,
  projectId,
  milestoneId,
  session = null
) => {
  const query = Milestone.findOne({
    _id: milestoneId,
    organizationId,
    projectId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const milestone = await query;

  if (!milestone) {
    const error = new Error(
      'Milestone not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'MILESTONE_NOT_FOUND';

    throw error;
  }

  return milestone;
};

const ensureSprintExists = async (
  organizationId,
  projectId,
  milestoneId,
  sprintId,
  session = null
) => {
  const query = Sprint.findOne({
    _id: sprintId,
    organizationId,
    projectId,
    milestoneId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const sprint = await query;

  if (!sprint) {
    const error = new Error(
      'Sprint not found or does not belong to this milestone.'
    );

    error.statusCode = 404;
    error.code = 'SPRINT_NOT_FOUND';

    throw error;
  }

  return sprint;
};

const ensureRequirementExists = async (
  organizationId,
  projectId,
  requirementId,
  session = null
) => {
  const query = Requirement.findOne({
    _id: requirementId,
    organizationId,
    projectId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const requirement = await query;

  if (!requirement) {
    const error = new Error(
      'Requirement not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'REQUIREMENT_NOT_FOUND';

    throw error;
  }

  return requirement;
};

const ensureEmployeeExists = async (
  organizationId,
  employeeId,
  session = null
) => {
  const query = Employee.findOne({
    _id: employeeId,
    organizationId,
    deletedAt: null,
    status: 'ACTIVE',
  });

  if (session) {
    query.session(session);
  }

  const employee = await query;

  if (!employee) {
    const error = new Error(
      'Story owner must belong to the organization and be active.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_STORY_OWNER';

    throw error;
  }

  return employee;
};

const ensureUniqueStoryId = async (
  organizationId,
  storyId,
  excludeId = null,
  session = null
) => {
  const filter = {
    organizationId,
    storyId,
    deletedAt: null,
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId,
    };
  }

  const query = Story.findOne(filter);

  if (session) {
    query.session(session);
  }

  const existing = await query;

  if (existing) {
    const error = new Error(
      `Story ID "${storyId}" already exists in this organization.`
    );

    error.statusCode = 409;
    error.code = 'STORY_ID_ALREADY_EXISTS';

    throw error;
  }
};

const populateStory = (query) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName status projectHealth',
    })
    .populate({
      path: 'milestoneId',
      select:
        'name weight projectId',
    })
    .populate({
      path: 'sprintId',
      select:
        'name goal startDate endDate status',
    })
    .populate({
      path: 'requirementId',
      select:
        'requirementId title status version priority',
    })
    .populate({
      path: 'ownerId',
      select:
        'employeeCode displayName firstName lastName email',
    })
    .populate({
      path: 'createdBy',
      select: 'name email',
    })
    .populate({
      path: 'updatedBy',
      select: 'name email',
    });
};

export const listStories = async (filters) => {
  const {
    organizationId,
    projectId,
    milestoneId,
    sprintId,
    requirementId,
    ownerId,
    status,
    priority,
    search,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = filters;

  const query = {
    organizationId,
    deletedAt: null,
  };

  if (projectId) {
    query.projectId = projectId;
  }

  if (milestoneId) {
    query.milestoneId = milestoneId;
  }

  if (sprintId) {
    query.sprintId = sprintId;
  }

  if (requirementId) {
    query.requirementId = requirementId;
  }

  if (ownerId) {
    query.ownerId = ownerId;
  }

  if (status) {
    query.status = status;
  }

  if (priority) {
    query.priority = priority;
  }

  if (search) {
    query.$or = [
      {
        storyId: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        title: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        description: {
          $regex: search,
          $options: 'i',
        },
      },
    ];
  }

  const skip = (page - 1) * limit;

  const sort = {
    [sortBy]: sortOrder === 'asc' ? 1 : -1,
  };

  const [items, total] = await Promise.all([
    populateStory(
      Story.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
    ),

    Story.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};

export const getStoryById = async (
  organizationId,
  storyId
) => {
  const query = Story.findOne({
    _id: storyId,
    organizationId,
    deletedAt: null,
  });

  const story = await populateStory(query);

  if (!story) {
    const error = new Error(
      'Story not found.'
    );

    error.statusCode = 404;
    error.code = 'STORY_NOT_FOUND';

    throw error;
  }

  return story;
};

export const createStory = async (
  data,
  userId
) => {
  const session = await mongoose.startSession();

  try {
    let createdStory;

    await session.withTransaction(async () => {
      await ensureOrganizationExists(
        data.organizationId,
        session
      );

      await ensureProjectExists(
        data.organizationId,
        data.projectId,
        session
      );

      await ensureMilestoneExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        session
      );

      await ensureSprintExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        data.sprintId,
        session
      );

      await ensureRequirementExists(
        data.organizationId,
        data.projectId,
        data.requirementId,
        session
      );

      await ensureEmployeeExists(
        data.organizationId,
        data.ownerId,
        session
      );

      await ensureUniqueStoryId(
        data.organizationId,
        data.storyId,
        null,
        session
      );

      const [story] = await Story.create(
        [
          {
            ...data,
            createdBy: userId,
          },
        ],
        {
          session,
        }
      );

      createdStory = story;
    });

    return getStoryById(
      data.organizationId,
      createdStory._id
    );
  } finally {
    await session.endSession();
  }
};

export const updateStory = async (
  organizationId,
  storyId,
  data,
  userId
) => {
  const session = await mongoose.startSession();

  try {
    let updatedId;

    await session.withTransaction(async () => {
      const story = await Story.findOne({
        _id: storyId,
        organizationId,
        deletedAt: null,
      }).session(session);

      if (!story) {
        const error = new Error(
          'Story not found.'
        );

        error.statusCode = 404;
        error.code = 'STORY_NOT_FOUND';

        throw error;
      }

      const milestoneId =
        data.milestoneId ??
        story.milestoneId;

      const sprintId =
        data.sprintId ??
        story.sprintId;

      const requirementId =
        data.requirementId ??
        story.requirementId;

      if (data.milestoneId) {
        await ensureMilestoneExists(
          organizationId,
          story.projectId,
          data.milestoneId,
          session
        );
      }

      await ensureSprintExists(
        organizationId,
        story.projectId,
        milestoneId,
        sprintId,
        session
      );

      await ensureRequirementExists(
        organizationId,
        story.projectId,
        requirementId,
        session
      );

      if (data.ownerId) {
        await ensureEmployeeExists(
          organizationId,
          data.ownerId,
          session
        );
      }

      await story.updateOne(
        {
          $set: {
            ...data,
            updatedBy: userId,
          },
        },
        {
          session,
        }
      );

      updatedId = story._id;
    });

    return getStoryById(
      organizationId,
      updatedId
    );
  } finally {
    await session.endSession();
  }
};

export const updateStoryStatus = async (
  organizationId,
  storyId,
  status,
  userId
) => {
  if (!STORY_STATUS_VALUES.includes(status)) {
    const error = new Error(
      'Invalid story status.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_STORY_STATUS';

    throw error;
  }

  const story = await Story.findOne({
    _id: storyId,
    organizationId,
    deletedAt: null,
  });

  if (!story) {
    const error = new Error(
      'Story not found.'
    );

    error.statusCode = 404;
    error.code = 'STORY_NOT_FOUND';

    throw error;
  }

  story.status = status;
  story.updatedBy = userId;

  await story.save();

  return getStoryById(
    organizationId,
    story._id
  );
};

export const deleteStory = async (
  organizationId,
  storyId,
  userId
) => {
  const story = await Story.findOne({
    _id: storyId,
    organizationId,
    deletedAt: null,
  });

  if (!story) {
    const error = new Error(
      'Story not found.'
    );

    error.statusCode = 404;
    error.code = 'STORY_NOT_FOUND';

    throw error;
  }

  story.deletedAt = new Date();
  story.deletedBy = userId;
  story.updatedBy = userId;

  await story.save();

  return {
    id: story._id,
    deleted: true,
  };
};