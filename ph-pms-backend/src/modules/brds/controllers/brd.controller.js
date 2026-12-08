import {
  listBrds,
  getBrdById,
  getNextBrdCode,
  createBrd,
  updateBrd,
  deleteBrd,
} from '../services/brd.service.js';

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
      await getNextBrdCode({
        organizationId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Next BRD code generated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


export const getBrds = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const result =
      await listBrds({
        ...req.query,
        organizationId,
      });

    return res.status(200).json({
      success: true,
      message:
        'BRDs fetched successfully.',
      data: result.items,
      pagination:
        result.pagination,
    });
  } catch (error) {
    next(error);
  }
};


export const getBrd = async (
  req,
  res,
  next
) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;

    const brd =
      await getBrdById({
        organizationId,
        brdId:
          req.params.id,
      });

    return res.status(200).json({
      success: true,
      message:
        'BRD fetched successfully.',
      data: brd,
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

    const brd =
      await createBrd({
        ...req.body,
        organizationId,
        userId:
          req.user.id || req.user._id,
      });

    return res.status(201).json({
      success: true,
      message:
        'BRD created successfully.',
      data: brd,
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

    const brd =
      await updateBrd({
        ...req.body,
        organizationId,
        brdId:
          req.params.id,
        userId:
          req.user.id || req.user._id,
      });

    return res.status(200).json({
      success: true,
      message:
        'BRD updated successfully.',
      data: brd,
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
      await deleteBrd({
        organizationId,
        brdId:
          req.params.id,
        userId:
          req.user.id || req.user._id,
      });

    return res.status(200).json({
      success: true,
      message:
        'BRD deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};