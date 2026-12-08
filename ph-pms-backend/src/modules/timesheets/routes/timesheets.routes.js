import { Router } from 'express';
import * as c from '../controllers/timesheet.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { asyncHandler } from '../../../utils/async-handler.js';

const r = Router();
r.use(auth);

// Specific workflow routes MUST come before /:id
r.get('/my', asyncHandler(c.getMy));
r.get('/team', asyncHandler(c.getTeam));
r.get('/analytics', asyncHandler(c.getAnalytics));
r.post('/entries', asyncHandler(c.addEntry));
r.post('/weekly-grid', asyncHandler(c.saveWeeklyGrid));
r.post('/copy-previous-day', asyncHandler(c.copyPreviousDay));

// Item-level workflow actions
r.post('/:id/submit', asyncHandler(c.submit));
r.patch('/:id/decision', asyncHandler(c.decide));
r.patch('/:id/entries/:entryId', asyncHandler(c.updateEntry));
r.delete('/:id/entries/:entryId', asyncHandler(c.deleteEntry));

// Standard CRUD
r.get('/', asyncHandler(c.list));
r.get('/:id', asyncHandler(c.get));
r.post('/', asyncHandler(c.create));
r.patch('/:id', asyncHandler(c.update));
r.delete('/:id', asyncHandler(c.remove));

export default r;
