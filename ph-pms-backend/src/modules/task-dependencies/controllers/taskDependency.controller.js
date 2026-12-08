import {
  listTaskDependencies,
  getTaskDependencyById,
  createTaskDependency,
  updateTaskDependency,
  deleteTaskDependency,
} from '../services/taskDependency.service.js';

export const getTaskDependencies =
  async (
    req,
    res,
    next
  ) => {
    try {
      const result =
        await listTaskDependencies(
          req.query
        );

      return res.status(200).json({
        success: true,
        message:
          'Task dependencies fetched successfully.',
        data: result.items,
        pagination:
          result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

export const getTaskDependency =
  async (
    req,
    res,
    next
  ) => {
    try {
      const dependency =
        await getTaskDependencyById(
          req.query.organizationId,
          req.params.id
        );

      return res.status(200).json({
        success: true,
        message:
          'Task dependency fetched successfully.',
        data: dependency,
      });
    } catch (error) {
      next(error);
    }
  };

export const create =
  async (
    req,
    res,
    next
  ) => {
    try {
      const dependency =
        await createTaskDependency(
          req.body,
          req.user.id
        );

      return res.status(201).json({
        success: true,
        message:
          'Task dependency created successfully.',
        data: dependency,
      });
    } catch (error) {
      next(error);
    }
  };

export const update =
  async (
    req,
    res,
    next
  ) => {
    try {
      const dependency =
        await updateTaskDependency(
          req.body.organizationId,
          req.params.id,
          req.body,
          req.user.id
        );

      return res.status(200).json({
        success: true,
        message:
          'Task dependency updated successfully.',
        data: dependency,
      });
    } catch (error) {
      next(error);
    }
  };

export const remove =
  async (
    req,
    res,
    next
  ) => {
    try {
      const result =
        await deleteTaskDependency(
          req.body.organizationId,
          req.params.id,
          req.user.id
        );

      return res.status(200).json({
        success: true,
        message:
          'Task dependency deleted successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };