import {
  listMilestones,
  getMilestoneById,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  getNextMilestoneCode,
} from '../services/milestone.service.js';


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones/next-code
 * ---------------------------------------------------------
 */
export const getNextCode = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const result =
      await getNextMilestoneCode({
        organizationId,
      });

    return res.status(200).json({
      success: true,
      message: 'Next milestone code generated.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones
 * ---------------------------------------------------------
 */
export const getMilestones = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const result =
      await listMilestones({
        ...req.query,
        organizationId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Milestones fetched successfully.',
      data: result.items,
      pagination:
        result.pagination,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones/:id
 * ---------------------------------------------------------
 */
export const getMilestone = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const milestone =
      await getMilestoneById({
        organizationId,
        milestoneId:
          req.params.id,
      });

    return res.status(200).json({
      success: true,
      message:
        'Milestone fetched successfully.',
      data: milestone,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * ---------------------------------------------------------
 * POST /api/v1/milestones
 * ---------------------------------------------------------
 */
export const create = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body.organizationId ||
      req.user?.organizationId;

    const milestone =
      await createMilestone({
        ...req.body,
        organizationId,
        userId:
          req.user.id || req.user._id,
      });

    return res.status(201).json({
      success: true,
      message:
        'Milestone created successfully.',
      data: milestone,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * ---------------------------------------------------------
 * PATCH /api/v1/milestones/:id
 * ---------------------------------------------------------
 */
export const update = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.body.organizationId ||
      req.user?.organizationId;

    const milestone =
      await updateMilestone({
        ...req.body,
        organizationId,
        milestoneId:
          req.params.id,
        userId:
          req.user.id || req.user._id,
      });

    return res.status(200).json({
      success: true,
      message:
        'Milestone updated successfully.',
      data: milestone,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * ---------------------------------------------------------
 * DELETE /api/v1/milestones/:id
 * ---------------------------------------------------------
 */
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

    const result =
      await deleteMilestone({
        organizationId,
        milestoneId:
          req.params.id,

        userId:
          req.user.id || req.user._id,
      });

    return res.status(200).json({
      success: true,
      message:
        'Milestone deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};