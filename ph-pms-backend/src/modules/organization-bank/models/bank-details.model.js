import mongoose from "mongoose";

const { Schema } = mongoose;

const bankDetailsSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },
    accountHolderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    bankName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    accountNumber: {
      type: String,
      required: true,
      select: false,
      trim: true,
      maxlength: 34,
    },
    accountType: {
      type: String,
      enum: ["CURRENT", "SAVINGS", "OTHER"],
      default: "CURRENT",
    },
    ifscCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{4}0[A-Z0-9]{6}$/,
    },
    branchName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
    },
    swiftCode: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 11,
      default: null,
    },
    upiId: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 100,
      default: null,
    },
    accountNumberLast4: {
      type: String,
      required: true,
      select: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
  }
);

bankDetailsSchema.index({ organizationId: 1 }, { unique: true });

export const BankDetails =
  mongoose.models.BankDetails ||
  mongoose.model("BankDetails", bankDetailsSchema);