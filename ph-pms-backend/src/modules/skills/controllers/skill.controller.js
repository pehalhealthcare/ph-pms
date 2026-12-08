import {
  getSkills,
  getSkillById,
  createSkill,
  updateSkill,
  updateSkillStatus,
  deleteSkill,
} from '../services/skill.service.js';

export const getSkillsController = async (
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
      type,
      category,
      status,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getSkills({
      organizationId,
      page,
      limit,
      search,
      type,
      category,
      status,
      sortBy,
      sortOrder,
    });

    return res.status(200).json({
      success: true,
      message:
        'Skills fetched successfully.',
      data: result.skills,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const getSkillController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: skillId,
    } = req.params;

    const {
      organizationId,
    } = req.query;

    const skill =
      await getSkillById({
        organizationId,
        skillId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Skill fetched successfully.',
      data: skill,
    });
  } catch (error) {
    return next(error);
  }
};

export const createSkillController =
  async (req, res, next) => {
    try {
      const {
        organizationId,
        ...payload
      } = req.body;

      const skill =
        await createSkill({
          organizationId,
          payload,
          userId: req.user.id,
        });

      return res.status(201).json({
        success: true,
        message:
          'Skill created successfully.',
        data: skill,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateSkillController =
  async (req, res, next) => {
    try {
      const {
        id: skillId,
      } = req.params;

      const {
        organizationId,
        ...payload
      } = req.body;

      const skill =
        await updateSkill({
          organizationId,
          skillId,
          payload,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Skill updated successfully.',
        data: skill,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateSkillStatusController =
  async (req, res, next) => {
    try {
      const {
        id: skillId,
      } = req.params;

      const {
        organizationId,
        status,
      } = req.body;

      const skill =
        await updateSkillStatus({
          organizationId,
          skillId,
          status,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Skill status updated successfully.',
        data: skill,
      });
    } catch (error) {
      return next(error);
    }
  };

export const deleteSkillController =
  async (req, res, next) => {
    try {
      const {
        id: skillId,
      } = req.params;

      const {
        organizationId,
      } = req.body;

      const result =
        await deleteSkill({
          organizationId,
          skillId,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Skill deleted successfully.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  };