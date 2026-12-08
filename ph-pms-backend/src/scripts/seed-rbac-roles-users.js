import dotenv from "dotenv";
import mongoose from "mongoose";
import { hashPassword } from "../utils/password.js";
import { User } from "../modules/users/models/user.model.js";
import { Role } from "../modules/roles/models/role.model.js";

dotenv.config({ path: "./.env" });

const MONGO_URI =
  process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ph_pms";

const STANDARD_ROLES = [
  { code: "SUPER_ADMIN", name: "Super Administrator", scope: "ALL", description: "Full system administration and organization governance" },
  { code: "CXO", name: "CxO / Management", scope: "ORGANIZATION", description: "Executive portfolio oversight, financials and gate approvals" },
  { code: "PM", name: "Project Manager", scope: "PROJECT", description: "Manage assigned projects, sprints, milestones, resources and project costs" },
  { code: "TL", name: "Team Lead", scope: "TEAM", description: "Lead engineering squads, sprints, task assignments and L1 timesheet approvals" },
  { code: "DEV", name: "Developer / Employee", scope: "SELF", description: "Execute assigned tasks, sprints and submit own timesheets" },
  { code: "QA", name: "QA Engineer", scope: "PROJECT", description: "Manage test cases, test runs, bug lifecycle and release QA sign-off" },
  { code: "DEVOPS", name: "DevOps / Release Engineer", scope: "PROJECT", description: "Manage deployment pipelines, environments and CI/CD integrations" },
  { code: "FINANCE", name: "Finance Manager", scope: "ORGANIZATION", description: "Manage project budgets, client invoices, payments and expense ledger" },
  { code: "HR", name: "HR & Resource Manager", scope: "ORGANIZATION", description: "Manage organization structure, locations, holidays, employees and capacity" },
  { code: "SALES", name: "Sales / BDA", scope: "CLIENT", description: "Manage client accounts, contracts, commercial handovers and billing visibility" },
  { code: "CLIENT", name: "Client Viewer", scope: "CLIENT", description: "Client portal access to own projects, milestones, UAT and invoices" },
  { code: "AUDITOR", name: "Auditor (Read-Only)", scope: "ORGANIZATION", description: "Read-only compliance, audit log explorer and governance reporting" },
];

const DEMO_USERS = [
  { email: "cxo@pehalhealthcare.com", name: "Vikram Malhotra", firstName: "Vikram", lastName: "Malhotra", roleCode: "CXO", dataScope: "ORGANIZATION", allowFinancialData: true },
  { email: "pm@pehalhealthcare.com", name: "Rahul Verma", firstName: "Rahul", lastName: "Verma", roleCode: "PM", dataScope: "PROJECT", allowFinancialData: true },
  { email: "tl@pehalhealthcare.com", name: "Neha Patel", firstName: "Neha", lastName: "Patel", roleCode: "TL", dataScope: "TEAM", allowFinancialData: false },
  { email: "dev@pehalhealthcare.com", name: "Arjun Mehta", firstName: "Arjun", lastName: "Mehta", roleCode: "DEV", dataScope: "SELF", allowFinancialData: false },
  { email: "qa@pehalhealthcare.com", name: "Amit Kumar", firstName: "Amit", lastName: "Kumar", roleCode: "QA", dataScope: "PROJECT", allowFinancialData: false },
  { email: "devops@pehalhealthcare.com", name: "Rohan Joshi", firstName: "Rohan", lastName: "Joshi", roleCode: "DEVOPS", dataScope: "PROJECT", allowFinancialData: false },
  { email: "finance@pehalhealthcare.com", name: "Karan Gupta", firstName: "Karan", lastName: "Gupta", roleCode: "FINANCE", dataScope: "ORGANIZATION", allowFinancialData: true },
  { email: "hr@pehalhealthcare.com", name: "Sneha Iyer", firstName: "Sneha", lastName: "Iyer", roleCode: "HR", dataScope: "ORGANIZATION", allowFinancialData: false },
  { email: "sales@pehalhealthcare.com", name: "Priya Nair", firstName: "Priya", lastName: "Nair", roleCode: "SALES", dataScope: "CLIENT", allowFinancialData: true },
  { email: "client@pehalhealthcare.com", name: "Ananya Kapoor (Client)", firstName: "Ananya", lastName: "Kapoor", roleCode: "CLIENT", dataScope: "CLIENT", allowFinancialData: false, accountType: "CLIENT" },
  { email: "auditor@pehalhealthcare.com", name: "Suresh Menon (Auditor)", firstName: "Suresh", lastName: "Menon", roleCode: "AUDITOR", dataScope: "ORGANIZATION", allowFinancialData: true },
];

async function run() {
  await mongoose.connect(MONGO_URI);

  const adminUser = await User.findOne({ organizationId: { $exists: true, $ne: null } }).lean();
  if (!adminUser?.organizationId) {
    throw new Error("No active organization user found to anchor RBAC seed.");
  }
  const orgId = adminUser.organizationId;

  // 1. Upsert all 12 standard roles cleanly without touching existing SUPER_ADMIN _id
  const roleByCode = new Map();
  for (const r of STANDARD_ROLES) {
    let existing = await Role.findOne({
      code: r.code,
      $or: [{ organizationId: orgId }, { organizationId: null }, { organizationId: { $exists: false } }],
    });
    if (!existing) {
      existing = await Role.create({
        organizationId: orgId,
        code: r.code,
        name: r.name,
        description: r.description,
        scope: r.scope,
        isSystem: true,
        status: "ACTIVE",
        permissions: [],
      });
    } else if (r.code !== "SUPER_ADMIN") {
      // Harmonize display name & scope for standard IT/Healthcare PMS roles
      existing.name = r.name;
      existing.description = r.description;
      if (existing.scope !== undefined) existing.scope = r.scope;
      existing.status = "ACTIVE";
      await existing.save();
    }
    roleByCode.set(r.code, existing);
  }

  // 2. Seed ready-to-login role accounts (password: Pms@12345)
  const defaultPasswordHash = await hashPassword("Pms@12345");
  let createdCount = 0;
  let existingCount = 0;

  for (const u of DEMO_USERS) {
    const roleDoc = roleByCode.get(u.roleCode);
    const exists = await User.findOne({ email: u.email });
    if (exists) {
      // Ensure role & organizationId are linked cleanly
      exists.organizationId = orgId;
      exists.roles = [roleDoc._id];
      exists.status = "ACTIVE";
      await exists.save();
      existingCount += 1;
    } else {
      await User.create({
        name: u.name,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        username: u.email.split("@")[0],
        passwordHash: defaultPasswordHash,
        status: "ACTIVE",
        accountType: u.accountType || "REGULAR",
        organizationId: orgId,
        roles: [roleDoc._id],
        accessPolicy: {
          projectAccess: { mode: u.dataScope === "ALL" || u.dataScope === "ORGANIZATION" ? "ALL" : "SELECTED", projectIds: [] },
          dataScope: u.dataScope,
          conditions: {
            allowOwnData: true,
            allowTeamData: ["TEAM", "PROJECT", "ORGANIZATION", "ALL"].includes(u.dataScope),
            allowDepartmentData: ["ORGANIZATION", "ALL"].includes(u.dataScope),
            allowClientData: ["CLIENT", "ORGANIZATION", "ALL"].includes(u.dataScope),
            allowFinancialData: Boolean(u.allowFinancialData),
          },
          additionalAccess: {
            timesheetSubmission: !["CLIENT", "AUDITOR"].includes(u.roleCode),
            expenseSubmission: ["CXO", "PM", "FINANCE"].includes(u.roleCode),
            resourceAllocation: ["CXO", "PM", "HR"].includes(u.roleCode),
            budgetView: Boolean(u.allowFinancialData),
            financialApprovals: ["CXO", "FINANCE"].includes(u.roleCode),
          },
        },
      });
      createdCount += 1;
    }
  }

  console.log(
    `RBAC Seed Complete -> Roles verified: ${roleByCode.size}, Demo users created: ${createdCount}, updated: ${existingCount}`
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
