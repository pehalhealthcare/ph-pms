export const ORGANIZATION_STATUS = Object.freeze({
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  SUSPENDED: "SUSPENDED",
  ARCHIVED: "ARCHIVED",
});

export const ORGANIZATION_TYPES = Object.freeze([
  "PRIVATE_LIMITED",
  "PUBLIC_LIMITED",
  "PARTNERSHIP",
  "LLP",
  "PROPRIETORSHIP",
  "GOVERNMENT",
  "NON_PROFIT",
  "OTHER",
]);

export const ORGANIZATION_SIDEBAR_THEMES = Object.freeze([
  "LIGHT",
  "DARK",
]);

export const ORGANIZATION_THEME_MODES = Object.freeze([
  "LIGHT",
  "DARK",
  "SYSTEM",
]);

export const ORGANIZATION_TASK_VIEWS = Object.freeze([
  "KANBAN",
  "LIST",
  "TABLE",
]);

export const ORGANIZATION_TIME_FORMATS = Object.freeze([
  "12H",
  "24H",
]);

export const ORGANIZATION_WEEK_DAYS = Object.freeze([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

export const ORGANIZATION_DEFAULTS = Object.freeze({
  COUNTRY: "India",
  TIMEZONE: "Asia/Kolkata",
  CURRENCY: "INR",
  LANGUAGE: "en",
  DATE_FORMAT: "DD MMM YYYY",
  TIME_FORMAT: "12H",
  FIRST_DAY_OF_WEEK: "MONDAY",
  FISCAL_YEAR_START_MONTH: 4,
  WEEK_HOURS: 45,
  HOURS_PER_DAY: 9,
  ITEMS_PER_PAGE: 25,
  TASK_VIEW: "KANBAN",
  THEME_MODE: "LIGHT",
  SIDEBAR_THEME: "DARK",
});