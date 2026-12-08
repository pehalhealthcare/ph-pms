import * as dashboardService from "../services/dashboard.service.js";

export async function overview(req, res) {
  const data = await dashboardService.getOverview({
    user: req.user,
  });

  return res.status(200).json({
    success: true,
    data,
  });
}