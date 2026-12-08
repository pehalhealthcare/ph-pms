import mongoose from "mongoose";
import { BankDetails } from "../models/bank-details.model.js";

function fail(message, statusCode = 400, code = "BANK_DETAILS_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function getUserId(user) {
  const id = user?._id ?? user?.id;
  if (!id || !mongoose.isValidObjectId(id)) {
    throw fail("Authentication required.", 401, "AUTH_REQUIRED");
  }
  return id;
}

function getOrganizationId(user) {
  const id = user?.organizationId;
  if (!id || !mongoose.isValidObjectId(id)) {
    throw fail("Organization setup is required.", 403, "ORG_REQUIRED");
  }
  return id;
}

function publicBankDetails(record) {
  if (!record) return null;

  const value = record.toObject ? record.toObject() : record;
  delete value.accountNumber;

  return {
    ...value,
    accountNumberMasked: value.accountNumberLast4
      ? `••••••${value.accountNumberLast4}`
      : null,
  };
}

export async function getBankDetails(user) {
  const organizationId = getOrganizationId(user);

  const record = await BankDetails.findOne({ organizationId }).lean();
  return publicBankDetails(record);
}

export async function saveBankDetails(body, user) {
  const userId = getUserId(user);
  const organizationId = getOrganizationId(user);

  const accountNumber = String(body.accountNumber).trim();
  const payload = {
    accountHolderName: body.accountHolderName.trim(),
    bankName: body.bankName.trim(),
    accountNumber,
    accountNumberLast4: accountNumber.slice(-4),
    accountType: body.accountType ?? "CURRENT",
    ifscCode: body.ifscCode.toUpperCase(),
    branchName: body.branchName?.trim() || null,
    swiftCode: body.swiftCode?.trim().toUpperCase() || null,
    upiId: body.upiId?.trim().toLowerCase() || null,
    updatedBy: userId,
  };

  const record = await BankDetails.findOneAndUpdate(
    { organizationId },
    {
      $set: payload,
      $setOnInsert: { organizationId },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return publicBankDetails(record);
}