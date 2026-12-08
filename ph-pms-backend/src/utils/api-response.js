export const ok = (res, data = null, message = 'Success', status = 200, meta) =>
  res.status(status).json({ success: true, message, data, ...(meta ? { meta } : {}) });

export const created = (res, data, message = 'Created') => ok(res, data, message, 201);

export const apiResponse = {
  success: (res, data = null, message = 'Success', status = 200, meta) =>
    ok(res, data, message, status, meta),
  created: (res, data, message = 'Created') =>
    created(res, data, message),
  error: (res, message = 'Error', status = 400, errors = null) =>
    res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) }),
};

export default apiResponse;
