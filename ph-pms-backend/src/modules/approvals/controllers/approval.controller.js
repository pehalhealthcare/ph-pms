import * as service from '../services/approval.service.js';
import { apiResponse } from '../../../utils/api-response.js';
import { asyncHandler } from '../../../utils/async-handler.js';

export const summary = asyncHandler(async (req, res) => {
  const result = await service.getSummary(req.user);
  return apiResponse.success(res, result, 'Approval summary retrieved');
});

export const list = asyncHandler(async (req, res) => {
  const filters = { organizationId: req.user?.organizationId };
  if (req.query.status && req.query.status !== 'ALL') filters.status = req.query.status;
  if (req.query.entityType && req.query.entityType !== 'ALL') filters.entityType = req.query.entityType;
  if (req.query.projectId && req.query.projectId !== 'ALL') filters.projectId = req.query.projectId;

  const result = await service.list(filters, req.query);
  return apiResponse.success(res, result.data, 'Approvals retrieved successfully', 200, result.meta);
});

export const get = asyncHandler(async (req, res) => {
  const result = await service.get(req.params.id);
  return apiResponse.success(res, result, 'Approval retrieved successfully');
});

export const create = asyncHandler(async (req, res) => {
  const result = await service.create(req.body, req.user);
  return apiResponse.success(res, result, 'Approval request submitted successfully', 201);
});

export const decide = asyncHandler(async (req, res) => {
  const result = await service.decide(req.params.id, req.body, req.user);
  return apiResponse.success(res, result, `Approval request ${req.body.decision || 'updated'} successfully`);
});

export const addComment = asyncHandler(async (req, res) => {
  const result = await service.addComment(req.params.id, req.body?.text, req.user);
  return apiResponse.success(res, result, 'Comment posted', 201);
});

// Rules
export const listRules = asyncHandler(async (req, res) => {
  const result = await service.listRules(req.user);
  return apiResponse.success(res, result, 'Approval rules retrieved');
});

export const createRule = asyncHandler(async (req, res) => {
  const result = await service.createRule(req.body, req.user);
  return apiResponse.success(res, result, 'Approval rule created', 201);
});

export const updateRule = asyncHandler(async (req, res) => {
  const result = await service.updateRule(req.params.ruleId, req.body, req.user);
  return apiResponse.success(res, result, 'Approval rule updated');
});

export const deleteRule = asyncHandler(async (req, res) => {
  const result = await service.deleteRule(req.params.ruleId, req.user);
  return apiResponse.success(res, result, 'Approval rule deleted');
});

// Delegations
export const listDelegations = asyncHandler(async (req, res) => {
  const result = await service.listDelegations(req.user, req.query);
  return apiResponse.success(res, result, 'Delegations retrieved');
});

export const createDelegation = asyncHandler(async (req, res) => {
  const result = await service.createDelegation(req.body, req.user);
  return apiResponse.success(res, result, 'Delegation saved', 201);
});

export const updateDelegation = asyncHandler(async (req, res) => {
  const result = await service.updateDelegation(req.params.delId, req.body, req.user);
  return apiResponse.success(res, result, 'Delegation updated');
});

export const deleteDelegation = asyncHandler(async (req, res) => {
  const result = await service.deleteDelegation(req.params.delId, req.user);
  return apiResponse.success(res, result, 'Delegation deleted');
});
