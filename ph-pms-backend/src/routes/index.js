import OrganizationsRoutes from '../modules/organizations/routes/organizations.routes.js';
import DepartmentsRoutes from '../modules/departments/routes/departments.routes.js';
import DesignationsRoutes from '../modules/designations/routes/designations.routes.js';
import TeamsRoutes from '../modules/teams/routes/teams.routes.js';
import RolesRoutes from '../modules/roles/routes/roles.routes.js';
import PermissionsRoutes from '../modules/permissions/routes/permissions.routes.js';
import EmployeesRoutes from '../modules/employees/routes/employees.routes.js';
import SkillsRoutes from '../modules/skills/routes/skills.routes.js';
import ClientsRoutes from '../modules/clients/routes/clients.routes.js';
import ProjectsRoutes from '../modules/projects/routes/projects.routes.js';
import ProjectMembersRoutes from '../modules/project-members/routes/project-members.routes.js';
import RequirementsRoutes from '../modules/requirements/routes/requirements.routes.js';
import MilestonesRoutes from '../modules/milestones/routes/milestones.routes.js';
import SprintsRoutes from '../modules/sprints/routes/sprints.routes.js';
import StoriesRoutes from '../modules/stories/routes/stories.routes.js';
import TasksRoutes from '../modules/tasks/routes/tasks.routes.js';
import SubtasksRoutes from '../modules/subtasks/routes/subtasks.routes.js';
import TaskDependenciesRoutes from '../modules/task-dependencies/routes/task-dependencies.routes.js';
import ResourcesRoutes from '../modules/resources/routes/resources.routes.js';
import AllocationsRoutes from '../modules/allocations/routes/allocations.routes.js';
import CapacityRoutes from '../modules/capacity/routes/capacity.routes.js';
import AttendanceRoutes from '../modules/attendance/routes/attendance.routes.js';
import LeavesRoutes from '../modules/leaves/routes/leaves.routes.js';
import TimesheetsRoutes from '../modules/timesheets/routes/timesheets.routes.js';
import DocumentsRoutes from '../modules/documents/routes/documents.routes.js';
import QaRoutes from '../modules/qa/routes/qa.routes.js';
import TestCasesRoutes from '../modules/test-cases/routes/test-cases.routes.js';
import TestRunsRoutes from '../modules/test-runs/routes/test-runs.routes.js';
import BugsRoutes from '../modules/bugs/routes/bugs.routes.js';
import ChangeRequestsRoutes from '../modules/change-requests/routes/change-requests.routes.js';
import RisksRoutes from '../modules/risks/routes/risks.routes.js';
import IssuesRoutes from '../modules/issues/routes/issues.routes.js';
import NotificationsRoutes from '../modules/notifications/routes/notifications.routes.js';
import auditRoutes from '../modules/audit/routes/audit.routes.js';
import authRoutes from '../modules/auth/routes/auth.routes.js';
import UsersRoutes from '../modules/users/routes/users.routes.js';
import mediaRoutes from '../modules/media/routes/media.routes.js';
import reportRoutes from '../modules/reports/routes/report.routes.js';
import ProjectStatusHistoryRoutes from '../modules/project-status-history/routes/project-status-history.routes.js';
import BrdsRoutes from '../modules/brds/routes/brds.routes.js';
import ApprovalsRoutes from '../modules/approvals/routes/approvals.routes.js';
import OrganizationBankRoutes from "../modules/organization-bank/routes/bank-details.routes.js";
import IntegrationsRoutes from "../modules/integrations/routes/integration.routes.js";
import SettingsRoutes from "../modules/settings/routes/settings.routes.js";
import FinanceRoutes from "../modules/finance/routes/finance.routes.js";
import DeploymentsRoutes from "../modules/deployments/routes/deployments.routes.js";

// IMPORTANT:
// Use the actual existing dashboard module.
import dashboardRoutes from '../modules/dashboard/routes/dashboard.routes.js';

export default function registerRoutes(app, prefix) {

    app.use(`${prefix}/organizations`, OrganizationsRoutes);

    app.use(`${prefix}/departments`, DepartmentsRoutes);

    app.use(`${prefix}/designations`, DesignationsRoutes);

    app.use(`${prefix}/teams`, TeamsRoutes);

    app.use(`${prefix}/roles`, RolesRoutes);

    app.use(`${prefix}/permissions`, PermissionsRoutes);

    app.use(`${prefix}/employees`, EmployeesRoutes);

    app.use(`${prefix}/skills`, SkillsRoutes);

    app.use(`${prefix}/clients`, ClientsRoutes);

    app.use(`${prefix}/projects`, ProjectsRoutes);

    app.use(
        `${prefix}/project-status-history`,
        ProjectStatusHistoryRoutes
    );

    app.use(
        `${prefix}/project-members`,
        ProjectMembersRoutes
    );

    app.use(
        `${prefix}/requirements`,
        RequirementsRoutes
    );

    app.use(
        `${prefix}/milestones`,
        MilestonesRoutes
    );

    app.use(
        `${prefix}/sprints`,
        SprintsRoutes
    );

    app.use(
        `${prefix}/stories`,
        StoriesRoutes
    );

    app.use(
        `${prefix}/tasks`,
        TasksRoutes
    );

    app.use(
        `${prefix}/subtasks`,
        SubtasksRoutes
    );

    app.use(
        `${prefix}/task-dependencies`,
        TaskDependenciesRoutes
    );

    app.use(
        `${prefix}/resources`,
        ResourcesRoutes
    );

    app.use(
        `${prefix}/allocations`,
        AllocationsRoutes
    );

    app.use(
        `${prefix}/capacity`,
        CapacityRoutes
    );

    app.use(
        `${prefix}/attendance`,
        AttendanceRoutes
    );

    app.use(
        `${prefix}/leaves`,
        LeavesRoutes
    );

    app.use(
        `${prefix}/timesheets`,
        TimesheetsRoutes
    );

    app.use(
        `${prefix}/documents`,
        DocumentsRoutes
    );

    app.use(
        `${prefix}/qa`,
        QaRoutes
    );

    app.use(
        `${prefix}/test-cases`,
        TestCasesRoutes
    );

    app.use(
        `${prefix}/test-runs`,
        TestRunsRoutes
    );

    app.use(
        `${prefix}/bugs`,
        BugsRoutes
    );

    app.use(
        `${prefix}/change-requests`,
        ChangeRequestsRoutes
    );

    app.use(
        `${prefix}/risks`,
        RisksRoutes
    );

    app.use(
        `${prefix}/issues`,
        IssuesRoutes
    );

    app.use(
        `${prefix}/notifications`,
        NotificationsRoutes
    );

    app.use(
        `${prefix}/audit`,
        auditRoutes
    );

    app.use(
        `${prefix}/auth`,
        authRoutes
    );
    app.use(`${prefix}/organization-bank`, OrganizationBankRoutes);
    app.use(`${prefix}/integrations`, IntegrationsRoutes);
    app.use(`${prefix}/settings`, SettingsRoutes);

    app.use(
        `${prefix}/users`,
        UsersRoutes
    );

    app.use(
        `${prefix}/media`,
        mediaRoutes
    );

    /*
     * ============================================================
     * DASHBOARD
     * ============================================================
     *
     * env.API_PREFIX = /api/v1
     *
     * Final endpoint:
     * GET /api/v1/dashboard/overview
     *
     */
    app.use(
        `${prefix}/dashboard`,
        dashboardRoutes
    );

    app.use(
        `${prefix}/reports`,
        reportRoutes
    );

    app.use(
        `${prefix}/brds`,
        BrdsRoutes
    );

    app.use(
        `${prefix}/approvals`,
        ApprovalsRoutes
    );

    app.use(`${prefix}/finance`, FinanceRoutes);

    app.use(`${prefix}/deployments`, DeploymentsRoutes);
}