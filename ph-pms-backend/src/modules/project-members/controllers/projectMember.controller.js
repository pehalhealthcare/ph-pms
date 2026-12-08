
import * as service from '../services/projectMember.service.js';

import {
  ok,
  created,
} from '../../../utils/api-response.js';

export const list = async (req, res) => {
  const result = await service.list(
    req.user.organizationId,
    req.query,
    req.query
  );

  return ok(
    res,
    result.data,
    'Success',
    200,
    result.meta
  );
};

export const get = async (req, res) => {
  const item = await service.get(
    req.params.id,
    req.user.organizationId
  );

  return ok(res, item);
};

export const create = async (req, res) => {
  const item = await service.create(
    req.body,
    req.user
  );

  return created(res, item);
};

export const update = async (req, res) => {
  const item = await service.update(
    req.params.id,
    req.body,
    req.user
  );

  return ok(res, item);
};

export const remove = async (req, res) => {
  const item = await service.remove(
    req.params.id,
    req.user.organizationId
  );

  return ok(res, item, 'Deleted');
};
