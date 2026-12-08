import { Router } from 'express';
import * as c from '../controllers/capacity.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { asyncHandler } from '../../../utils/async-handler.js';

const r = Router();

r.use(auth);

// Specific capacity operations
r.get('/team', asyncHandler(c.teamCapacity));
r.get('/individual', asyncHandler(c.individualCapacity));
r.get('/forecast', asyncHandler(c.capacityForecast));
r.get('/heatmap', asyncHandler(c.utilizationHeatmap));

// General CRUD
r.get('/', asyncHandler(c.list));
r.get('/:id', asyncHandler(c.get));
r.post('/', asyncHandler(c.create));
r.patch('/:id', asyncHandler(c.update));
r.delete('/:id', asyncHandler(c.remove));

export default r;
