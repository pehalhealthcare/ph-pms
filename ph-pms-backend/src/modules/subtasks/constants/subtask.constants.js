export const SUBTASK_STATUS = Object.freeze({
  TO_DO: 'TO_DO',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  BLOCKED: 'BLOCKED',
  ON_HOLD: 'ON_HOLD',
  CANCELLED: 'CANCELLED',
});

export const SUBTASK_STATUS_VALUES =
  Object.values(SUBTASK_STATUS);

export const SUBTASK_PRIORITY = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
});

export const SUBTASK_PRIORITY_VALUES =
  Object.values(SUBTASK_PRIORITY);