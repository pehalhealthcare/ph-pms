import { Router } from 'express';

import {
  getClients,
  getClient,
  create,
  update,
  updateStatus,
  remove,
  getContacts,
  getContact,
  createContact,
  updateContact,
  removeContact,
  setPrimaryContact,
  getActivities,
  createActivity,
  removeActivity,
} from '../controllers/client.controller.js';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  clientIdSchema,
  clientListSchema,
  createClientSchema,
  updateClientSchema,
  clientStatusUpdateSchema,
} from '../validators/client.validator.js';

const router = Router();

/**
 * All client routes require authentication.
 */
router.use(auth);

/* =========================================================
   CONTACTS ROUTES (Must be before /:id)
========================================================= */
router.get('/contacts', getContacts);
router.post('/contacts', createContact);
router.get('/contacts/:contactId', getContact);
router.patch('/contacts/:contactId', updateContact);
router.delete('/contacts/:contactId', removeContact);
router.patch('/contacts/:contactId/primary', setPrimaryContact);

/* =========================================================
   ACTIVITIES ROUTES (Must be before /:id)
========================================================= */
router.get('/activities', getActivities);
router.post('/activities', createActivity);
router.delete('/activities/:activityId', removeActivity);

/* =========================================================
   CLIENTS COLLECTION ROUTES
========================================================= */
router.get(
  '/',
  validate(clientListSchema, 'query'),
  getClients
);

router.post(
  '/',
  validate(createClientSchema, 'body'),
  create
);

/* =========================================================
   NESTED CLIENT SUB-ROUTES
========================================================= */
router.get('/:id/contacts', getContacts);
router.post('/:id/contacts', createContact);
router.get('/:id/activities', getActivities);
router.post('/:id/activities', createActivity);

/* =========================================================
   CLIENT SINGLE ENTITY ROUTES
========================================================= */
router.get(
  '/:id',
  validate(clientIdSchema, 'params'),
  getClient
);

router.patch(
  '/:id',
  validate(clientIdSchema, 'params'),
  validate(updateClientSchema, 'body'),
  update
);

router.patch(
  '/:id/status',
  validate(clientIdSchema, 'params'),
  validate(clientStatusUpdateSchema, 'body'),
  updateStatus
);

router.delete(
  '/:id',
  validate(clientIdSchema, 'params'),
  remove
);

export default router;
