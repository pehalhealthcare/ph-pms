/* ==========================================================================
   PH-PMS Centralized Role-Based Access & Data-Scope Policy
   Aligned with BRD Section 4 (4.1 & 4.2), RBAC-001..006 & DASH-001..005
========================================================================== */

export const ROLE_ALIASES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  SUPERADMIN: "SUPER_ADMIN",
  ADMIN: "SUPER_ADMIN",
  MD: "SUPER_ADMIN",
  MANAGING_DIRECTOR: "SUPER_ADMIN",

  CXO: "CXO",
  COO: "CXO",
  CTO: "CXO",
  CFO: "CXO",
  DIRECTOR: "CXO",
  VP: "CXO",
  PRESIDENT: "CXO",
  GENERAL_MANAGER: "CXO",

  PM: "PM",
  PROJECT_MANAGER: "PM",

  TL: "TL",
  TEAM_LEAD: "TL",
  TECH_LEAD: "TL",
  TECHNICAL_LEAD: "TL",
  SITE_ENGINEER: "TL",
  ARCHITECT: "TL",

  DEV: "DEV",
  DEVELOPER: "DEV",
  ENGINEER: "DEV",
  DESIGNER: "DEV",
  UI_UX_DESIGNER: "DEV",
  EMPLOYEE: "DEV",
  RESOURCE: "DEV",
  CONTRACTOR: "DEV",
  FREELANCER: "DEV",
  BUSINESS_ANALYST: "DEV",
  BA: "DEV",

  QA: "QA",
  QA_ENGINEER: "QA",
  QA_LEAD: "QA",
  TESTER: "QA",

  DEVOPS: "DEVOPS",
  DEVOPS_ENGINEER: "DEVOPS",
  RELEASE_MANAGER: "DEVOPS",

  FINANCE: "FINANCE",
  FINANCE_MANAGER: "FINANCE",
  FINANCE_VIEWER: "FINANCE",
  ACCOUNTS: "FINANCE",
  QUANTITY_SURVEYOR: "FINANCE",

  HR: "HR",
  HR_MANAGER: "HR",
  RESOURCE_MANAGER: "HR",

  SALES: "SALES",
  BDA: "SALES",

  CLIENT: "CLIENT",
  CLIENT_VIEWER: "CLIENT",

  AUDITOR: "AUDITOR",
  READ_ONLY: "AUDITOR",
  READONLY: "AUDITOR",
};

export const ROLE_PROFILES = {
  SUPER_ADMIN: {
    code: "SUPER_ADMIN",
    label: "Super Admin",
    defaultRoute: "/dashboard",
    dataScope: "ALL",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: true,
    canViewBaseSalary: true,
    canViewProjectCost: true,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "milestones",
      "sprints",
      "tasks",
      "qa",
      "resources",
      "capacity",
      "timesheets",
      "finance",
      "risks",
      "deployments",
      "clients",
      "documents",
      "reports",
      "approvals",
      "notifications",
      "organization",
      "teams",
      "users",
      "rbac",
      "integrations",
      "audit",
      "settings",
    ],
  },
  CXO: {
    code: "CXO",
    label: "CxO / Management",
    defaultRoute: "/dashboard/portfolio",
    dataScope: "ORGANIZATION",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: true,
    canViewBaseSalary: true,
    canViewProjectCost: true,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "milestones",
      "resources",
      "capacity",
      "finance",
      "risks",
      "deployments",
      "clients",
      "documents",
      "reports",
      "approvals",
      "notifications",
      "audit",
    ],
  },
  PM: {
    code: "PM",
    label: "Project Manager",
    defaultRoute: "/dashboard/pm",
    dataScope: "PROJECT",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: false, // View project budgets/costs only (salary masked)
    canViewBaseSalary: false,
    canViewProjectCost: true,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "milestones",
      "sprints",
      "tasks",
      "qa",
      "resources",
      "capacity",
      "timesheets",
      "finance",
      "risks",
      "deployments",
      "clients",
      "documents",
      "reports",
      "approvals",
      "notifications",
      "teams",
    ],
  },
  TL: {
    code: "TL",
    label: "Team Lead",
    defaultRoute: "/dashboard/tl",
    dataScope: "TEAM",
    readOnly: false,
    canViewFinance: false,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "milestones",
      "sprints",
      "tasks",
      "qa",
      "capacity",
      "timesheets",
      "risks",
      "deployments",
      "documents",
      "reports",
      "approvals",
      "notifications",
      "teams",
    ],
  },
  DEV: {
    code: "DEV",
    label: "Developer / Employee",
    defaultRoute: "/dashboard/my-work",
    dataScope: "SELF",
    readOnly: false,
    canViewFinance: false,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "projects",
      "sprints",
      "tasks",
      "qa",
      "timesheets",
      "documents",
      "notifications",
    ],
  },
  QA: {
    code: "QA",
    label: "QA Engineer",
    defaultRoute: "/qa",
    dataScope: "PROJECT",
    readOnly: false,
    canViewFinance: false,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "sprints",
      "tasks",
      "qa",
      "timesheets",
      "deployments",
      "documents",
      "reports",
      "notifications",
    ],
  },
  DEVOPS: {
    code: "DEVOPS",
    label: "DevOps Engineer",
    defaultRoute: "/deployments",
    dataScope: "PROJECT",
    readOnly: false,
    canViewFinance: false,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "projects",
      "tasks",
      "qa",
      "deployments",
      "risks",
      "timesheets",
      "documents",
      "integrations",
      "notifications",
    ],
  },
  FINANCE: {
    code: "FINANCE",
    label: "Finance Manager",
    defaultRoute: "/finance",
    dataScope: "ORGANIZATION",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: true,
    canViewBaseSalary: true,
    canViewProjectCost: true,
    allowedModules: [
      "dashboard",
      "finance",
      "clients",
      "projects",
      "timesheets",
      "documents",
      "reports",
      "approvals",
      "notifications",
    ],
  },
  HR: {
    code: "HR",
    label: "HR & Resource Manager",
    defaultRoute: "/resources",
    dataScope: "ORGANIZATION",
    readOnly: false,
    canViewFinance: false,
    canEditFinance: false,
    canViewBaseSalary: true,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "resources",
      "capacity",
      "timesheets",
      "organization",
      "teams",
      "users",
      "documents",
      "reports",
      "approvals",
      "notifications",
    ],
  },
  SALES: {
    code: "SALES",
    label: "Sales / BDA",
    defaultRoute: "/clients",
    dataScope: "CLIENT",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "clients",
      "projects",
      "brd",
      "milestones",
      "finance",
      "documents",
      "notifications",
    ],
  },
  CLIENT: {
    code: "CLIENT",
    label: "Client Viewer",
    defaultRoute: "/projects",
    dataScope: "CLIENT",
    readOnly: false,
    canViewFinance: true,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: false,
    allowedModules: [
      "dashboard",
      "projects",
      "brd",
      "milestones",
      "qa",
      "finance",
      "documents",
      "notifications",
    ],
  },
  AUDITOR: {
    code: "AUDITOR",
    label: "Auditor (Read-Only)",
    defaultRoute: "/audit",
    dataScope: "ORGANIZATION",
    readOnly: true,
    canViewFinance: true,
    canEditFinance: false,
    canViewBaseSalary: false,
    canViewProjectCost: true,
    allowedModules: [
      "dashboard",
      "audit",
      "reports",
      "projects",
      "finance",
      "approvals",
      "documents",
      "notifications",
    ],
  },
};

function normalizeKey(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function resolveRoleCode(user) {
  if (!user) return "DEV";
  if (user.isSuperAdmin === true) return "SUPER_ADMIN";

  const candidates = [];
  if (Array.isArray(user.roleCodes)) candidates.push(...user.roleCodes);
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (typeof r === "string") candidates.push(r);
      else if (r && typeof r === "object") {
        if (r.code) candidates.push(r.code);
        if (r.name) candidates.push(r.name);
      }
    }
  }
  if (user.primaryRoleCode) candidates.push(user.primaryRoleCode);
  if (user.primaryRole) candidates.push(user.primaryRole);
  if (user.role) candidates.push(user.role);

  // Priority order if user has multiple roles (highest privilege wins)
  const priority = [
    "SUPER_ADMIN",
    "CXO",
    "FINANCE",
    "HR",
    "PM",
    "DEVOPS",
    "TL",
    "QA",
    "SALES",
    "AUDITOR",
    "DEV",
    "CLIENT",
  ];

  const matched = new Set();
  for (const c of candidates) {
    const key = normalizeKey(c);
    if (ROLE_ALIASES[key]) {
      matched.add(ROLE_ALIASES[key]);
    } else if (key.includes("SUPER") || key.includes("MANAGING_DIRECTOR")) {
      matched.add("SUPER_ADMIN");
    } else if (key.includes("PROJECT_MANAGER")) {
      matched.add("PM");
    } else if (key.includes("TEAM_LEAD") || key.includes("TECH_LEAD")) {
      matched.add("TL");
    } else if (key.includes("FINANCE") || key.includes("ACCOUNT")) {
      matched.add("FINANCE");
    } else if (key.includes("HR")) {
      matched.add("HR");
    } else if (key.includes("QA")) {
      matched.add("QA");
    } else if (key.includes("DEVOPS") || key.includes("RELEASE")) {
      matched.add("DEVOPS");
    } else if (key.includes("CLIENT")) {
      matched.add("CLIENT");
    } else if (key.includes("AUDIT") || key.includes("READ_ONLY")) {
      matched.add("AUDITOR");
    } else if (key.includes("SALES") || key.includes("BDA")) {
      matched.add("SALES");
    }
  }

  for (const p of priority) {
    if (matched.has(p)) return p;
  }

  return "DEV";
}

export function getRoleProfile(roleCode) {
  return ROLE_PROFILES[roleCode] || ROLE_PROFILES.DEV;
}

/**
 * Express middleware enforcing module-level RBAC + Read-Only write protection.
 */
export function requireModuleAccess(moduleKey, options = {}) {
  const { writeRoles = null } = options;

  return (req, res, next) => {
    const roleCode = resolveRoleCode(req.user);
    const profile = getRoleProfile(roleCode);
    req.roleCode = roleCode;
    req.roleProfile = profile;

    if (roleCode === "SUPER_ADMIN") return next();

    if (!profile.allowedModules.includes(moduleKey)) {
      return res.status(403).json({
        success: false,
        code: "ACCESS_DENIED",
        message: `Role "${profile.label}" does not have access to the ${moduleKey} module.`,
      });
    }

    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
    if (isWrite) {
      if (profile.readOnly) {
        return res.status(403).json({
          success: false,
          code: "READ_ONLY_ROLE",
          message: `Role "${profile.label}" has read-only access.`,
        });
      }
      if (Array.isArray(writeRoles) && !writeRoles.includes(roleCode)) {
        return res.status(403).json({
          success: false,
          code: "INSUFFICIENT_ROLE_PRIVILEGE",
          message: `Role "${profile.label}" can only view ${moduleKey} data.`,
        });
      }
    }

    return next();
  };
}

/**
 * BRD Section 4.2: Strip internal costs/margins for Client & Sales roles.
 */
export function sanitizeFinanceOverviewForRole(overview, roleCode) {
  if (!overview) return overview;
  const profile = getRoleProfile(roleCode);
  if (profile.canViewProjectCost) return overview;

  return {
    ...overview,
    summary: {
      ...overview.summary,
      totalDirectCost: 0,
      totalSharedOverheads: 0,
      totalContributionMargin: 0,
      overallMarginPercent: 0,
      totalFullyLoadedProfit: 0,
    },
    costByCategory: [],
    projectRegister: (overview.projectRegister || []).map((row) => ({
      ...row,
      directCost: 0,
      sharedOverheads: 0,
      contributionMargin: 0,
      marginPercent: 0,
      fullyLoadedProfit: 0,
    })),
  };
}
