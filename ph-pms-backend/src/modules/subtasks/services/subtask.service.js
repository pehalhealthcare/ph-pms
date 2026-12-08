import mongoose from 'mongoose';

import { Subtask } from '../models/subtask.model.js';

import { Organization } from '../../organizations/models/organization.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Task } from '../../tasks/models/task.model.js';
import { Employee } from '../../employees/models/employee.model.js';

import {
  SUBTASK_STATUS_VALUES,
} from '../constants/subtask.constants.js';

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

const ensureTaskExists = async (
  organizationId,
  projectId,
  taskId,
  session = null
) => {
  const query = Task.findOne({
    _id: taskId,
    organizationId,
    projectId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const task = await query;

  if (!task) {
    const error = new Error(
      'Task not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'TASK_NOT_FOUND';

    throw error;
  }

  return task;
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
      'Assignee must belong to the organization and be active.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_SUBTASK_ASSIGNEE';

    throw error;
  }

  return employee;
};

const ensureUniqueSubtaskId = async (
  organizationId,
  subtaskId,
  excludeId = null,
  session = null
) => {
  const filter = {
    organizationId,
    subtaskId,
    deletedAt: null,
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId,
    };
  }

  const query = Subtask.findOne(filter);

  if (session) {
    query.session(session);
  }

  const existing = await query;

  if (existing) {
    const error = new Error(
      `Subtask ID "${subtaskId}" already exists in this organization.`
    );

    error.statusCode = 409;
    error.code = 'SUBTASK_ID_ALREADY_EXISTS';

    throw error;
  }
};

const populateSubtask = (query) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName status projectHealth',
    })
    .populate({
      path: 'taskId',
      select:
        'taskId title status priority assigneeId',
    })
    .populate({
      path: 'assigneeId',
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

export const listSubtasks = async (filters) => {
  const {
    organizationId,
    projectId,
    taskId,
    assigneeId,
    status,
    priority,
    search,
    dueFrom,
    dueTo,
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

  if (taskId) {
    query.taskId = taskId;
  }

  if (assigneeId) {
    query.assigneeId = assigneeId;
  }

  if (status) {
    query.status = status;
  }

  if (priority) {
    query.priority = priority;
  }

  if (dueFrom || dueTo) {
    query.dueDate = {};

    if (dueFrom) {
      query.dueDate.$gte = dueFrom;
    }

    if (dueTo) {
      query.dueDate.$lte = dueTo;
    }
  }

  if (search) {
    query.$or = [
      {
        subtaskId: {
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
    populateSubtask(
      Subtask.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
    ),

    Subtask.countDocuments(query),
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

export const getSubtaskById = async (
  organizationId,
  subtaskId
) => {
  const query = Subtask.findOne({
    _id: subtaskId,
    organizationId,
    deletedAt: null,
  });

  const subtask = await populateSubtask(query);

  if (!subtask) {
    const error = new Error(
      'Subtask not found.'
    );

    error.statusCode = 404;
    error.code = 'SUBTASK_NOT_FOUND';

    throw error;
  }

  return subtask;
};

export const createSubtask = async (
  data,
  userId
) => {
  const session = await mongoose.startSession();

  try {
    let createdSubtask;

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

      await ensureTaskExists(
        data.organizationId,
        data.projectId,
        data.taskId,
        session
      );

      await ensureEmployeeExists(
        data.organizationId,
        data.assigneeId,
        session
      );

      await ensureUniqueSubtaskId(
        data.organizationId,
        data.subtaskId,
        null,
        session
      );

      const [subtask] =
        await Subtask.create(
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

      createdSubtask = subtask;
    });

    return getSubtaskById(
      data.organizationId,
      createdSubtask._id
    );
  } finally {
    await session.endSession();
  }
};

export const updateSubtask = async (
  organizationId,
  subtaskId,
  data,
  userId
) => {
  const session = await mongoose.startSession();

  try {
    let updatedId;

    await session.withTransaction(async () => {
      const subtask =
        await Subtask.findOne({
          _id: subtaskId,
          organizationId,
          deletedAt: null,
        }).session(session);

      if (!subtask) {
        const error = new Error(
          'Subtask not found.'
        );

        error.statusCode = 404;
        error.code = 'SUBTASK_NOT_FOUND';

        throw error;
      }

      if (data.assigneeId) {
        await ensureEmployeeExists(
          organizationId,
          data.assigneeId,
          session
        );
      }

      await subtask.updateOne(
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

      updatedId = subtask._id;
    });

    return getSubtaskById(
      organizationId,
      updatedId
    );
  } finally {
    await session.endSession();
  }
};

export const updateSubtaskStatus = async (
  organizationId,
  subtaskId,
  status,
  userId
) => {
  if (!SUBTASK_STATUS_VALUES.includes(status)) {
    const error = new Error(
      'Invalid subtask status.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_SUBTASK_STATUS';

    throw error;
  }

  const subtask =
    await Subtask.findOne({
      _id: subtaskId,
      organizationId,
      deletedAt: null,
    });

  if (!subtask) {
    const error = new Error(
      'Subtask not found.'
    );

    error.statusCode = 404;
    error.code = 'SUBTASK_NOT_FOUND';

    throw error;
  }

  subtask.status = status;
  subtask.updatedBy = userId;

  await subtask.save();

  return getSubtaskById(
    organizationId,
    subtask._id
  );
};

export const deleteSubtask = async (
  organizationId,
  subtaskId,
  userId
) => {
  const subtask =
    await Subtask.findOne({
      _id: subtaskId,
      organizationId,
      deletedAt: null,
    });

  if (!subtask) {
    const error = new Error(
      'Subtask not found.'
    );

    error.statusCode = 404;
    error.code = 'SUBTASK_NOT_FOUND';

    throw error;
  }

  subtask.deletedAt = new Date();
  subtask.deletedBy = userId;
  subtask.updatedBy = userId;

  await subtask.save();

  return {
    id: subtask._id,
    deleted: true,
  };
};