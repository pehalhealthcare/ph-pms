import mongoose from "mongoose";

import { Permission } from "../src/modules/permissions/models/permission.model.js";

import {
  connectDatabase,
} from "../src/config/database.js";

const ACTIONS = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "APPROVE",
  "ASSIGN",
  "EXPORT",
  "ADMINISTER",
];

/*
 * ============================================================
 * PH-PMS PERMISSION CATALOG
 * ============================================================
 *
 * Module -> Resources -> Allowed actions
 *
 * This is the system permission catalog.
 *
 * Roles later select permissions from this catalog.
 * ============================================================
 */

const RESOURCE_DEFINITIONS = [
  /*
   * AUTH / SECURITY
   */
  {
    module: "AUTH",
    resource: "AUTHENTICATION",
    actions: [
      "VIEW",
      "UPDATE",
      "ADMINISTER",
    ],
  },

  /*
   * ORGANIZATION
   */
  {
    module: "ORG",
    resource: "ORGANIZATIONS",
    actions: ACTIONS,
  },
  {
    module: "ORG",
    resource: "DEPARTMENTS",
    actions: ACTIONS,
  },
  {
    module: "ORG",
    resource: "DESIGNATIONS",
    actions: ACTIONS,
  },
  {
    module: "ORG",
    resource: "TEAMS",
    actions: ACTIONS,
  },

  /*
   * RBAC
   */
  {
    module: "RBAC",
    resource: "USERS",
    actions: ACTIONS,
  },
  {
    module: "RBAC",
    resource: "ROLES",
    actions: ACTIONS,
  },
  {
    module: "RBAC",
    resource: "PERMISSIONS",
    actions: ACTIONS,
  },

  /*
   * EMPLOYEES
   */
  {
    module: "EMP",
    resource: "EMPLOYEES",
    actions: ACTIONS,
  },
  {
    module: "EMP",
    resource: "SKILLS",
    actions: ACTIONS,
  },

  /*
   * CLIENTS
   */
  {
    module: "CLT",
    resource: "CLIENTS",
    actions: ACTIONS,
  },

  /*
   * PROJECTS
   */
  {
    module: "PRJ",
    resource: "PROJECTS",
    actions: ACTIONS,
  },
  {
    module: "PRJ",
    resource: "PROJECT_MEMBERS",
    actions: [
      "VIEW",
      "CREATE",
      "UPDATE",
      "DELETE",
      "ASSIGN",
    ],
  },
  {
    module: "PRJ",
    resource: "PROJECT_STATUS_HISTORY",
    actions: [
      "VIEW",
      "EXPORT",
    ],
  },

  /*
   * REQUIREMENTS / BRD
   */
  {
    module: "REQ",
    resource: "REQUIREMENTS",
    actions: ACTIONS,
  },
  {
    module: "REQ",
    resource: "BRDS",
    actions: ACTIONS,
  },

  /*
   * MILESTONES
   */
  {
    module: "MLS",
    resource: "MILESTONES",
    actions: ACTIONS,
  },

  /*
   * SPRINTS
   */
  {
    module: "SPR",
    resource: "SPRINTS",
    actions: ACTIONS,
  },

  /*
   * STORIES
   */
  {
    module: "TSK",
    resource: "STORIES",
    actions: ACTIONS,
  },

  /*
   * TASKS
   */
  {
    module: "TSK",
    resource: "TASKS",
    actions: ACTIONS,
  },
  {
    module: "TSK",
    resource: "SUBTASKS",
    actions: ACTIONS,
  },
  {
    module: "TSK",
    resource: "TASK_DEPENDENCIES",
    actions: [
      "VIEW",
      "CREATE",
      "UPDATE",
      "DELETE",
    ],
  },

  /*
   * RESOURCE MANAGEMENT
   */
  {
    module: "RES",
    resource: "RESOURCES",
    actions: ACTIONS,
  },
  {
    module: "RES",
    resource: "ALLOCATIONS",
    actions: ACTIONS,
  },
  {
    module: "CAP",
    resource: "CAPACITY",
    actions: ACTIONS,
  },

  /*
   * ATTENDANCE / LEAVE
   */
  {
    module: "HR",
    resource: "ATTENDANCE",
    actions: ACTIONS,
  },
  {
    module: "HR",
    resource: "LEAVES",
    actions: ACTIONS,
  },

  /*
   * TIMESHEETS
   */
  {
    module: "TIME",
    resource: "TIMESHEETS",
    actions: ACTIONS,
  },

  /*
   * DOCUMENTS
   */
  {
    module: "DOC",
    resource: "DOCUMENTS",
    actions: ACTIONS,
  },
  {
    module: "DOC",
    resource: "MEDIA",
    actions: [
      "VIEW",
      "CREATE",
      "UPDATE",
      "DELETE",
      "EXPORT",
    ],
  },

  /*
   * QA
   */
  {
    module: "QA",
    resource: "QA",
    actions: ACTIONS,
  },
  {
    module: "QA",
    resource: "TEST_CASES",
    actions: ACTIONS,
  },
  {
    module: "QA",
    resource: "TEST_RUNS",
    actions: ACTIONS,
  },
  {
    module: "QA",
    resource: "BUGS",
    actions: ACTIONS,
  },

  /*
   * CHANGE / RISK / ISSUE
   */
  {
    module: "ADM",
    resource: "CHANGE_REQUESTS",
    actions: ACTIONS,
  },
  {
    module: "ADM",
    resource: "RISKS",
    actions: ACTIONS,
  },
  {
    module: "ADM",
    resource: "ISSUES",
    actions: ACTIONS,
  },

  /*
   * NOTIFICATIONS
   */
  {
    module: "NOT",
    resource: "NOTIFICATIONS",
    actions: [
      "VIEW",
      "CREATE",
      "UPDATE",
      "DELETE",
      "ADMINISTER",
    ],
  },

  /*
   * AUDIT
   */
  {
    module: "AUD",
    resource: "AUDIT",
    actions: [
      "VIEW",
      "EXPORT",
      "ADMINISTER",
    ],
  },

  /*
   * REPORTS
   */
  {
    module: "RPT",
    resource: "REPORTS",
    actions: [
      "VIEW",
      "CREATE",
      "UPDATE",
      "DELETE",
      "EXPORT",
      "ADMINISTER",
    ],
  },

  /*
   * DASHBOARD
   */
  {
    module: "DASH",
    resource: "DASHBOARD",
    actions: [
      "VIEW",
      "EXPORT",
    ],
  },

  /*
   * SYSTEM ADMIN
   */
  {
    module: "ADM",
    resource: "SYSTEM",
    actions: [
      "VIEW",
      "UPDATE",
      "ADMINISTER",
    ],
  },

  /*
   * INTEGRATIONS
   */
  {
    module: "INT",
    resource: "INTEGRATIONS",
    actions: ACTIONS,
  },
];

function buildPermissions() {
  const permissions = [];

  for (
    const definition of
    RESOURCE_DEFINITIONS
  ) {
    for (
      const action of
      definition.actions
    ) {
      const code =
        `${definition.module}.${definition.resource}.${action}`;

      permissions.push({
        name:
          `${definition.resource} ${action}`,

        code,

        module:
          definition.module,

        resource:
          definition.resource,

        action,

        scope:
          "ORGANIZATION",

        description:
          `Allows ${action.toLowerCase()} access to ${definition.resource.toLowerCase()}.`,
      });
    }
  }

  return permissions;
}

async function seedPermissions() {
  try {
    await connectDatabase();

    const permissions =
      buildPermissions();

    let created = 0;
    let existing = 0;

    for (
      const permission of
      permissions
    ) {
      const result =
        await Permission.findOneAndUpdate(
          {
            code:
              permission.code,
          },
          {
            $set: {
              name:
                permission.name,

              module:
                permission.module,

              resource:
                permission.resource,

              action:
                permission.action,

              scope:
                permission.scope,

              description:
                permission.description,
            },

            $setOnInsert: {
              createdBy: null,
              updatedBy: null,
            },
          },
          {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
          }
        );

      /*
       * We don't rely on exact mongoose
       * upsert metadata here.
       *
       * The script is intentionally idempotent.
       */
      if (result) {
        existing++;
      }
    }

    console.log(
      `Permission catalog processed: ${permissions.length}`
    );

    console.log(
      `Permission catalog is ready.`
    );

    await mongoose.connection.close();

    process.exit(0);
  } catch (error) {
    console.error(
      "Permission seed failed:",
      error
    );

    await mongoose.connection.close();

    process.exit(1);
  }
}

seedPermissions();