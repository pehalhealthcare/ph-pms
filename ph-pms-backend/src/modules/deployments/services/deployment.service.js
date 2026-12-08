import mongoose from "mongoose";
import { ReleaseDeployment, EnvironmentStatus } from "../models/deployment.model.js";
import { Project } from "../../projects/models/project.model.js";
import { Sprint } from "../../sprints/models/sprint.model.js";

function toObjectId(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
}

function actorName(user) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.name ||
    user?.email ||
    "Release Manager"
  );
}

const DEFAULT_CHECKLIST = [
  "Code freeze & PR reviews merged",
  "Unit & QA regression suite passed",
  "Database migration & backup verified",
  "Post-deploy smoke test & monitoring alerts ready",
  "Rollback artifact & procedure validated",
];

const DEFAULT_ENVIRONMENTS = [
  { envKey: "DEV", name: "Development", url: "https://dev.pheospms.internal", autoDeployEnabled: true, uptimePct: 99.5 },
  { envKey: "QA", name: "Quality Assurance", url: "https://qa.pheospms.internal", autoDeployEnabled: true, uptimePct: 99.7 },
  { envKey: "UAT", name: "User Acceptance (UAT)", url: "https://uat.pheospms.internal", autoDeployEnabled: false, uptimePct: 99.8 },
  { envKey: "STAGING", name: "Pre-Production Staging", url: "https://staging.pheospms.internal", autoDeployEnabled: false, uptimePct: 99.9 },
  { envKey: "PRODUCTION", name: "Production Live", url: "https://app.pheospms.com", autoDeployEnabled: false, uptimePct: 99.98 },
];

export async function ensureEnvironments(organizationId) {
  const orgId = toObjectId(organizationId);
  if (!orgId) return;
  const count = await EnvironmentStatus.countDocuments({ organizationId: orgId });
  if (count > 0) return;

  await EnvironmentStatus.insertMany(
    DEFAULT_ENVIRONMENTS.map((e) => ({ ...e, organizationId: orgId })),
    { ordered: false }
  ).catch(() => {});
}

export async function listDeployments(organizationId, query = {}) {
  const orgId = toObjectId(organizationId);
  await ensureEnvironments(orgId);

  const filter = { organizationId: orgId };
  if (query.projectId && query.projectId !== "ALL") {
    const pid = toObjectId(query.projectId);
    if (pid) filter.projectId = pid;
  }
  if (query.environment && query.environment !== "ALL") {
    filter.environment = String(query.environment).toUpperCase();
  }
  if (query.status && query.status !== "ALL") {
    filter.status = String(query.status).toUpperCase();
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { releaseCode: rx },
      { version: rx },
      { title: rx },
      { projectName: rx },
      { branchName: rx },
      { releaseManagerName: rx },
    ];
  }

  const envOrder = { DEV: 1, QA: 2, UAT: 3, STAGING: 4, PRODUCTION: 5 };

  const [items, allReleases, rawEnvs, projects, sprints] = await Promise.all([
    ReleaseDeployment.find(filter)
      .populate("projectId", "projectCode projectName")
      .populate("sprintId", "sprintCode name")
      .sort({ createdAt: -1 })
      .lean(),
    ReleaseDeployment.find({ organizationId: orgId }).lean(),
    EnvironmentStatus.find({ organizationId: orgId }).lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName")
      .sort({ projectName: 1 })
      .lean(),
    Sprint.find({ organizationId: orgId, deletedAt: null })
      .select("_id sprintCode name projectId")
      .sort({ startDate: -1 })
      .limit(50)
      .lean(),
  ]);

  const environments = rawEnvs.sort((a, b) => (envOrder[a.envKey] || 9) - (envOrder[b.envKey] || 9));
  const deployed = allReleases.filter((r) => r.status === "DEPLOYED");
  const failedOrRolled = allReleases.filter((r) => ["FAILED", "ROLLED_BACK"].includes(r.status));
  const attempted = deployed.length + failedOrRolled.length;
  const successRatePct = attempted > 0 ? Math.round((deployed.length / attempted) * 100) : 100;
  const avgDowntime = deployed.length
    ? Math.round((deployed.reduce((s, r) => s + Number(r.downtimeMinutes || 0), 0) / deployed.length) * 10) / 10
    : 0;

  return {
    items,
    environments,
    projects,
    sprints,
    summary: {
      totalReleases: allReleases.length,
      productionDeploys: deployed.filter((r) => r.environment === "PRODUCTION").length,
      pendingApproval: allReleases.filter((r) => ["PLANNED", "READY_FOR_QA"].includes(r.status)).length,
      inProgress: allReleases.filter((r) => r.status === "IN_PROGRESS").length,
      rollbacks: allReleases.filter((r) => r.status === "ROLLED_BACK").length,
      successRatePct,
      avgDowntimeMinutes: avgDowntime,
    },
  };
}

export async function createDeployment(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  const projectId = toObjectId(payload?.projectId);
  if (!projectId || !payload?.version || !payload?.title) {
    const err = new Error("Project, version, and release title are required");
    err.statusCode = 400;
    throw err;
  }

  const project = await Project.findById(projectId).select("projectName").lean();
  const sprintId = toObjectId(payload.sprintId);
  const sprint = sprintId ? await Sprint.findById(sprintId).select("name").lean() : null;

  const year = new Date().getFullYear();
  const count = await ReleaseDeployment.countDocuments({ organizationId: orgId });
  const releaseCode =
    String(payload.releaseCode || "").trim().toUpperCase() ||
    `REL-${year}-${String(count + 1).padStart(3, "0")}`;

  const checklist =
    Array.isArray(payload.checklist) && payload.checklist.length
      ? payload.checklist
      : DEFAULT_CHECKLIST.map((item) => ({ item, completed: false }));

  const doc = await ReleaseDeployment.create({
    organizationId: orgId,
    releaseCode,
    version: String(payload.version).trim(),
    title: String(payload.title).trim(),
    projectId,
    projectName: project?.projectName || String(payload.projectName || ""),
    sprintId,
    sprintName: sprint?.name || "",
    environment: payload.environment || "STAGING",
    deploymentType: payload.deploymentType || "MINOR",
    status: payload.status || "PLANNED",
    branchName: String(payload.branchName || "main").trim(),
    commitSha: String(payload.commitSha || "").trim(),
    buildNumber: String(payload.buildNumber || "").trim(),
    plannedDate: String(payload.plannedDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
    releaseManagerName: String(payload.releaseManagerName || actorName(user)).trim(),
    downtimeMinutes: Number(payload.downtimeMinutes || 0),
    changeSummary: String(payload.changeSummary || "").trim(),
    rollbackPlan: String(payload.rollbackPlan || "").trim(),
    checklist,
    createdBy: user?._id || null,
    auditLog: [
      {
        action: "RELEASE_PLANNED",
        byName: actorName(user),
        details: `Created ${releaseCode} (${payload.version}) targeting ${payload.environment || "STAGING"}`,
      },
    ],
  });

  return ReleaseDeployment.findById(doc._id)
    .populate("projectId", "projectCode projectName")
    .lean();
}

export async function updateDeployment(organizationId, id, payload, user) {
  const orgId = toObjectId(organizationId);
  const did = toObjectId(id);
  const dep = await ReleaseDeployment.findOne({ _id: did, organizationId: orgId });
  if (!dep) {
    const err = new Error("Release not found");
    err.statusCode = 404;
    throw err;
  }

  const fields = [
    "version",
    "title",
    "environment",
    "deploymentType",
    "status",
    "branchName",
    "commitSha",
    "buildNumber",
    "plannedDate",
    "releaseManagerName",
    "downtimeMinutes",
    "changeSummary",
    "rollbackPlan",
    "healthCheckStatus",
    "checklist",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) dep[f] = payload[f];
  }
  dep.auditLog.unshift({
    action: "RELEASE_UPDATED",
    byName: actorName(user),
    details: `Updated release ${dep.releaseCode} (${dep.status})`,
  });
  await dep.save();
  return ReleaseDeployment.findById(dep._id).populate("projectId", "projectCode projectName").lean();
}

export async function transitionDeployment(organizationId, id, action, notes, user) {
  const orgId = toObjectId(organizationId);
  const did = toObjectId(id);
  const dep = await ReleaseDeployment.findOne({ _id: did, organizationId: orgId });
  if (!dep) {
    const err = new Error("Release not found");
    err.statusCode = 404;
    throw err;
  }

  const act = String(action || "").toUpperCase();
  const who = actorName(user);
  await ensureEnvironments(orgId);

  if (act === "READY_FOR_QA") {
    dep.status = "READY_FOR_QA";
  } else if (act === "APPROVE") {
    dep.status = "APPROVED";
    dep.approvedByName = who;
  } else if (act === "START") {
    dep.status = "IN_PROGRESS";
  } else if (act === "COMPLETE") {
    dep.status = "DEPLOYED";
    dep.deployedAt = new Date();
    dep.healthCheckStatus = "PASSED";
    await EnvironmentStatus.updateOne(
      { organizationId: orgId, envKey: dep.environment },
      {
        $set: {
          currentVersion: dep.version,
          lastReleaseCode: dep.releaseCode,
          lastDeployedAt: dep.deployedAt,
          lastDeployedBy: who,
          health: "HEALTHY",
        },
      }
    );
  } else if (act === "ROLLBACK") {
    dep.status = "ROLLED_BACK";
    dep.healthCheckStatus = "DEGRADED";
    await EnvironmentStatus.updateOne(
      { organizationId: orgId, envKey: dep.environment },
      {
        $set: {
          lastDeployedAt: new Date(),
          lastDeployedBy: who,
          health: "DEGRADED",
          notes: notes || `Rolled back ${dep.releaseCode} (${dep.version})`,
        },
      }
    );
  } else if (act === "FAIL") {
    dep.status = "FAILED";
    dep.healthCheckStatus = "FAILED";
  } else {
    const err = new Error("Invalid transition action");
    err.statusCode = 400;
    throw err;
  }

  dep.auditLog.unshift({
    action: `RELEASE_${act}`,
    byName: who,
    details: notes || `Transitioned ${dep.releaseCode} -> ${dep.status}`,
  });
  await dep.save();
  return ReleaseDeployment.findById(dep._id).populate("projectId", "projectCode projectName").lean();
}

export async function updateEnvironment(organizationId, envId, payload) {
  const orgId = toObjectId(organizationId);
  const id = toObjectId(envId);
  const env = await EnvironmentStatus.findOne({ _id: id, organizationId: orgId });
  if (!env) {
    const err = new Error("Environment not found");
    err.statusCode = 404;
    throw err;
  }
  const fields = ["name", "url", "currentVersion", "health", "uptimePct", "autoDeployEnabled", "notes"];
  for (const f of fields) {
    if (payload[f] !== undefined) env[f] = payload[f];
  }
  await env.save();
  return env.toObject();
}

export async function deleteDeployment(organizationId, id) {
  const orgId = toObjectId(organizationId);
  const did = toObjectId(id);
  const deleted = await ReleaseDeployment.findOneAndDelete({ _id: did, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Release not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(did) };
}
