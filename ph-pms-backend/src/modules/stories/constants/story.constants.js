export const STORY_STATUS = Object.freeze({
  BACKLOG: 'BACKLOG',
  PLANNED: 'PLANNED',
  IN_PROGRESS: 'IN_PROGRESS',
  QA: 'QA',
  UAT: 'UAT',
  DONE: 'DONE',
});

export const STORY_STATUS_VALUES =
  Object.values(STORY_STATUS);

export const STORY_PRIORITY = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
});

export const STORY_PRIORITY_VALUES =
  Object.values(STORY_PRIORITY);