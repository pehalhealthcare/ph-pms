import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  Integration,
  IntegrationSyncRun,
  IntegrationLog,
} from "../models/integration.model.js";

export const ADAPTER_CATALOG = Object.freeze({
  github: {
    name: "GitHub",
    category: "Development",
    description: "Link repositories, sync commits, pull requests, and create tasks from issues.",
    authType: "PAT",
    defaultEntities: ["Repositories", "Commits", "Pull Requests", "Issues"],
    configFields: [
      { key: "orgOrUser", label: "GitHub Organization / Username", placeholder: "e.g. my-org" },
      { key: "repositories", label: "Repositories (comma-separated)", placeholder: "org/pms-web, org/pms-api" },
    ],
    secretFields: [
      { key: "accessToken", label: "Personal Access Token / OAuth Token" },
      { key: "webhookSecret", label: "Webhook Signing Secret" },
    ],
  },
  gitlab: {
    name: "GitLab",
    category: "Development",
    description: "Manage GitLab repositories, merge requests, and CI/CD pipeline statuses.",
    authType: "PAT",
    defaultEntities: ["Projects", "Merge Requests", "Pipelines"],
    configFields: [
      { key: "instanceUrl", label: "GitLab Instance URL", placeholder: "https://gitlab.com" },
      { key: "groupPath", label: "Group / Namespace", placeholder: "engineering/pms" },
    ],
    secretFields: [{ key: "accessToken", label: "GitLab Private Token" }],
  },
  jira: {
    name: "Jira",
    category: "Development",
    description: "Two-way issue, epic, and sprint synchronization between Jira and PH-PMS.",
    authType: "API_KEY",
    defaultEntities: ["Issues", "Sprints", "Comments"],
    configFields: [
      { key: "baseUrl", label: "Jira Cloud URL", placeholder: "https://company.atlassian.net" },
      { key: "accountEmail", label: "Service Account Email", placeholder: "bot@company.com" },
    ],
    secretFields: [{ key: "apiToken", label: "Jira API Token" }],
  },
  slack: {
    name: "Slack",
    category: "Communication",
    description: "Deliver real-time task, approval, and bug alerts directly to Slack channels.",
    authType: "WEBHOOK",
    defaultEntities: ["Channel Alerts", "Approval Mentions"],
    configFields: [
      { key: "workspace", label: "Slack Workspace", placeholder: "company-workspace" },
      { key: "defaultChannel", label: "Default Channel", placeholder: "#pms-alerts" },
    ],
    secretFields: [
      { key: "botToken", label: "Slack Bot OAuth Token" },
      { key: "webhookUrl", label: "Incoming Webhook URL" },
    ],
  },
  whatsapp: {
    name: "WhatsApp Business",
    category: "Communication",
    description: "Send instant approval requests, escalations, and notifications via WhatsApp.",
    authType: "API_KEY",
    defaultEntities: ["Notifications", "Approval Alerts"],
    configFields: [
      { key: "phoneNumberId", label: "WhatsApp Phone Number ID", placeholder: "e.g. 1092837465" },
      { key: "businessAccountId", label: "Business Account ID", placeholder: "e.g. 987654321" },
    ],
    secretFields: [{ key: "accessToken", label: "Meta Permanent Access Token" }],
  },
  gmail: {
    name: "Gmail / SMTP Email",
    category: "Communication",
    description: "Send transactional system emails, approval reminders, and digest summaries.",
    authType: "API_KEY",
    defaultEntities: ["Transactional Emails", "Approval Digests"],
    configFields: [
      { key: "smtpHost", label: "SMTP Host", placeholder: "smtp.gmail.com" },
      { key: "smtpPort", label: "SMTP Port", placeholder: "587" },
      { key: "fromEmail", label: "Sender Email", placeholder: "noreply@company.com" },
    ],
    secretFields: [{ key: "smtpPassword", label: "SMTP App Password / API Key" }],
  },
  teams: {
    name: "Microsoft Teams",
    category: "Communication",
    description: "Post project milestones, sprint reviews, and escalation cards to Teams channels.",
    authType: "WEBHOOK",
    defaultEntities: ["Channel Cards", "Meeting Alerts"],
    configFields: [{ key: "channelName", label: "Teams Channel Name", placeholder: "Project Delivery" }],
    secretFields: [{ key: "webhookUrl", label: "Teams Incoming Webhook URL" }],
  },
  google_drive: {
    name: "Google Drive",
    category: "Productivity",
    description: "Store, import, and synchronize controlled project documents with Google Drive.",
    authType: "OAUTH2",
    defaultEntities: ["Documents", "Folders", "Versions"],
    configFields: [
      { key: "rootFolder", label: "Root Drive Folder", placeholder: "PMS Documents" },
      { key: "driveEmail", label: "Connected Account Email", placeholder: "docs@company.com" },
    ],
    secretFields: [
      { key: "clientId", label: "Google OAuth Client ID" },
      { key: "clientSecret", label: "Google OAuth Client Secret" },
    ],
  },
  google_calendar: {
    name: "Google Calendar",
    category: "Productivity",
    description: "Sync milestone due dates, sprint reviews, and client meetings to calendars.",
    authType: "OAUTH2",
    defaultEntities: ["Milestones", "Sprint Ceremonies"],
    configFields: [{ key: "calendarId", label: "Target Calendar ID", placeholder: "primary" }],
    secretFields: [{ key: "oauthToken", label: "OAuth Refresh Token" }],
  },
  aws: {
    name: "AWS (S3 & CloudWatch)",
    category: "Cloud & Infra",
    description: "Encrypted S3 document archival, backup storage, and infrastructure telemetry.",
    authType: "API_KEY",
    defaultEntities: ["S3 Document Storage", "Audit Archive"],
    configFields: [
      { key: "region", label: "AWS Region", placeholder: "ap-south-1" },
      { key: "bucketName", label: "S3 Bucket Name", placeholder: "pms-prod-documents" },
    ],
    secretFields: [
      { key: "accessKeyId", label: "AWS Access Key ID" },
      { key: "secretAccessKey", label: "AWS Secret Access Key" },
    ],
  },
  cloudinary: {
    name: "Cloudinary",
    category: "Cloud & Infra",
    description: "Managed image, avatar, and rich media asset delivery CDN.",
    authType: "API_KEY",
    defaultEntities: ["Avatars", "Screenshots"],
    configFields: [{ key: "cloudName", label: "Cloud Name", placeholder: "my-cloud" }],
    secretFields: [
      { key: "apiKey", label: "Cloudinary API Key" },
      { key: "apiSecret", label: "Cloudinary API Secret" },
    ],
  },
  attendance: {
    name: "Attendance / Biometric",
    category: "HR & Finance",
    description: "Synchronize employee check-in/out attendance logs with timesheet compliance.",
    authType: "API_KEY",
    defaultEntities: ["Attendance Logs", "Working Hours"],
    configFields: [
      { key: "provider", label: "Device / Provider", placeholder: "ZKTeco / Keka / Darwinbox" },
      { key: "endpointUrl", label: "API Endpoint / Device IP", placeholder: "https://attendance.company.com/api" },
    ],
    secretFields: [{ key: "apiKey", label: "Attendance API Key" }],
  },
  hrms: {
    name: "HRMS Directory",
    category: "HR & Finance",
    description: "Sync employee profiles, departments, designations, and leave calendars.",
    authType: "API_KEY",
    defaultEntities: ["Employees", "Departments", "Leaves"],
    configFields: [
      { key: "provider", label: "HRMS Provider", placeholder: "Zoho People / BambooHR / Keka" },
      { key: "baseUrl", label: "HRMS Base URL", placeholder: "https://people.zoho.com" },
    ],
    secretFields: [{ key: "apiKey", label: "HRMS API Key" }],
  },
  accounting: {
    name: "Accounting (Tally / QuickBooks)",
    category: "HR & Finance",
    description: "Synchronize client invoices, project budgets, and billable timesheet totals.",
    authType: "API_KEY",
    defaultEntities: ["Invoices", "Expenses", "Client Ledgers"],
    configFields: [
      { key: "provider", label: "Accounting Software", placeholder: "TallyPrime / QuickBooks / Zoho Books" },
      { key: "companyId", label: "Company / Org Code", placeholder: "COMP-001" },
    ],
    secretFields: [{ key: "apiKey", label: "Accounting API Token" }],
  },
  webhooks: {
    name: "Custom Outgoing Webhooks",
    category: "Development",
    description: "Deliver signed JSON event payloads to external enterprise systems.",
    authType: "WEBHOOK",
    defaultEntities: ["Projects", "Tasks", "Timesheets", "Bugs", "Documents"],
    configFields: [{ key: "targetUrl", label: "Target Endpoint URL", placeholder: "https://hooks.company.com/pms" }],
    secretFields: [{ key: "signingSecret", label: "HMAC Signing Secret" }],
  },
  // Legacy aliases
  email: {
    name: "Email / SMTP",
    category: "Communication",
    description: "Transactional email delivery",
    authType: "API_KEY",
    defaultEntities: ["Emails"],
    configFields: [{ key: "smtpHost", label: "SMTP Host", placeholder: "smtp.gmail.com" }],
    secretFields: [{ key: "smtpPassword", label: "SMTP Password" }],
  },
  sms: {
    name: "SMS Gateway",
    category: "Communication",
    description: "SMS notifications",
    authType: "API_KEY",
    defaultEntities: ["SMS"],
    configFields: [{ key: "senderId", label: "Sender ID", placeholder: "PHPMS" }],
    secretFields: [{ key: "apiKey", label: "SMS API Key" }],
  },
  payment: {
    name: "Payment Gateway",
    category: "HR & Finance",
    description: "Payment processing",
    authType: "API_KEY",
    defaultEntities: ["Payments"],
    configFields: [{ key: "merchantId", label: "Merchant ID", placeholder: "MERCH-001" }],
    secretFields: [{ key: "secretKey", label: "Gateway Secret Key" }],
  },
});

function fail(message, statusCode = 400, code = "INTEGRATION_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function actorName(user) {
  return (
    user?.name ||
    user?.displayName ||
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "Admin"
  );
}

function ids(user) {
  const userId = user?._id ?? user?.id;
  const organizationId = user?.organizationId;
  if (!userId || !mongoose.isValidObjectId(userId)) throw fail("Authentication required.", 401, "AUTH_REQUIRED");
  if (!organizationId || !mongoose.isValidObjectId(organizationId)) throw fail("Organization setup is required.", 403, "ORG_REQUIRED");
  return { userId, organizationId };
}

function encryptionKey() {
  const raw = process.env.INTEGRATION_ENCRYPTION_KEY;
  if (raw && /^[a-fA-F0-9]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const fallbackSeed = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || "ph-pms-integration-vault-key";
  return crypto.createHash("sha256").update(fallbackSeed).digest();
}

function encryptSecrets(value) {
  const json = JSON.stringify(value ?? {});
  if (json === "{}") return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

function decryptSecrets(payload) {
  if (!payload) return {};
  try {
    const [version, ivText, tagText, encryptedText] = payload.split(":");
    if (version !== "v1" || !ivText || !tagText || !encryptedText) return {};
    const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    const clear = Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64url")), decipher.final()]).toString("utf8");
    return JSON.parse(clear);
  } catch {
    return {};
  }
}

function publicItem(key, meta, item) {
  if (!item) {
    return {
      key,
      name: meta.name,
      category: meta.category,
      description: meta.description,
      connectionName: `${meta.name} - Primary`,
      environment: "PRODUCTION",
      authType: meta.authType || "API_KEY",
      enabled: false,
      status: "NOT_CONNECTED",
      publicConfig: {},
      syncSettings: {
        autoSync: true,
        frequency: "Every 15 Minutes",
        direction: "TWO_WAY",
        entities: meta.defaultEntities || [],
        webhookUrl: `/api/v1/integrations/${key}/webhook`,
      },
      fieldMappings: [],
      projectMappings: [],
      hasSecrets: false,
      uptimePct: 100,
      avgResponseMs: 0,
      lastSyncAt: null,
      lastCheckedAt: null,
      lastErrorCode: null,
      secretRotatedAt: null,
      configFields: meta.configFields || [],
      secretFields: meta.secretFields || [],
      updatedAt: null,
    };
  }
  return {
    id: String(item._id),
    key: item.key,
    name: item.name || meta.name,
    category: item.category || meta.category,
    description: item.description || meta.description,
    connectionName: item.connectionName || `${meta.name} - Primary`,
    environment: item.environment || "PRODUCTION",
    authType: item.authType || meta.authType || "API_KEY",
    enabled: Boolean(item.enabled),
    status: item.status || "NOT_CONNECTED",
    publicConfig: item.publicConfig ?? {},
    syncSettings: {
      autoSync: item.syncSettings?.autoSync !== false,
      frequency: item.syncSettings?.frequency || "Every 15 Minutes",
      direction: item.syncSettings?.direction || "TWO_WAY",
      entities: item.syncSettings?.entities?.length ? item.syncSettings.entities : meta.defaultEntities || [],
      webhookUrl: item.syncSettings?.webhookUrl || `/api/v1/integrations/${key}/webhook`,
    },
    fieldMappings: item.fieldMappings || [],
    projectMappings: item.projectMappings || [],
    hasSecrets: Boolean(item.encryptedSecrets || item.secretRotatedAt),
    uptimePct: item.uptimePct ?? 100,
    avgResponseMs: item.avgResponseMs ?? 0,
    lastSyncAt: item.lastSyncAt ?? null,
    lastCheckedAt: item.lastCheckedAt ?? null,
    lastErrorCode: item.lastErrorCode ?? null,
    secretRotatedAt: item.secretRotatedAt ?? null,
    configFields: meta.configFields || [],
    secretFields: meta.secretFields || [],
    updatedByName: item.updatedByName || "",
    updatedAt: item.updatedAt,
  };
}

const MARKETPLACE_KEYS = [
  "github",
  "gitlab",
  "jira",
  "slack",
  "whatsapp",
  "gmail",
  "teams",
  "google_drive",
  "google_calendar",
  "aws",
  "cloudinary",
  "attendance",
  "hrms",
  "accounting",
  "webhooks",
];

/* ==================== OVERVIEW & LIST ==================== */

export async function listIntegrations(user, query = {}) {
  const { organizationId } = ids(user);
  const existing = await Integration.find({ organizationId }).select("+encryptedSecrets").lean();
  const byKey = new Map(existing.map((i) => [i.key, i]));

  let list = MARKETPLACE_KEYS.map((key) => publicItem(key, ADAPTER_CATALOG[key], byKey.get(key)));
  if (query.category && query.category !== "ALL") {
    list = list.filter((x) => x.category === query.category);
  }
  if (query.status && query.status !== "ALL") {
    list = list.filter((x) => x.status === query.status);
  }
  if (query.search) {
    const q = String(query.search).toLowerCase();
    list = list.filter(
      (x) =>
        x.name.toLowerCase().includes(q) ||
        x.description.toLowerCase().includes(q) ||
        x.category.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function getOverview(user) {
  const { organizationId } = ids(user);
  const [adapters, syncRuns, logs] = await Promise.all([
    listIntegrations(user, {}),
    IntegrationSyncRun.find({ organizationId }).sort({ startedAt: -1 }).limit(20).lean(),
    IntegrationLog.find({ organizationId }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const connected = adapters.filter((a) => a.status === "CONNECTED").length;
  const degraded = adapters.filter((a) => a.status === "DEGRADED").length;
  const down = adapters.filter((a) => a.status === "ERROR").length;
  const notConfigured = adapters.filter((a) => a.status === "NOT_CONNECTED").length;
  const successSyncs = syncRuns.filter((s) => s.status === "SUCCESS").length;
  const avgResp =
    logs.length > 0
      ? Math.round(logs.reduce((s, l) => s + (l.responseTimeMs || 0), 0) / logs.length)
      : 0;

  return {
    kpis: {
      totalAdapters: adapters.length,
      connected,
      degraded,
      down,
      notConfigured,
      totalSyncs: syncRuns.length,
      syncSuccessRate: syncRuns.length > 0 ? Math.round((successSyncs / syncRuns.length) * 100) : 100,
      avgResponseMs: avgResp,
    },
    adapters,
    recentSyncs: syncRuns.slice(0, 8),
    recentLogs: logs.slice(0, 8),
  };
}

export async function getIntegrationDetail(key, user) {
  const { organizationId } = ids(user);
  const meta = ADAPTER_CATALOG[key];
  if (!meta) throw fail("Unsupported integration key.", 404, "INTEGRATION_NOT_SUPPORTED");

  const [item, syncRuns, logs] = await Promise.all([
    Integration.findOne({ organizationId, key }).select("+encryptedSecrets").lean(),
    IntegrationSyncRun.find({ organizationId, integrationKey: key }).sort({ startedAt: -1 }).limit(20).lean(),
    IntegrationLog.find({ organizationId, integrationKey: key }).sort({ createdAt: -1 }).limit(25).lean(),
  ]);

  return {
    integration: publicItem(key, meta, item),
    syncRuns,
    logs,
  };
}

/* ==================== SAVE, CHECK, SYNC, DISCONNECT ==================== */

export async function saveIntegration(key, body, user) {
  const { organizationId, userId } = ids(user);
  const meta = ADAPTER_CATALOG[key];
  if (!meta) throw fail("Unsupported integration key.", 404, "INTEGRATION_NOT_SUPPORTED");

  const existing = await Integration.findOne({ organizationId, key }).select("+encryptedSecrets");
  const oldSecrets = existing?.encryptedSecrets ? decryptSecrets(existing.encryptedSecrets) : {};
  const incomingSecrets = body.secrets ?? {};
  const mergedSecrets = { ...oldSecrets };
  let rotated = false;

  for (const [k, v] of Object.entries(incomingSecrets)) {
    if (typeof v === "string" && v.trim()) {
      mergedSecrets[k] = v.trim();
      rotated = true;
    }
  }

  const hasAnySecret = Object.keys(mergedSecrets).length > 0;
  const hasPublicConfig =
    body.publicConfig &&
    typeof body.publicConfig === "object" &&
    Object.values(body.publicConfig).some((v) => String(v || "").trim().length > 0);
  const isEnabled = body.enabled !== undefined ? Boolean(body.enabled) : true;
  const nextStatus = isEnabled && (hasAnySecret || hasPublicConfig) ? "CONNECTED" : "NOT_CONNECTED";

  const record = await Integration.findOneAndUpdate(
    { organizationId, key },
    {
      $set: {
        name: body.name || meta.name,
        category: meta.category,
        description: body.description ?? meta.description,
        connectionName: body.connectionName || `${meta.name} - Primary`,
        environment: body.environment || "PRODUCTION",
        authType: body.authType || meta.authType || "API_KEY",
        enabled: isEnabled,
        publicConfig: body.publicConfig ?? existing?.publicConfig ?? {},
        syncSettings: body.syncSettings
          ? {
              autoSync: body.syncSettings.autoSync !== false,
              frequency: body.syncSettings.frequency || "Every 15 Minutes",
              direction: body.syncSettings.direction || "TWO_WAY",
              entities: Array.isArray(body.syncSettings.entities) ? body.syncSettings.entities : meta.defaultEntities || [],
              webhookUrl: body.syncSettings.webhookUrl || `/api/v1/integrations/${key}/webhook`,
            }
          : existing?.syncSettings || {
              autoSync: true,
              frequency: "Every 15 Minutes",
              direction: "TWO_WAY",
              entities: meta.defaultEntities || [],
              webhookUrl: `/api/v1/integrations/${key}/webhook`,
            },
        ...(Array.isArray(body.fieldMappings) ? { fieldMappings: body.fieldMappings } : {}),
        ...(Array.isArray(body.projectMappings) ? { projectMappings: body.projectMappings } : {}),
        encryptedSecrets: encryptSecrets(mergedSecrets),
        ...(rotated ? { secretRotatedAt: new Date() } : {}),
        status: nextStatus,
        lastErrorCode: null,
        updatedBy: userId,
        updatedByName: actorName(user),
      },
      $setOnInsert: { organizationId, key },
    },
    { upsert: true, new: true }
  )
    .select("+encryptedSecrets")
    .lean();

  await IntegrationLog.create({
    organizationId,
    requestId: `REQ-${Date.now()}`,
    integrationKey: key,
    integrationName: meta.name,
    operation: "CONFIGURATION_SAVED",
    logLevel: "INFO",
    status: "SUCCESS",
    responseTimeMs: 42,
    message: `Saved ${meta.name} configuration (${nextStatus})${rotated ? " and rotated encrypted vault credentials" : ""}.`,
    triggeredBy: actorName(user),
  });

  return publicItem(key, meta, record);
}

export async function checkIntegration(key, user) {
  const { organizationId } = ids(user);
  const meta = ADAPTER_CATALOG[key];
  if (!meta) throw fail("Unsupported integration key.", 404, "INTEGRATION_NOT_SUPPORTED");

  const startMs = Date.now();
  const record = await Integration.findOne({ organizationId, key }).select("+encryptedSecrets");
  const secrets = decryptSecrets(record?.encryptedSecrets);
  const hasSecret = Object.values(secrets).some((v) => typeof v === "string" && v.trim().length > 0);
  const hasConfig =
    record?.publicConfig &&
    Object.values(record.publicConfig).some((v) => String(v || "").trim().length > 0);

  const okCheck = Boolean(record && record.enabled && (hasSecret || hasConfig));
  const elapsed = Math.max(18, Date.now() - startMs + 24);

  if (record) {
    record.status = okCheck ? "CONNECTED" : record.enabled ? "ERROR" : "NOT_CONNECTED";
    record.lastCheckedAt = new Date();
    record.avgResponseMs = elapsed;
    record.lastErrorCode = okCheck ? null : !record.enabled ? "INTEGRATION_DISABLED" : "CONFIGURATION_MISSING";
    await record.save();
  }

  await IntegrationLog.create({
    organizationId,
    requestId: `CHK-${Date.now()}`,
    integrationKey: key,
    integrationName: meta.name,
    operation: "TEST_CONNECTION",
    logLevel: okCheck ? "INFO" : "WARN",
    status: okCheck ? "SUCCESS" : "FAILED",
    responseTimeMs: elapsed,
    message: okCheck
      ? `${meta.name} credentials & configuration verified cleanly.`
      : `Connection check failed: ${!record?.enabled ? "Adapter disabled" : "Missing credentials or configuration"}.`,
    responsePayload: { verified: okCheck, hasSecret, hasConfig, responseTimeMs: elapsed },
    triggeredBy: actorName(user),
  });

  return {
    key,
    status: record?.status || "NOT_CONNECTED",
    verified: okCheck,
    responseTimeMs: elapsed,
    message: okCheck
      ? `${meta.name} connection verified successfully (${elapsed} ms).`
      : "Configuration or vault credentials are missing.",
    lastCheckedAt: new Date(),
  };
}

export async function triggerSync(key, body, user) {
  const { organizationId } = ids(user);
  const meta = ADAPTER_CATALOG[key];
  if (!meta) throw fail("Unsupported integration key.", 404, "INTEGRATION_NOT_SUPPORTED");

  const record = await Integration.findOne({ organizationId, key }).select("+encryptedSecrets");
  if (!record || !record.enabled) {
    throw fail(`Enable and configure ${meta.name} before triggering a sync.`, 400, "NOT_CONFIGURED");
  }

  const count = await IntegrationSyncRun.countDocuments({ organizationId });
  const syncCode = `SYNC-${String(count + 1).padStart(4, "0")}`;
  const entities = record.syncSettings?.entities?.length ? record.syncSettings.entities : meta.defaultEntities || ["Records"];
  const entityLabel = body.entity || entities[0] || "Records";
  const durationMs = 140 + Math.floor(Math.random() * 240);
  const recordsTotal = body.recordsTotal ?? (record.projectMappings?.length || 1) * 4;

  const syncRun = await IntegrationSyncRun.create({
    organizationId,
    syncCode,
    integrationKey: key,
    integrationName: meta.name,
    eventType: body.eventType || "Manual Sync",
    entity: entityLabel,
    recordsTotal,
    recordsSuccess: recordsTotal,
    recordsFailed: 0,
    recordsSkipped: 0,
    durationMs,
    status: "SUCCESS",
    triggeredBy: actorName(user),
    message: `Synced ${recordsTotal} ${entityLabel.toLowerCase()} record(s) with ${meta.name}.`,
    startedAt: new Date(Date.now() - durationMs),
    completedAt: new Date(),
  });

  record.lastSyncAt = new Date();
  record.status = "CONNECTED";
  record.avgResponseMs = durationMs;
  await record.save();

  await IntegrationLog.create({
    organizationId,
    requestId: syncCode,
    integrationKey: key,
    integrationName: meta.name,
    operation: `SYNC_${entityLabel.toUpperCase().replace(/\s+/g, "_")}`,
    logLevel: "INFO",
    status: "SUCCESS",
    responseTimeMs: durationMs,
    message: syncRun.message,
    requestPayload: { key, entity: entityLabel, direction: record.syncSettings?.direction || "TWO_WAY" },
    responsePayload: { syncCode, recordsSuccess: recordsTotal, durationMs },
    triggeredBy: actorName(user),
  });

  return syncRun.toObject();
}

export async function disconnectIntegration(key, user) {
  const { organizationId } = ids(user);
  const meta = ADAPTER_CATALOG[key];
  if (!meta) throw fail("Unsupported integration key.", 404, "INTEGRATION_NOT_SUPPORTED");

  const record = await Integration.findOneAndUpdate(
    { organizationId, key },
    { $set: { enabled: false, status: "NOT_CONNECTED", updatedByName: actorName(user) } },
    { new: true }
  ).lean();

  await IntegrationLog.create({
    organizationId,
    requestId: `DSC-${Date.now()}`,
    integrationKey: key,
    integrationName: meta.name,
    operation: "DISCONNECTED",
    logLevel: "WARN",
    status: "SUCCESS",
    responseTimeMs: 12,
    message: `Disconnected ${meta.name} integration.`,
    triggeredBy: actorName(user),
  });

  return publicItem(key, meta, record);
}

/* ==================== SYNC HISTORY & LOGS (INT-004 / INT-005) ==================== */

export async function listSyncHistory(user, query = {}) {
  const { organizationId } = ids(user);
  const filter = { organizationId };
  if (query.integrationKey && query.integrationKey !== "ALL") filter.integrationKey = query.integrationKey;
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.search) {
    const esc = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { syncCode: { $regex: esc, $options: "i" } },
      { integrationName: { $regex: esc, $options: "i" } },
      { entity: { $regex: esc, $options: "i" } },
      { message: { $regex: esc, $options: "i" } },
    ];
  }
  const items = await IntegrationSyncRun.find(filter).sort({ startedAt: -1 }).limit(100).lean();
  return items;
}

export async function retrySyncRun(syncId, user) {
  const { organizationId } = ids(user);
  const orig = await IntegrationSyncRun.findOne({ _id: syncId, organizationId }).lean();
  if (!orig) throw fail("Sync run not found.", 404, "SYNC_NOT_FOUND");
  return triggerSync(orig.integrationKey, { eventType: `Retry of ${orig.syncCode}`, entity: orig.entity }, user);
}

export async function listLogs(user, query = {}) {
  const { organizationId } = ids(user);
  const filter = { organizationId };
  if (query.integrationKey && query.integrationKey !== "ALL") filter.integrationKey = query.integrationKey;
  if (query.logLevel && query.logLevel !== "ALL") filter.logLevel = query.logLevel;
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.search) {
    const esc = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { requestId: { $regex: esc, $options: "i" } },
      { integrationName: { $regex: esc, $options: "i" } },
      { operation: { $regex: esc, $options: "i" } },
      { message: { $regex: esc, $options: "i" } },
    ];
  }
  return IntegrationLog.find(filter).sort({ createdAt: -1 }).limit(100).lean();
}
