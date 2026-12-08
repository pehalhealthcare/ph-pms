import mongoose from "mongoose";
import { OrganizationLocation, WorkingCalendar } from "../models/orgWorkspace.model.js";
import { Organization } from "../models/organization.model.js";
import { Employee } from "../../employees/models/employee.model.js";
import { Team } from "../../teams/models/team.model.js";
import { Project } from "../../projects/models/project.model.js";

function toObjectId(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
}

function actorName(user) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.name ||
    user?.email ||
    "Admin"
  );
}

const DAY_INDEX = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

function computeWorkingDaysInYear(year, workingDays = ["MON", "TUE", "WED", "THU", "FRI"], holidays = []) {
  const y = Number(year) || new Date().getFullYear();
  const workingSet = new Set(
    (Array.isArray(workingDays) && workingDays.length ? workingDays : ["MON", "TUE", "WED", "THU", "FRI"])
      .map((d) => DAY_INDEX[String(d).toUpperCase()])
      .filter((n) => n !== undefined)
  );
  const gazettedDates = new Set(
    (holidays || [])
      .filter((h) => h.status !== "INACTIVE" && h.type === "GAZETTED" && h.date)
      .map((h) => String(h.date).slice(0, 10))
  );

  let count = 0;
  const cursor = new Date(Date.UTC(y, 0, 1));
  while (cursor.getUTCFullYear() === y) {
    const dow = cursor.getUTCDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (workingSet.has(dow) && !gazettedDates.has(iso)) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

function standardIndianHolidays(year) {
  const y = Number(year) || new Date().getFullYear();
  return [
    { date: `${y}-01-26`, name: "Republic Day", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "National Holiday" },
    { date: `${y}-03-14`, name: "Holi", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "Festival of Colors" },
    { date: `${y}-05-01`, name: "May Day / Labour Day", type: "OPTIONAL", repeat: "YEARLY", status: "ACTIVE", notes: "Regional Optional Holiday" },
    { date: `${y}-08-15`, name: "Independence Day", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "National Holiday" },
    { date: `${y}-10-02`, name: "Gandhi Jayanti", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "National Holiday" },
    { date: `${y}-10-20`, name: "Dussehra (Vijayadashami)", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "Gazetted Festival Holiday" },
    { date: `${y}-11-08`, name: "Diwali (Deepavali)", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "Festival of Lights" },
    { date: `${y}-12-25`, name: "Christmas Day", type: "GAZETTED", repeat: "YEARLY", status: "ACTIVE", notes: "Public Holiday" },
  ];
}

/* ============================================================
   ORG-004: LOCATIONS / BRANCHES
============================================================ */
export async function ensureDefaultLocation(organizationId, user) {
  const orgId = toObjectId(organizationId);
  if (!orgId) return;
  const existingCount = await OrganizationLocation.countDocuments({ organizationId: orgId });
  if (existingCount > 0) return;

  const org = await Organization.findById(orgId).lean();
  const hqName = org?.name ? `${org.name} — Head Office` : "Corporate Head Office";
  const city = org?.address?.city || org?.city || "Bengaluru";
  const state = org?.address?.state || org?.state || "Karnataka";
  const country = org?.address?.country || org?.country || "India";

  await OrganizationLocation.create({
    organizationId: orgId,
    locationCode: "HQ-01",
    name: hqName,
    type: "HEAD_OFFICE",
    region: country === "India" ? "South India" : country,
    address: org?.address?.line1 || "Corporate Headquarters",
    city,
    state,
    country,
    timezone: org?.configuration?.timezone || "Asia/Kolkata",
    email: org?.contactEmail || org?.email || "",
    phone: org?.contactPhone || org?.phone || "",
    status: "ACTIVE",
    createdBy: user?._id || user?.id || null,
    auditLog: [
      {
        action: "LOCATION_INITIALIZED",
        byName: actorName(user),
        details: "Initialized primary Head Office from organization profile",
      },
    ],
  });
}

export async function listLocations(organizationId, query = {}, user = null) {
  const orgId = toObjectId(organizationId);
  if (!orgId) {
    const err = new Error("Organization context is required");
    err.statusCode = 400;
    throw err;
  }
  await ensureDefaultLocation(orgId, user);

  const filter = { organizationId: orgId };
  if (query.status && query.status !== "ALL") filter.status = String(query.status).toUpperCase();
  if (query.type && query.type !== "ALL") filter.type = String(query.type).toUpperCase();
  if (query.region && query.region !== "ALL") filter.region = new RegExp(`^${String(query.region).trim()}$`, "i");
  if (query.state && query.state !== "ALL") filter.state = new RegExp(`^${String(query.state).trim()}$`, "i");
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { name: rx },
      { locationCode: rx },
      { city: rx },
      { state: rx },
      { region: rx },
      { managerName: rx },
    ];
  }

  const [items, allOrgLocations, totalEmployees, totalTeams, totalProjects] = await Promise.all([
    OrganizationLocation.find(filter)
      .populate("parentLocationId", "name locationCode")
      .sort({ type: 1, createdAt: 1 })
      .lean(),
    OrganizationLocation.find({ organizationId: orgId }).select("_id status region state type").lean(),
    Employee.countDocuments({ organizationId: orgId, status: { $ne: "INACTIVE" } }),
    Team.countDocuments({ organizationId: orgId, deletedAt: null }),
    Project.countDocuments({ organizationId: orgId, status: { $nin: ["ARCHIVED", "CANCELLED"] } }),
  ]);

  const activeCount = allOrgLocations.filter((l) => l.status === "ACTIVE").length;
  const inactiveCount = allOrgLocations.length - activeCount;
  const regions = [...new Set(allOrgLocations.map((l) => l.region).filter(Boolean))].sort();
  const states = [...new Set(allOrgLocations.map((l) => l.state).filter(Boolean))].sort();

  return {
    items,
    summary: {
      totalLocations: allOrgLocations.length,
      activeLocations: activeCount,
      inactiveLocations: inactiveCount,
      totalUsers: totalEmployees,
      totalTeams,
      totalProjects,
    },
    facets: {
      regions,
      states,
    },
  };
}

export async function createLocation(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  if (!payload?.name || !String(payload.name).trim()) {
    const err = new Error("Location name is required");
    err.statusCode = 400;
    throw err;
  }

  let code = String(payload.locationCode || "")
    .trim()
    .toUpperCase();
  if (!code) {
    const count = await OrganizationLocation.countDocuments({ organizationId: orgId });
    code = `LOC-${String(count + 1).padStart(2, "0")}`;
  }

  const dup = await OrganizationLocation.findOne({ organizationId: orgId, locationCode: code }).lean();
  if (dup) {
    const err = new Error(`Location code "${code}" already exists`);
    err.statusCode = 409;
    throw err;
  }

  const doc = await OrganizationLocation.create({
    organizationId: orgId,
    locationCode: code,
    name: String(payload.name).trim(),
    type: payload.type || "BRANCH",
    region: String(payload.region || "India").trim(),
    parentLocationId: toObjectId(payload.parentLocationId) || null,
    address: String(payload.address || "").trim(),
    city: String(payload.city || "").trim(),
    state: String(payload.state || "").trim(),
    country: String(payload.country || "India").trim(),
    postalCode: String(payload.postalCode || "").trim(),
    timezone: String(payload.timezone || "Asia/Kolkata").trim(),
    email: String(payload.email || "").trim(),
    phone: String(payload.phone || "").trim(),
    managerName: String(payload.managerName || "").trim(),
    settings: {
      allowTimeTracking: payload.settings?.allowTimeTracking !== false,
      enableTimesheetApproval: payload.settings?.enableTimesheetApproval !== false,
      enableProjectCreation: payload.settings?.enableProjectCreation !== false,
    },
    status: payload.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    createdBy: user?._id || user?.id || null,
    updatedBy: user?._id || user?.id || null,
    auditLog: [
      {
        action: "LOCATION_CREATED",
        byName: actorName(user),
        details: `Created ${payload.type || "BRANCH"} location ${code} (${String(payload.name).trim()})`,
      },
    ],
  });

  return OrganizationLocation.findById(doc._id)
    .populate("parentLocationId", "name locationCode")
    .lean();
}

export async function updateLocation(organizationId, locationId, payload, user) {
  const orgId = toObjectId(organizationId);
  const locId = toObjectId(locationId);
  if (!locId) {
    const err = new Error("Invalid location id");
    err.statusCode = 400;
    throw err;
  }

  const loc = await OrganizationLocation.findOne({ _id: locId, organizationId: orgId });
  if (!loc) {
    const err = new Error("Location not found");
    err.statusCode = 404;
    throw err;
  }

  const fields = [
    "name",
    "type",
    "region",
    "address",
    "city",
    "state",
    "country",
    "postalCode",
    "timezone",
    "email",
    "phone",
    "managerName",
    "status",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) {
      loc[f] = typeof payload[f] === "string" ? payload[f].trim() : payload[f];
    }
  }
  if (payload.locationCode !== undefined && String(payload.locationCode).trim()) {
    const nextCode = String(payload.locationCode).trim().toUpperCase();
    if (nextCode !== loc.locationCode) {
      const dup = await OrganizationLocation.findOne({
        organizationId: orgId,
        locationCode: nextCode,
        _id: { $ne: locId },
      }).lean();
      if (dup) {
        const err = new Error(`Location code "${nextCode}" already exists`);
        err.statusCode = 409;
        throw err;
      }
      loc.locationCode = nextCode;
    }
  }
  if (payload.parentLocationId !== undefined) {
    loc.parentLocationId =
      payload.parentLocationId && String(payload.parentLocationId) !== String(locId)
        ? toObjectId(payload.parentLocationId)
        : null;
  }
  if (payload.settings) {
    loc.settings = {
      allowTimeTracking:
        payload.settings.allowTimeTracking !== undefined
          ? Boolean(payload.settings.allowTimeTracking)
          : loc.settings.allowTimeTracking,
      enableTimesheetApproval:
        payload.settings.enableTimesheetApproval !== undefined
          ? Boolean(payload.settings.enableTimesheetApproval)
          : loc.settings.enableTimesheetApproval,
      enableProjectCreation:
        payload.settings.enableProjectCreation !== undefined
          ? Boolean(payload.settings.enableProjectCreation)
          : loc.settings.enableProjectCreation,
    };
  }
  loc.updatedBy = user?._id || user?.id || null;
  loc.auditLog.unshift({
    action: "LOCATION_UPDATED",
    byName: actorName(user),
    details: `Updated location details (Status: ${loc.status})`,
  });
  if (loc.auditLog.length > 50) loc.auditLog = loc.auditLog.slice(0, 50);

  await loc.save();
  return OrganizationLocation.findById(loc._id)
    .populate("parentLocationId", "name locationCode")
    .lean();
}

export async function bulkUpdateLocationStatus(organizationId, ids = [], status = "ACTIVE", user) {
  const orgId = toObjectId(organizationId);
  const validIds = (Array.isArray(ids) ? ids : []).map(toObjectId).filter(Boolean);
  if (!validIds.length) {
    const err = new Error("No location IDs provided");
    err.statusCode = 400;
    throw err;
  }
  const nextStatus = String(status).toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  const result = await OrganizationLocation.updateMany(
    { organizationId: orgId, _id: { $in: validIds } },
    {
      $set: { status: nextStatus, updatedBy: user?._id || user?.id || null },
      $push: {
        auditLog: {
          $each: [
            {
              action: `BULK_${nextStatus}`,
              byName: actorName(user),
              details: `Bulk status set to ${nextStatus}`,
              timestamp: new Date(),
            },
          ],
          $position: 0,
        },
      },
    }
  );
  return { modifiedCount: result.modifiedCount || 0, status: nextStatus };
}

export async function deleteLocation(organizationId, locationId) {
  const orgId = toObjectId(organizationId);
  const locId = toObjectId(locationId);
  if (!locId) {
    const err = new Error("Invalid location id");
    err.statusCode = 400;
    throw err;
  }
  const deleted = await OrganizationLocation.findOneAndDelete({ _id: locId, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Location not found");
    err.statusCode = 404;
    throw err;
  }
  // Detach children referencing this parent
  await OrganizationLocation.updateMany(
    { organizationId: orgId, parentLocationId: locId },
    { $set: { parentLocationId: null } }
  );
  return { deletedId: String(locId) };
}

/* ============================================================
   ORG-005: WORKING & HOLIDAY CALENDARS
============================================================ */
export async function ensureDefaultCalendar(organizationId, user) {
  const orgId = toObjectId(organizationId);
  if (!orgId) return;
  const count = await WorkingCalendar.countDocuments({ organizationId: orgId });
  if (count > 0) return;

  await ensureDefaultLocation(orgId, user);
  const hq = await OrganizationLocation.findOne({ organizationId: orgId }).sort({ createdAt: 1 }).lean();
  const year = new Date().getFullYear();

  await WorkingCalendar.create({
    organizationId: orgId,
    name: `Standard Corporate Calendar ${year}`,
    calendarCode: `CAL-STD-${year}`,
    locationId: hq?._id || null,
    locationName: hq?.name || "All Locations",
    calendarType: "STANDARD",
    year,
    description: "Default Monday–Friday corporate working calendar with standard Indian gazetted holidays.",
    workingDays: ["MON", "TUE", "WED", "THU", "FRI"],
    workStartTime: "09:30",
    workEndTime: "18:30",
    breakMinutes: 60,
    dailyWorkHours: 8,
    isDefault: true,
    holidays: standardIndianHolidays(year),
    status: "ACTIVE",
    createdBy: user?._id || user?.id || null,
    auditLog: [
      {
        action: "CALENDAR_INITIALIZED",
        byName: actorName(user),
        details: `Created default ${year} Standard Calendar`,
      },
    ],
  });
}

function decorateCalendar(cal) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const holidays = [...(cal.holidays || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const activeHolidays = holidays.filter((h) => h.status !== "INACTIVE");
  const upcomingHolidays = activeHolidays.filter((h) => String(h.date) >= todayIso);
  const workingDaysCount = computeWorkingDaysInYear(cal.year, cal.workingDays, holidays);
  return {
    ...cal,
    holidays,
    stats: {
      totalHolidays: activeHolidays.length,
      gazettedCount: activeHolidays.filter((h) => h.type === "GAZETTED").length,
      optionalCount: activeHolidays.filter((h) => h.type !== "GAZETTED").length,
      upcomingHolidaysCount: upcomingHolidays.length,
      workingDaysCount,
    },
  };
}

export async function listCalendars(organizationId, query = {}, user = null) {
  const orgId = toObjectId(organizationId);
  await ensureDefaultCalendar(orgId, user);

  const filter = { organizationId: orgId };
  if (query.status && query.status !== "ALL") filter.status = String(query.status).toUpperCase();
  if (query.calendarType && query.calendarType !== "ALL") filter.calendarType = String(query.calendarType).toUpperCase();
  if (query.year && query.year !== "ALL") filter.year = Number(query.year);
  if (query.locationId && query.locationId !== "ALL") {
    const lid = toObjectId(query.locationId);
    if (lid) filter.locationId = lid;
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { calendarCode: rx }, { locationName: rx }, { description: rx }];
  }

  const [rawItems, allCals, locations] = await Promise.all([
    WorkingCalendar.find(filter).sort({ isDefault: -1, year: -1, createdAt: 1 }).lean(),
    WorkingCalendar.find({ organizationId: orgId }).lean(),
    OrganizationLocation.find({ organizationId: orgId, status: "ACTIVE" })
      .select("_id locationCode name city state")
      .sort({ name: 1 })
      .lean(),
  ]);

  const items = rawItems.map(decorateCalendar);
  const allDecorated = allCals.map(decorateCalendar);
  const coveredLocationIds = new Set(allCals.map((c) => (c.locationId ? String(c.locationId) : "ALL")));
  const totalHolidays = allDecorated.reduce((acc, c) => acc + c.stats.totalHolidays, 0);
  const upcomingHolidays = allDecorated.reduce((acc, c) => acc + c.stats.upcomingHolidaysCount, 0);
  const avgWorkingDays = allDecorated.length
    ? Math.round(allDecorated.reduce((acc, c) => acc + c.stats.workingDaysCount, 0) / allDecorated.length)
    : 250;

  return {
    items,
    locations,
    summary: {
      totalCalendars: allCals.length,
      activeCalendars: allCals.filter((c) => c.status === "ACTIVE").length,
      locationsCovered: coveredLocationIds.size,
      totalHolidays,
      upcomingHolidays,
      workingDays: avgWorkingDays,
    },
  };
}

export async function createCalendar(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  if (!payload?.name || !String(payload.name).trim()) {
    const err = new Error("Calendar name is required");
    err.statusCode = 400;
    throw err;
  }

  const year = Number(payload.year) || new Date().getFullYear();
  let locationId = toObjectId(payload.locationId);
  let locationName = String(payload.locationName || "All Locations").trim();
  if (locationId) {
    const loc = await OrganizationLocation.findOne({ _id: locationId, organizationId: orgId }).lean();
    if (loc) locationName = loc.name;
    else locationId = null;
  }

  const count = await WorkingCalendar.countDocuments({ organizationId: orgId });
  const calendarCode =
    String(payload.calendarCode || "").trim().toUpperCase() ||
    `CAL-${year}-${String(count + 1).padStart(2, "0")}`;

  const initialHolidays = payload.seedStandardHolidays
    ? standardIndianHolidays(year)
    : Array.isArray(payload.holidays)
    ? payload.holidays
    : [];

  if (payload.isDefault) {
    await WorkingCalendar.updateMany({ organizationId: orgId }, { $set: { isDefault: false } });
  }

  const doc = await WorkingCalendar.create({
    organizationId: orgId,
    name: String(payload.name).trim(),
    calendarCode,
    locationId,
    locationName,
    calendarType: payload.calendarType || "STANDARD",
    year,
    description: String(payload.description || "").trim(),
    workingDays:
      Array.isArray(payload.workingDays) && payload.workingDays.length
        ? payload.workingDays
        : ["MON", "TUE", "WED", "THU", "FRI"],
    workStartTime: String(payload.workStartTime || "09:30").trim(),
    workEndTime: String(payload.workEndTime || "18:30").trim(),
    breakMinutes: Number(payload.breakMinutes ?? 60),
    dailyWorkHours: Number(payload.dailyWorkHours ?? 8),
    isDefault: Boolean(payload.isDefault),
    holidays: initialHolidays,
    status: payload.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    createdBy: user?._id || user?.id || null,
    updatedBy: user?._id || user?.id || null,
    auditLog: [
      {
        action: "CALENDAR_CREATED",
        byName: actorName(user),
        details: `Created calendar "${String(payload.name).trim()}" (${year}) with ${initialHolidays.length} holiday(s)`,
      },
    ],
  });

  return decorateCalendar(doc.toObject());
}

export async function updateCalendar(organizationId, calendarId, payload, user) {
  const orgId = toObjectId(organizationId);
  const calId = toObjectId(calendarId);
  if (!calId) {
    const err = new Error("Invalid calendar id");
    err.statusCode = 400;
    throw err;
  }
  const cal = await WorkingCalendar.findOne({ _id: calId, organizationId: orgId });
  if (!cal) {
    const err = new Error("Calendar not found");
    err.statusCode = 404;
    throw err;
  }

  const fields = [
    "name",
    "calendarType",
    "year",
    "description",
    "workingDays",
    "workStartTime",
    "workEndTime",
    "breakMinutes",
    "dailyWorkHours",
    "status",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) cal[f] = payload[f];
  }
  if (payload.locationId !== undefined) {
    const lid = toObjectId(payload.locationId);
    if (lid) {
      const loc = await OrganizationLocation.findOne({ _id: lid, organizationId: orgId }).lean();
      cal.locationId = loc ? loc._id : null;
      cal.locationName = loc ? loc.name : "All Locations";
    } else {
      cal.locationId = null;
      cal.locationName = "All Locations";
    }
  }
  if (payload.isDefault === true) {
    await WorkingCalendar.updateMany({ organizationId: orgId, _id: { $ne: calId } }, { $set: { isDefault: false } });
    cal.isDefault = true;
  } else if (payload.isDefault === false) {
    cal.isDefault = false;
  }

  cal.updatedBy = user?._id || user?.id || null;
  cal.auditLog.unshift({
    action: "CALENDAR_UPDATED",
    byName: actorName(user),
    details: `Updated working schedule & calendar configuration`,
  });
  if (cal.auditLog.length > 50) cal.auditLog = cal.auditLog.slice(0, 50);

  await cal.save();
  return decorateCalendar(cal.toObject());
}

export async function deleteCalendar(organizationId, calendarId) {
  const orgId = toObjectId(organizationId);
  const calId = toObjectId(calendarId);
  if (!calId) {
    const err = new Error("Invalid calendar id");
    err.statusCode = 400;
    throw err;
  }
  const deleted = await WorkingCalendar.findOneAndDelete({ _id: calId, organizationId: orgId }).lean();
  if (!deleted) {
    const err = new Error("Calendar not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(calId) };
}

export async function addHoliday(organizationId, calendarId, payload, user) {
  const orgId = toObjectId(organizationId);
  const calId = toObjectId(calendarId);
  if (!calId) {
    const err = new Error("Invalid calendar id");
    err.statusCode = 400;
    throw err;
  }
  const cal = await WorkingCalendar.findOne({ _id: calId, organizationId: orgId });
  if (!cal) {
    const err = new Error("Calendar not found");
    err.statusCode = 404;
    throw err;
  }

  if (payload?.seedStandard) {
    const existingDates = new Set(cal.holidays.map((h) => h.date));
    const seedList = standardIndianHolidays(cal.year).filter((h) => !existingDates.has(h.date));
    for (const h of seedList) cal.holidays.push(h);
    cal.auditLog.unshift({
      action: "HOLIDAYS_SEEDED",
      byName: actorName(user),
      details: `Added ${seedList.length} standard public holidays for ${cal.year}`,
    });
    await cal.save();
    return decorateCalendar(cal.toObject());
  }

  if (!payload?.date || !payload?.name) {
    const err = new Error("Holiday date (YYYY-MM-DD) and name are required");
    err.statusCode = 400;
    throw err;
  }

  cal.holidays.push({
    date: String(payload.date).slice(0, 10),
    name: String(payload.name).trim(),
    type: payload.type || "GAZETTED",
    repeat: payload.repeat || "YEARLY",
    status: payload.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    notes: String(payload.notes || "").trim(),
  });
  cal.updatedBy = user?._id || user?.id || null;
  cal.auditLog.unshift({
    action: "HOLIDAY_ADDED",
    byName: actorName(user),
    details: `Added holiday "${String(payload.name).trim()}" on ${String(payload.date).slice(0, 10)}`,
  });
  await cal.save();
  return decorateCalendar(cal.toObject());
}

export async function deleteHoliday(organizationId, calendarId, holidayId, user) {
  const orgId = toObjectId(organizationId);
  const calId = toObjectId(calendarId);
  if (!calId || !holidayId) {
    const err = new Error("Calendar ID and Holiday ID are required");
    err.statusCode = 400;
    throw err;
  }
  const cal = await WorkingCalendar.findOne({ _id: calId, organizationId: orgId });
  if (!cal) {
    const err = new Error("Calendar not found");
    err.statusCode = 404;
    throw err;
  }

  const target = cal.holidays.id(holidayId);
  if (!target) {
    const err = new Error("Holiday not found");
    err.statusCode = 404;
    throw err;
  }
  const removedName = target.name;
  cal.holidays.pull(holidayId);
  cal.updatedBy = user?._id || user?.id || null;
  cal.auditLog.unshift({
    action: "HOLIDAY_REMOVED",
    byName: actorName(user),
    details: `Removed holiday "${removedName}"`,
  });
  await cal.save();
  return decorateCalendar(cal.toObject());
}
