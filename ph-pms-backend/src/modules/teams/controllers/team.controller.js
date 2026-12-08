import {
  getTeams,
  getTeamById,
  createTeam,
  updateTeam,
  updateTeamStatus,
  deleteTeam,
} from '../services/team.service.js';

export const getTeamsController = async (
  req,
  res,
  next
) => {
  try {
    const {
      organizationId,
      page,
      limit,
      search,
      departmentId,
      type,
      status,
      teamLeadEmployeeId,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getTeams({
      organizationId,
      page,
      limit,
      search,
      departmentId,
      type,
      status,
      teamLeadEmployeeId,
      sortBy,
      sortOrder,
    });

    return res.status(200).json({
      success: true,
      message: 'Teams fetched successfully.',
      data: result.teams,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const getTeamController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: teamId,
    } = req.params;

    const {
      organizationId,
    } = req.query;

    const team = await getTeamById({
      organizationId,
      teamId,
    });

    return res.status(200).json({
      success: true,
      message: 'Team fetched successfully.',
      data: team,
    });
  } catch (error) {
    return next(error);
  }
};

export const createTeamController = async (
  req,
  res,
  next
) => {
  try {
    const {
      organizationId,
      ...payload
    } = req.body;

    const team = await createTeam({
      organizationId,
      payload,
      userId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Team created successfully.',
      data: team,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateTeamController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: teamId,
    } = req.params;

    const {
      organizationId,
      ...payload
    } = req.body;

    const team = await updateTeam({
      organizationId,
      teamId,
      payload,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Team updated successfully.',
      data: team,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateTeamStatusController =
  async (req, res, next) => {
    try {
      const {
        id: teamId,
      } = req.params;

      const {
        organizationId,
        status,
      } = req.body;

      const team =
        await updateTeamStatus({
          organizationId,
          teamId,
          status,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Team status updated successfully.',
        data: team,
      });
    } catch (error) {
      return next(error);
    }
  };

export const deleteTeamController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: teamId,
    } = req.params;

    const {
      organizationId,
    } = req.body;

    const result = await deleteTeam({
      organizationId,
      teamId,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Team deleted successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};