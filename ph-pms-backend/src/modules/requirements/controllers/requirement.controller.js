import {
  listRequirements,
  getRequirementById,
  getNextRequirementCode,
  createRequirement,
  updateRequirement,
  updateRequirementStatus,
  getRequirementTraceability,
  deleteRequirement,
} from '../services/requirement.service.js';

export const getNextCode = async (req, res, next) => {
  try {
    const organizationId =
      req.query.organizationId || req.user?.organizationId;
    const result = await getNextRequirementCode({ organizationId });
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getRequirements = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const result = await listRequirements({
      ...req.query,
      organizationId,
    });

    return res.status(200).json({
      success: true,
      message: 'Requirements fetched successfully.',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getRequirement = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const requirement =
      await getRequirementById(
        organizationId,
        req.params.id
      );

    return res.status(200).json({
      success: true,
      message: 'Requirement fetched successfully.',
      data: requirement,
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
      req.body.organizationId ||
      req.user?.organizationId;

    const requirement =
      await createRequirement(
        { ...req.body, organizationId },
        req.user.id || req.user._id
      );

    return res.status(201).json({
      success: true,
      message: 'Requirement created successfully.',
      data: requirement,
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
      req.body.organizationId ||
      req.user?.organizationId;

    const requirement =
      await updateRequirement(
        organizationId,
        req.params.id,
        req.body,
        req.user.id || req.user._id
      );

    return res.status(200).json({
      success: true,
      message: 'Requirement updated successfully.',
      data: requirement,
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
      req.body.organizationId ||
      req.user?.organizationId;

    const requirement =
      await updateRequirementStatus(
        organizationId,
        req.params.id,
        req.body.status,
        req.user.id || req.user._id
      );

    return res.status(200).json({
      success: true,
      message:
        'Requirement status updated successfully.',
      data: requirement,
    });
  } catch (error) {
    next(error);
  }
};

export const getTraceability = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const traceability =
      await getRequirementTraceability(
        organizationId,
        req.params.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Requirement traceability fetched successfully.',
      data: traceability,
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
      req.body.organizationId ||
      req.query.organizationId ||
      req.user?.organizationId;

    const result =
      await deleteRequirement(
        organizationId,
        req.params.id,
        req.user.id || req.user._id
      );

    return res.status(200).json({
      success: true,
      message:
        'Requirement deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};