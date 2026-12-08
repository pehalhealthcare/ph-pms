import { Router } from 'express';
import { auth } from '../../../middleware/auth.middleware.js';
import * as controller from '../controllers/approval.controller.js';

const router = Router();

router.use(auth);

// Static routes MUST precede /:id
router.get('/summary', controller.summary);

router.get('/rules', controller.listRules);
router.post('/rules', controller.createRule);
router.patch('/rules/:ruleId', controller.updateRule);
router.delete('/rules/:ruleId', controller.deleteRule);

router.get('/delegations', controller.listDelegations);
router.post('/delegations', controller.createDelegation);
router.patch('/delegations/:delId', controller.updateDelegation);
router.delete('/delegations/:delId', controller.deleteDelegation);

// Approval Requests
router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', controller.create);
router.post('/:id/decide', controller.decide);
router.post('/:id/comments', controller.addComment);
router.post('/:id/approve', (req, res, next) => {
  req.body = { ...req.body, decision: 'APPROVE' };
  return controller.decide(req, res, next);
});
router.post('/:id/reject', (req, res, next) => {
  req.body = { ...req.body, decision: 'REJECT' };
  return controller.decide(req, res, next);
});

export default router;
