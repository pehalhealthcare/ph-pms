import mongoose from "mongoose";

const { Schema } = mongoose;

const auditEntrySchema = new Schema(
  {
    action: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: "System" },
    details: { type: String, trim: true, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

/* ============================================================
   FIN-001 / FIN-002: PROJECT BUDGET & COSTING CONFIGURATION
============================================================ */
const projectBudgetSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    costingMode: {
      type: String,
      enum: ["MODE_A_FULL", "MODE_B_DIRECT", "MODE_C_INTERNAL"],
      default: "MODE_A_FULL",
    },
    billingModel: {
      type: String,
      enum: ["FIXED_PRICE", "T_AND_M", "RETAINER", "MILESTONE", "INTERNAL"],
      default: "FIXED_PRICE",
    },
    currency: { type: String, trim: true, default: "INR" },
    contractValue: { type: Number, default: 0, min: 0 },
    approvedCrValue: { type: Number, default: 0, min: 0 },
    discounts: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 18, min: 0, max: 100 },
    allocatedBudget: { type: Number, default: 0, min: 0 },
    laborBudget: { type: Number, default: 0, min: 0 },
    cloudInfraBudget: { type: Number, default: 0, min: 0 },
    thirdPartyApiBudget: { type: Number, default: 0, min: 0 },
    otherDirectBudget: { type: Number, default: 0, min: 0 },
    sharedOverheadAllocation: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["DRAFT", "ACTIVE", "LOCKED", "CLOSED"],
      default: "ACTIVE",
    },
    notes: { type: String, trim: true, default: "", maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

projectBudgetSchema.index({ organizationId: 1, projectId: 1 }, { unique: true });

/* ============================================================
   FIN-003: CLIENT INVOICES & PAYMENT RECEIPTS
============================================================ */
const invoiceLineItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 300 },
    quantity: { type: Number, default: 1, min: 0 },
    rate: { type: Number, default: 0, min: 0 },
    amount: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const invoicePaymentSchema = new Schema(
  {
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    amount: { type: Number, required: true, min: 0.01 },
    mode: {
      type: String,
      enum: ["NEFT", "RTGS", "UPI", "WIRE", "CHEQUE", "CARD", "OTHER"],
      default: "NEFT",
    },
    referenceNo: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    recordedBy: { type: String, trim: true, default: "Finance" },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const financeInvoiceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true, uppercase: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", default: null, index: true },
    clientName: { type: String, trim: true, default: "" },
    milestoneId: { type: Schema.Types.ObjectId, ref: "Milestone", default: null },
    billingType: {
      type: String,
      enum: ["MILESTONE", "TIME_AND_MATERIAL", "RETAINER", "CHANGE_REQUEST", "ADVANCE"],
      default: "MILESTONE",
    },
    issueDate: { type: String, required: true, trim: true },
    dueDate: { type: String, required: true, trim: true },
    currency: { type: String, trim: true, default: "INR" },
    lineItems: { type: [invoiceLineItemSchema], default: [] },
    subtotal: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 18, min: 0, max: 100 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["DRAFT", "SENT", "PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED"],
      default: "DRAFT",
      index: true,
    },
    payments: { type: [invoicePaymentSchema], default: [] },
    notes: { type: String, trim: true, default: "", maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

financeInvoiceSchema.index({ organizationId: 1, invoiceNumber: 1 }, { unique: true });

/* ============================================================
   FIN-004: DIRECT DELIVERY COSTS & EXPENSES LEDGER
============================================================ */
const projectExpenseSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    expenseCode: { type: String, required: true, trim: true, uppercase: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    category: {
      type: String,
      enum: [
        "EMPLOYEE_LABOR",
        "FREELANCER",
        "CLOUD_INFRA",
        "THIRD_PARTY_API",
        "SOFTWARE_LICENSE",
        "TRAVEL",
        "SHARED_OVERHEAD",
        "OTHER",
      ],
      default: "CLOUD_INFRA",
      index: true,
    },
    vendorName: { type: String, trim: true, default: "" },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    expenseDate: { type: String, required: true, trim: true }, // YYYY-MM-DD
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, trim: true, default: "INR" },
    billableToClient: { type: Boolean, default: false },
    invoiceRef: { type: String, trim: true, default: "" },
    approvalStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "REIMBURSED"],
      default: "PENDING",
      index: true,
    },
    submittedByName: { type: String, trim: true, default: "Finance" },
    approvedByName: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "", maxlength: 600 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

projectExpenseSchema.index({ organizationId: 1, expenseCode: 1 }, { unique: true });

export const ProjectBudget =
  mongoose.models.ProjectBudget || mongoose.model("ProjectBudget", projectBudgetSchema);

export const FinanceInvoice =
  mongoose.models.FinanceInvoice || mongoose.model("FinanceInvoice", financeInvoiceSchema);

export const ProjectExpense =
  mongoose.models.ProjectExpense || mongoose.model("ProjectExpense", projectExpenseSchema);
