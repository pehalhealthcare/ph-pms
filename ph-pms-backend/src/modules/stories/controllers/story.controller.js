import {
  listStories,
  getStoryById,
  createStory,
  updateStory,
  updateStoryStatus,
  deleteStory,
} from '../services/story.service.js';

export const getStories = async (
  req,
  res,
  next
) => {
  try {
    const result = await listStories(
      req.query
    );

    return res.status(200).json({
      success: true,
      message:
        'Stories fetched successfully.',
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getStory = async (
  req,
  res,
  next
) => {
  try {
    const story = await getStoryById(
      req.query.organizationId,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Story fetched successfully.',
      data: story,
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
    const story = await createStory(
      req.body,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message:
        'Story created successfully.',
      data: story,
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
    const story = await updateStory(
      req.body.organizationId,
      req.params.id,
      req.body,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Story updated successfully.',
      data: story,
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
    const story =
      await updateStoryStatus(
        req.body.organizationId,
        req.params.id,
        req.body.status,
        req.user.id
      );

    return res.status(200).json({
      success: true,
      message:
        'Story status updated successfully.',
      data: story,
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
    const result = await deleteStory(
      req.body.organizationId,
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message:
        'Story deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};