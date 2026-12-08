import mongoose from 'mongoose';

import {
  TaskDependency,
} from '../models/taskDependency.model.js';

import { Organization } from '../../organizations/models/organization.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Task } from '../../tasks/models/task.model.js';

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
    error.code =
      'ORGANIZATION_NOT_FOUND';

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
    error.code =
      'PROJECT_NOT_FOUND';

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
    error.code =
      'TASK_NOT_FOUND';

    throw error;
  }

  return task;
};

/**
 * Checks whether adding:
 *
 * task -> dependsOnTask
 *
 * would create a circular dependency.
 *
 * Example:
 *
 * A -> B
 * B -> C
 *
 * Adding:
 *
 * C -> A
 *
 * would create:
 *
 * A -> B -> C -> A
 */
const wouldCreateCycle = async (
  organizationId,
  projectId,
  taskId,
  dependsOnTaskId,
  session = null
) => {
  const visited = new Set();

  const queue = [dependsOnTaskId];

  while (queue.length > 0) {
    const currentTaskId =
      queue.shift();

    const currentKey =
      currentTaskId.toString();

    if (currentKey === taskId.toString()) {
      return true;
    }

    if (visited.has(currentKey)) {
      continue;
    }

    visited.add(currentKey);

    const query =
      TaskDependency.find({
        organizationId,
        projectId,
        taskId:
          currentTaskId,
        deletedAt: null,
      }).select(
        'dependsOnTaskId'
      );

    if (session) {
      query.session(session);
    }

    const dependencies =
      await query;

    for (const dependency of dependencies) {
      queue.push(
        dependency.dependsOnTaskId
      );
    }
  }

  return false;
};

const ensureNoCycle = async (
  organizationId,
  projectId,
  taskId,
  dependsOnTaskId,
  session = null
) => {
  const cycle =
    await wouldCreateCycle(
      organizationId,
      projectId,
      taskId,
      dependsOnTaskId,
      session
    );

  if (cycle) {
    const error = new Error(
      'This dependency would create a circular task dependency.'
    );

    error.statusCode = 422;
    error.code =
      'TASK_DEPENDENCY_CYCLE';

    throw error;
  }
};

const ensureUniqueDependency =
  async (
    organizationId,
    taskId,
    dependsOnTaskId,
    type,
    excludeId = null,
    session = null
  ) => {
    const filter = {
      organizationId,
      taskId,
      dependsOnTaskId,
      type,
      deletedAt: null,
    };

    if (excludeId) {
      filter._id = {
        $ne: excludeId,
      };
    }

    const query =
      TaskDependency.findOne(
        filter
      );

    if (session) {
      query.session(session);
    }

    const existing =
      await query;

    if (existing) {
      const error = new Error(
        'This task dependency already exists.'
      );

      error.statusCode = 409;
      error.code =
        'TASK_DEPENDENCY_ALREADY_EXISTS';

      throw error;
    }
  };

const populateDependency = (
  query
) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName status',
    })
    .populate({
      path: 'taskId',
      select:
        'taskId title status priority assigneeId',
    })
    .populate({
      path: 'dependsOnTaskId',
      select:
        'taskId title status priority assigneeId',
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

export const listTaskDependencies =
  async (filters) => {
    const {
      organizationId,
      projectId,
      taskId,
      dependsOnTaskId,
      type,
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
      query.projectId =
        projectId;
    }

    if (taskId) {
      query.taskId = taskId;
    }

    if (dependsOnTaskId) {
      query.dependsOnTaskId =
        dependsOnTaskId;
    }

    if (type) {
      query.type = type;
    }

    const skip =
      (page - 1) * limit;

    const sort = {
      [sortBy]:
        sortOrder === 'asc'
          ? 1
          : -1,
    };

    const [
      items,
      total,
    ] = await Promise.all([
      populateDependency(
        TaskDependency.find(
          query
        )
          .sort(sort)
          .skip(skip)
          .limit(limit)
      ),

      TaskDependency.countDocuments(
        query
      ),
    ]);

    return {
      items,

      pagination: {
        page,
        limit,
        total,
        totalPages:
          Math.ceil(
            total / limit
          ),
        hasNextPage:
          page * limit < total,
        hasPreviousPage:
          page > 1,
      },
    };
  };

export const getTaskDependencyById =
  async (
    organizationId,
    dependencyId
  ) => {
    const query =
      TaskDependency.findOne({
        _id: dependencyId,
        organizationId,
        deletedAt: null,
      });

    const dependency =
      await populateDependency(
        query
      );

    if (!dependency) {
      const error = new Error(
        'Task dependency not found.'
      );

      error.statusCode = 404;
      error.code =
        'TASK_DEPENDENCY_NOT_FOUND';

      throw error;
    }

    return dependency;
  };

export const createTaskDependency =
  async (
    data,
    userId
  ) => {
    const session =
      await mongoose.startSession();

    try {
      let createdDependency;

      await session.withTransaction(
        async () => {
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

          await ensureTaskExists(
            data.organizationId,
            data.projectId,
            data.dependsOnTaskId,
            session
          );

          await ensureNoCycle(
            data.organizationId,
            data.projectId,
            data.taskId,
            data.dependsOnTaskId,
            session
          );

          await ensureUniqueDependency(
            data.organizationId,
            data.taskId,
            data.dependsOnTaskId,
            data.type,
            null,
            session
          );

          const [
            dependency,
          ] =
            await TaskDependency.create(
              [
                {
                  ...data,
                  createdBy:
                    userId,
                },
              ],
              {
                session,
              }
            );

          createdDependency =
            dependency;
        }
      );

      return getTaskDependencyById(
        data.organizationId,
        createdDependency._id
      );
    } finally {
      await session.endSession();
    }
  };

export const updateTaskDependency =
  async (
    organizationId,
    dependencyId,
    data,
    userId
  ) => {
    const session =
      await mongoose.startSession();

    try {
      let updatedId;

      await session.withTransaction(
        async () => {
          const dependency =
            await TaskDependency.findOne(
              {
                _id: dependencyId,
                organizationId,
                deletedAt: null,
              }
            ).session(session);

          if (!dependency) {
            const error = new Error(
              'Task dependency not found.'
            );

            error.statusCode = 404;
            error.code =
              'TASK_DEPENDENCY_NOT_FOUND';

            throw error;
          }

          if (data.type) {
            await ensureUniqueDependency(
              organizationId,
              dependency.taskId,
              dependency.dependsOnTaskId,
              data.type,
              dependency._id,
              session
            );
          }

          await dependency.updateOne(
            {
              $set: {
                ...data,
                updatedBy:
                  userId,
              },
            },
            {
              session,
            }
          );

          updatedId =
            dependency._id;
        }
      );

      return getTaskDependencyById(
        organizationId,
        updatedId
      );
    } finally {
      await session.endSession();
    }
  };

export const deleteTaskDependency =
  async (
    organizationId,
    dependencyId,
    userId
  ) => {
    const dependency =
      await TaskDependency.findOne(
        {
          _id: dependencyId,
          organizationId,
          deletedAt: null,
        }
      );

    if (!dependency) {
      const error = new Error(
        'Task dependency not found.'
      );

      error.statusCode = 404;
      error.code =
        'TASK_DEPENDENCY_NOT_FOUND';

      throw error;
    }

    dependency.deletedAt =
      new Date();

    dependency.deletedBy =
      userId;

    dependency.updatedBy =
      userId;

    await dependency.save();

    return {
      id: dependency._id,
      deleted: true,
    };
  };