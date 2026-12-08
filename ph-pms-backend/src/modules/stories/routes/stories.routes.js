import express from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getStories,
  getStory,
  create,
  update,
  updateStatus,
  remove,
} from '../controllers/story.controller.js';

import {
  storyIdSchema,
  storyListSchema,
  createStorySchema,
  updateStorySchema,
  updateStoryStatusSchema,
} from '../validators/story.validator.js';

const router = express.Router();

router.use(auth);

/**
 * Story Registry
 */
router.get(
  '/',
  validate(storyListSchema, 'query'),
  getStories
);

/**
 * Create Story
 */
router.post(
  '/',
  validate(createStorySchema, 'body'),
  create
);

/**
 * Story Detail
 */
router.get(
  '/:id',
  validate(storyIdSchema, 'params'),
  getStory
);

/**
 * Update Story
 */
router.patch(
  '/:id',
  validate(storyIdSchema, 'params'),
  validate(updateStorySchema, 'body'),
  update
);

/**
 * Story Status
 */
router.patch(
  '/:id/status',
  validate(storyIdSchema, 'params'),
  validate(
    updateStoryStatusSchema,
    'body'
  ),
  updateStatus
);

/**
 * Soft Delete
 */
router.delete(
  '/:id',
  validate(storyIdSchema, 'params'),
  remove
);

export default router;