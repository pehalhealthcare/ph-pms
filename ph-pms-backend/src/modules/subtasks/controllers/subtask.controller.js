import {
  listSubtasks,
  getSubtaskById,
  createSubtask,
  updateSubtask,
  updateSubtaskStatus,
  deleteSubtask,
} from '../services/subtask.service.js';

export const getSubtasks = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await listSubtasks(req.query);

    return res.status(200).json({
      success: true,
      message:
        'Subtasks fetched successfully.',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getSubtask = async (
  req,
  res,
  next
) => {
  try {
    const subtask =
      await getSubtaskById(
        req.query.organizationId,
        req.params.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Subtask fetched successfully.',
      data: subtask,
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
    const subtask =
      await createSubtask(
        req.body,
        req.user.id
      );

    return res.status(201).json({
      success: true,
      message:
        'Subtask created successfully.',
      data: subtask,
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
    const subtask =
      await updateSubtask(
        req.body.organizationId,
        req.params.id,
        req.body,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Subtask updated successfully.',
      data: subtask,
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
    const subtask =
      await updateSubtaskStatus(
        req.body.organizationId,
        req.params.id,
        req.body.status,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Subtask status updated successfully.',
      data: subtask,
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
    const result =
      await deleteSubtask(
        req.body.organizationId,
        req.params.id,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Subtask deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};