import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { requireModuleAccess } from "../../../config/rbac-policy.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as c from "../controllers/finance.controller.js";

const router = Router();

router.use(auth);
router.use(requireOrganization);
router.use(requireModuleAccess("finance", { writeRoles: ["SUPER_ADMIN", "CXO", "FINANCE"] }));

router.get("/overview", asyncHandler(c.overview));

/* Budgets */
router.get("/budgets", asyncHandler(c.listBudgets));
router.post("/budgets", asyncHandler(c.upsertBudget));
router.delete("/budgets/:id", asyncHandler(c.deleteBudget));

/* Invoices */
router.get("/invoices", asyncHandler(c.listInvoices));
router.post("/invoices", asyncHandler(c.createInvoice));
router.patch("/invoices/:id", asyncHandler(c.updateInvoice));
router.post("/invoices/:id/payments", asyncHandler(c.recordPayment));
router.delete("/invoices/:id", asyncHandler(c.deleteInvoice));

/* Expenses */
router.get("/expenses", asyncHandler(c.listExpenses));
router.post("/expenses", asyncHandler(c.createExpense));
router.post("/expenses/:id/decision", asyncHandler(c.decideExpense));
router.delete("/expenses/:id", asyncHandler(c.deleteExpense));

export default router;
