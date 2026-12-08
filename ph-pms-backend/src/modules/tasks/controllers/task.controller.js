import {
  getNextTaskCode,
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from '../services/task.service.js';

export const getNextCode = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const result = await getNextTaskCode(organizationId);

    return res.status(200).json({
      success: true,
      message: 'Next task code fetched successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getTasks = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const result = await listTasks({
      ...req.query,
      organizationId,
    });

    return res.status(200).json({
      success: true,
      message:
        'Tasks fetched successfully.',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getTask = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const task = await getTaskById(
      organizationId,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Task fetched successfully.',
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const create = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.user?.organizationId;

    const task = await createTask(
      {
        ...req.body,
        organizationId,
      },
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message:
        'Task created successfully.',
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const update = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.query?.organizationId ||
      req.user?.organizationId;

    const task = await updateTask(
      organizationId,
      req.params.id,
      req.body,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Task updated successfully.',
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.query?.organizationId ||
      req.user?.organizationId;

    const task =
      await updateTaskStatus(
        organizationId,
        req.params.id,
        req.body.status,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Task status updated successfully.',
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

export const remove = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.query?.organizationId ||
      req.user?.organizationId;

    const result = await deleteTask(
      organizationId,
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Task deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};