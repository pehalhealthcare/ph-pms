import mongoose from 'mongoose';

import { Task } from '../models/task.model.js';

import { Organization } from '../../organizations/models/organization.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Milestone } from '../../milestones/models/milestone.model.js';
import { Sprint } from '../../sprints/models/sprint.model.js';
import { Requirement } from '../../requirements/models/requirement.model.js';
import { Story } from '../../stories/models/story.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { User } from '../../users/models/user.model.js';
import { writeAuditEvent } from '../../audit/services/audit.service.js';

import {
  TASK_STATUS_VALUES,
} from '../constants/task.constants.js';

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
  const filter = {
    _id: sprintId,
    organizationId,
    projectId,
    deletedAt: null,
  };

  const query = Sprint.findOne(filter);

  if (session) {
    query.session(session);
  }

  const sprint = await query;

  if (!sprint) {
    const error = new Error(
      'Sprint not found or does not belong to this project.'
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

const ensureStoryExists = async (
  organizationId,
  projectId,
  milestoneId,
  sprintId,
  requirementId,
  storyId,
  session = null
) => {
  const filter = {
    _id: storyId,
    organizationId,
    projectId,
    deletedAt: null,
  };

  if (milestoneId) filter.milestoneId = milestoneId;
  if (sprintId) filter.sprintId = sprintId;
  if (requirementId) filter.requirementId = requirementId;

  const query = Story.findOne(filter);

  if (session) {
    query.session(session);
  }

  const story = await query;

  if (!story) {
    const error = new Error(
      'Story not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'STORY_NOT_FOUND';

    throw error;
  }

  return story;
};

const ensureEmployeeExists = async (
  organizationId,
  employeeId,
  session = null
) => {
  const empQuery = Employee.findOne({
    $or: [{ _id: employeeId }, { userId: employeeId }],
    organizationId,
    deletedAt: null,
  });

  if (session) {
    empQuery.session(session);
  }

  const employee = await empQuery;
  if (employee) return employee;

  const userQuery = User.findOne({
    _id: employeeId,
    organizationId,
  });
  if (session) {
    userQuery.session(session);
  }
  const user = await userQuery;
  if (user) return user;

  return null;
};

const ensureUniqueTaskId = async (
  organizationId,
  taskId,
  excludeId = null,
  session = null
) => {
  const filter = {
    organizationId,
    taskId,
    deletedAt: null,
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId,
    };
  }

  const query = Task.findOne(filter);

  if (session) {
    query.session(session);
  }

  const existing = await query;

  if (existing) {
    const error = new Error(
      `Task ID "${taskId}" already exists in this organization.`
    );

    error.statusCode = 409;
    error.code = 'TASK_ID_ALREADY_EXISTS';

    throw error;
  }
};

const populateTask = (query) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName status projectHealth',
    })
    .populate({
      path: 'milestoneId',
      select:
        'name title milestoneCode weight projectId',
    })
    .populate({
      path: 'sprintId',
      select:
        'sprintCode name goal startDate endDate status',
    })
    .populate({
      path: 'requirementId',
      select:
        'requirementId title status version priority',
    })
    .populate({
      path: 'storyId',
      select:
        'storyId title status priority storyPoints',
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

const findTaskQuery = (organizationId, taskId) => {
  const query = { deletedAt: null };
  if (organizationId) {
    query.organizationId = organizationId;
  }
  if (mongoose.Types.ObjectId.isValid(taskId)) {
    query.$or = [{ _id: taskId }, { taskId: taskId }];
  } else {
    query.taskId = taskId;
  }
  return query;
};

export const getNextTaskCode = async (organizationId) => {
  const query = { deletedAt: null };
  if (organizationId) {
    query.organizationId = organizationId;
  }
  const count = await Task.countDocuments(query);
  let seq = count + 1;
  let nextCode = `TSK-${String(seq).padStart(4, '0')}`;
  while (await Task.exists({ ...query, taskId: nextCode })) {
    seq += 1;
    nextCode = `TSK-${String(seq).padStart(4, '0')}`;
  }
  return { nextCode, totalTasks: count, sequence: seq };
};

export const listTasks = async (filters) => {
  const {
    organizationId,
    projectId,
    milestoneId,
    sprintId,
    requirementId,
    storyId,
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
    deletedAt: null,
  };

  if (organizationId) {
    query.organizationId = organizationId;
  }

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

  if (storyId) {
    query.storyId = storyId;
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
        taskId: {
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
    populateTask(
      Task.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
    ),

    Task.countDocuments(query),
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

export const getTaskById = async (
  organizationId,
  taskId
) => {
  const query = Task.findOne(
    findTaskQuery(organizationId, taskId)
  );

  const task = await populateTask(query);

  if (!task) {
    const error = new Error(
      'Task not found.'
    );

    error.statusCode = 404;
    error.code = 'TASK_NOT_FOUND';

    throw error;
  }

  return task;
};

export const createTask = async (
  data,
  userId
) => {
  let taskId = data.taskId;
  if (!taskId) {
    const generated = await getNextTaskCode(data.organizationId);
    taskId = generated.nextCode;
  }

  const executeCreate = async (session = null) => {
    await ensureOrganizationExists(
      data.organizationId,
      session
    );

    await ensureProjectExists(
      data.organizationId,
      data.projectId,
      session
    );

    if (data.milestoneId) {
      await ensureMilestoneExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        session
      );
    }

    if (data.sprintId) {
      await ensureSprintExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        data.sprintId,
        session
      );
    }

    if (data.requirementId) {
      await ensureRequirementExists(
        data.organizationId,
        data.projectId,
        data.requirementId,
        session
      );
    }

    if (data.storyId) {
      await ensureStoryExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        data.sprintId,
        data.requirementId,
        data.storyId,
        session
      );
    }

    if (data.assigneeId) {
      await ensureEmployeeExists(
        data.organizationId,
        data.assigneeId,
        session
      );
    }

    await ensureUniqueTaskId(
      data.organizationId,
      taskId,
      null,
      session
    );

    const taskPayload = {
      ...data,
      taskId,
      createdBy: userId,
      activityLog: [
        {
          id: `EVT-${Date.now()}`,
          action: 'TASK_CREATED',
          previousState: 'None',
          newState: data.status || 'BACKLOG',
          performedBy: data.reporterName || 'User',
          timestamp: new Date().toISOString(),
          details: `Created task ${taskId}: ${data.title}`,
        },
      ],
    };

    if (session) {
      const [task] = await Task.create(
        [taskPayload],
        {
          session,
        }
      );
      return task;
    } else {
      const task = await Task.create(taskPayload);
      return task;
    }
  };

  let createdTask = null;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    createdTask = await executeCreate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      createdTask = await executeCreate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  const created = await getTaskById(
    data.organizationId,
    createdTask._id
  );

  writeAuditEvent({
    organizationId: data.organizationId,
    actorId: userId,
    action: 'TASK_CREATED',
    resourceType: 'Task',
    resourceId: String(createdTask._id),
    metadata: { status: created.status, field: created.taskId },
  }).catch(() => {});

  return created;
};

export const updateTask = async (
  organizationId,
  taskId,
  data,
  userId
) => {
  const executeUpdate = async (session = null) => {
    const query = Task.findOne(
      findTaskQuery(organizationId, taskId)
    );

    if (session) {
      query.session(session);
    }

    const task = await query;

    if (!task) {
      const error = new Error(
        'Task not found.'
      );

      error.statusCode = 404;
      error.code = 'TASK_NOT_FOUND';

      throw error;
    }

    if (data.milestoneId) {
      await ensureMilestoneExists(
        organizationId || task.organizationId,
        task.projectId,
        data.milestoneId,
        session
      );
    }

    if (data.sprintId) {
      await ensureSprintExists(
        organizationId || task.organizationId,
        task.projectId,
        data.milestoneId || task.milestoneId,
        data.sprintId,
        session
      );
    }

    if (data.requirementId) {
      await ensureRequirementExists(
        organizationId || task.organizationId,
        task.projectId,
        data.requirementId,
        session
      );
    }

    if (data.storyId) {
      await ensureStoryExists(
        organizationId || task.organizationId,
        task.projectId,
        data.milestoneId || task.milestoneId,
        data.sprintId || task.sprintId,
        data.requirementId || task.requirementId,
        data.storyId,
        session
      );
    }

    if (data.assigneeId) {
      await ensureEmployeeExists(
        organizationId || task.organizationId,
        data.assigneeId,
        session
      );
    }

    const newEvents = [];
    if (data.status && data.status !== task.status) {
      newEvents.push({
        id: `EVT-${Date.now()}-st`,
        action: 'STATUS_TRANSITION',
        previousState: task.status || 'BACKLOG',
        newState: data.status,
        performedBy: 'Team Member',
        timestamp: new Date().toISOString(),
        details: `Updated status from ${task.status || 'BACKLOG'} to ${data.status}`,
      });
    }
    if (typeof data.actualHours === 'number' && data.actualHours !== task.actualHours) {
      newEvents.push({
        id: `EVT-${Date.now()}-tm`,
        action: 'TIME_LOGGED',
        previousState: `${task.actualHours || 0}h`,
        newState: `${data.actualHours}h`,
        performedBy: 'Team Member',
        timestamp: new Date().toISOString(),
        details: `Logged hours updated from ${task.actualHours || 0}h to ${data.actualHours}h`,
      });
    }
    if (data.assigneeName && data.assigneeName !== task.assigneeName) {
      newEvents.push({
        id: `EVT-${Date.now()}-as`,
        action: 'REASSIGNMENT',
        previousState: task.assigneeName || 'Unassigned',
        newState: data.assigneeName,
        performedBy: 'Team Member',
        timestamp: new Date().toISOString(),
        details: `Reassigned task to ${data.assigneeName}`,
      });
    }

    const updatePayload = {
      ...data,
      updatedBy: userId,
    };

    const mongoUpdate = newEvents.length
      ? { $set: updatePayload, $push: { activityLog: { $each: newEvents } } }
      : { $set: updatePayload };

    if (session) {
      await task.updateOne(mongoUpdate, { session });
    } else {
      await task.updateOne(mongoUpdate);
    }

    return task._id;
  };

  let updatedId = null;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    updatedId = await executeUpdate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      updatedId = await executeUpdate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  return getTaskById(
    organizationId,
    updatedId
  );
};

export const updateTaskStatus = async (
  organizationId,
  taskId,
  status,
  userId
) => {
  if (!TASK_STATUS_VALUES.includes(status)) {
    const error = new Error(
      'Invalid task status.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_TASK_STATUS';

    throw error;
  }

  const task = await Task.findOne(
    findTaskQuery(organizationId, taskId)
  );

  if (!task) {
    const error = new Error(
      'Task not found.'
    );

    error.statusCode = 404;
    error.code = 'TASK_NOT_FOUND';

    throw error;
  }

  const previousStatus = task.status;
  task.status = status;
  if (status === 'DONE') {
    task.progress = 100;
  }
  task.updatedBy = userId;
  task.activityLog = [
    ...(Array.isArray(task.activityLog) ? task.activityLog : []),
    {
      id: `EVT-${Date.now()}`,
      action: 'STATUS_TRANSITION',
      previousState: previousStatus || 'BACKLOG',
      newState: status,
      performedBy: 'Team Member',
      timestamp: new Date().toISOString(),
      details: `Moved ${task.taskId} from ${previousStatus || 'BACKLOG'} to ${status}`,
    },
  ];

  await task.save();

  writeAuditEvent({
    organizationId: organizationId || task.organizationId,
    actorId: userId,
    action: 'STATUS_TRANSITION',
    resourceType: 'Task',
    resourceId: String(task._id),
    metadata: { status, field: task.taskId },
  }).catch(() => {});

  return getTaskById(
    organizationId || task.organizationId,
    task._id
  );
};

export const deleteTask = async (
  organizationId,
  taskId,
  userId
) => {
  const task = await Task.findOne(
    findTaskQuery(organizationId, taskId)
  );

  if (!task) {
    const error = new Error(
      'Task not found.'
    );

    error.statusCode = 404;
    error.code = 'TASK_NOT_FOUND';

    throw error;
  }

  task.deletedAt = new Date();
  task.deletedBy = userId;
  task.updatedBy = userId;

  await task.save();

  return {
    id: task._id,
    deleted: true,
  };
};