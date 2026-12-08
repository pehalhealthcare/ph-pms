import {
  getNextSprintCode,
  listSprints,
  getSprintById,
  createSprint,
  updateSprint,
  updateSprintStatus,
  deleteSprint,
} from '../services/sprint.service.js';

export const getNextCode = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const result = await getNextSprintCode(organizationId);

    return res.status(200).json({
      success: true,
      message: 'Next sprint code generated.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getSprints = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const result = await listSprints({
      ...req.query,
      organizationId,
    });

    return res.status(200).json({
      success: true,
      message:
        'Sprints fetched successfully.',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getSprint = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.user?.organizationId;

    const sprint = await getSprintById(
      organizationId,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Sprint fetched successfully.',
      data: sprint,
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

    const sprint = await createSprint(
      {
        ...req.body,
        organizationId,
      },
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message:
        'Sprint created successfully.',
      data: sprint,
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

    const sprint = await updateSprint(
      organizationId,
      req.params.id,
      req.body,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Sprint updated successfully.',
      data: sprint,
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

    const sprint =
      await updateSprintStatus(
        organizationId,
        req.params.id,
        req.body.status,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Sprint status updated successfully.',
      data: sprint,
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

    const result = await deleteSprint(
      organizationId,
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Sprint deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};