import * as svc from "../services/orgWorkspace.service.js";

function orgIdOf(req) {
  return req.organizationId || req.user?.organizationId;
}

/* ================= ORG-004: LOCATIONS ================= */
export async function listLocations(req, res) {
  const data = await svc.listLocations(orgIdOf(req), req.query, req.user);
  res.json({ success: true, data });
}

export async function createLocation(req, res) {
  const data = await svc.createLocation(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Location created", data });
}

export async function updateLocation(req, res) {
  const data = await svc.updateLocation(orgIdOf(req), req.params.locationId, req.body, req.user);
  res.json({ success: true, message: "Location updated", data });
}

export async function bulkStatusLocations(req, res) {
  const data = await svc.bulkUpdateLocationStatus(
    orgIdOf(req),
    req.body?.ids,
    req.body?.status,
    req.user
  );
  res.json({ success: true, message: "Locations updated", data });
}

export async function deleteLocation(req, res) {
  const data = await svc.deleteLocation(orgIdOf(req), req.params.locationId);
  res.json({ success: true, message: "Location deleted", data });
}

/* ================= ORG-005: CALENDARS ================= */
export async function listCalendars(req, res) {
  const data = await svc.listCalendars(orgIdOf(req), req.query, req.user);
  res.json({ success: true, data });
}

export async function createCalendar(req, res) {
  const data = await svc.createCalendar(orgIdOf(req), req.body, req.user);
  res.status(201).json({ success: true, message: "Working calendar created", data });
}

export async function updateCalendar(req, res) {
  const data = await svc.updateCalendar(orgIdOf(req), req.params.calendarId, req.body, req.user);
  res.json({ success: true, message: "Working calendar updated", data });
}

export async function deleteCalendar(req, res) {
  const data = await svc.deleteCalendar(orgIdOf(req), req.params.calendarId);
  res.json({ success: true, message: "Working calendar deleted", data });
}

export async function addHoliday(req, res) {
  const data = await svc.addHoliday(orgIdOf(req), req.params.calendarId, req.body, req.user);
  res.status(201).json({ success: true, message: "Holiday saved", data });
}

export async function deleteHoliday(req, res) {
  const data = await svc.deleteHoliday(
    orgIdOf(req),
    req.params.calendarId,
    req.params.holidayId,
    req.user
  );
  res.json({ success: true, message: "Holiday removed", data });
}
