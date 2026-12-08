import { Router } from 'express';
import * as c from '../controllers/testCase.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { asyncHandler } from '../../../utils/async-handler.js';

const r = Router();
r.use(auth);
r.get('/', asyncHandler(c.list));
r.get('/:id', asyncHandler(c.get));
r.post('/', asyncHandler(c.create));
r.post('/:id/clone', asyncHandler(c.clone));
r.patch('/:id', asyncHandler(c.update));
r.delete('/:id', asyncHandler(c.remove));

export default r;
