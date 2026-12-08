export const DEPARTMENT_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  ARCHIVED: 'ARCHIVED',
});

export const DEPARTMENT_TYPES = Object.freeze({
  FUNCTIONAL: 'FUNCTIONAL',
  BUSINESS_UNIT: 'BUSINESS_UNIT',
  SUPPORT: 'SUPPORT',
  TECHNICAL: 'TECHNICAL',
  ADMINISTRATIVE: 'ADMINISTRATIVE',
  MARKETING: 'MARKETING',
  OPERATIONS: 'OPERATIONS',
});

/**
 * Standard Initial Departments (BRD Section 4)
 */
export const INITIAL_DEPARTMENTS = Object.freeze([
  { code: 'TECH-APP', name: 'Application Development', type: 'TECHNICAL' },
  { code: 'TECH-PROD', name: 'Product', type: 'TECHNICAL' },
  { code: 'TECH-SERV', name: 'Services', type: 'TECHNICAL' },
  { code: 'TECH-RND', name: 'Research & Development', type: 'TECHNICAL' },
  { code: 'ADMIN-HR', name: 'Human Resources', type: 'ADMINISTRATIVE' },
  { code: 'ADMIN-ACC', name: 'Accounts & Finance', type: 'ADMINISTRATIVE' },
  { code: 'MKT-SALES', name: 'Sales & BDA', type: 'MARKETING' },
  { code: 'MKT-DIG', name: 'Digital Marketing', type: 'MARKETING' },
  { code: 'OPS-MAIN', name: 'Operations & Maintenance', type: 'OPERATIONS' },
]);

export const DEFAULT_DEPARTMENT_ORDER = 0;
