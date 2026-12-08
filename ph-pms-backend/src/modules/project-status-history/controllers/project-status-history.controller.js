import {
  listProjectStatusHistory,
  getProjectStatusHistoryById,
  getProjectHistory,
} from '../services/project-status-history.service.js';


/**
 * =========================================================
 * GET ALL PROJECT STATUS HISTORY
 * =========================================================
 *
 * GET /api/v1/project-status-history
 */
export const getProjectStatusHistories = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await listProjectStatusHistory({
        ...req.query,
        organizationId:
          req.user.organizationId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Project status history fetched successfully.',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * =========================================================
 * GET SINGLE PROJECT STATUS HISTORY
 * =========================================================
 *
 * GET /api/v1/project-status-history/:id
 */
export const getProjectStatusHistory = async (
  req,
  res,
  next
) => {
  try {
    const history =
      await getProjectStatusHistoryById({
        organizationId:
          req.user.organizationId,

        historyId:
          req.params.id,
      });

    return res.status(200).json({
      success: true,
      message:
        'Project status history fetched successfully.',
      data: history,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * =========================================================
 * GET HISTORY OF A SPECIFIC PROJECT
 * =========================================================
 *
 * GET /api/v1/projects/:projectId/status-history
 */
export const getProjectStatusHistoryList =
  async (
    req,
    res,
    next
  ) => {
    try {
      const result =
        await getProjectHistory({
          organizationId:
            req.user.organizationId,

          projectId:
            req.params.projectId,

          ...req.query,
        });

      return res.status(200).json({
        success: true,
        message:
          'Project status history fetched successfully.',
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };