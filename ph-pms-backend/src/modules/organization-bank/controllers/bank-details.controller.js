import * as service from "../services/bank-details.service.js";
import { ok } from "../../../utils/api-response.js";

const bodyOf = (req) => req.validated?.body ?? req.body;

export async function get(req, res) {
  const result = await service.getBankDetails(req.user);
  return ok(res, result, "Bank details retrieved successfully.");
}

export async function save(req, res) {
  const result = await service.saveBankDetails(bodyOf(req), req.user);
  return ok(res, result, "Bank details saved successfully.");
}