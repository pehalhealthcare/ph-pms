import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import { Project } from "../../projects/models/project.model.js";
import { Task } from "../../tasks/models/task.model.js";
import * as controller from "../controllers/report.controller.js";

const router = Router();

router.use(auth, requireOrganization);

// Legacy compatibility endpoint
router.get(
  "/project-progress",
  asyncHandler(async (req, res) => {
    const projects = await Project.find({ organizationId: req.user.organizationId }).lean();
    const data = await Promise.all(
      projects.map(async (p) => {
        const [total, done] = await Promise.all([
          Task.countDocuments({ projectId: p._id }),
          Task.countDocuments({ projectId: p._id, status: { $in: ["DONE", "COMPLETED"] } }),
        ]);
        return {
          projectId: p._id,
          name: p.projectName || p.name,
          progress: total ? Math.round((done / total) * 100) : 0,
          totalTasks: total,
          doneTasks: done,
        };
      })
    );
    res.json({ success: true, data });
  })
);

// RPT-001 to RPT-005 Live Analytics
router.get("/overview", asyncHandler(controller.overview));
router.get("/projects", asyncHandler(controller.projectPerformance));
router.get("/resources", asyncHandler(controller.resourceUtilization));
router.get("/timesheets", asyncHandler(controller.timesheetProductivity));
router.get("/qa", asyncHandler(controller.qaDefects));

// Saved Filter Views
router.get("/saved-views", asyncHandler(controller.listSavedViews));
router.post("/saved-views", asyncHandler(controller.createSavedView));
router.patch("/saved-views/:id/favorite", asyncHandler(controller.toggleFavoriteView));
router.delete("/saved-views/:id", asyncHandler(controller.deleteSavedView));

// Scheduled Reports
router.get("/schedules", asyncHandler(controller.listSchedules));
router.post("/schedules", asyncHandler(controller.createSchedule));
router.patch("/schedules/:id/toggle", asyncHandler(controller.toggleSchedule));
router.delete("/schedules/:id", asyncHandler(controller.deleteSchedule));

// Export Audit Log
router.get("/exports", asyncHandler(controller.listExportLogs));
router.post("/exports", asyncHandler(controller.recordExportLog));

export default router;
