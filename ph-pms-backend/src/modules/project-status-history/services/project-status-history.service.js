import mongoose from 'mongoose';

import { ProjectStatusHistory } from '../models/project-status-history.model.js';

import { Organization } from '../../organizations/models/organization.model.js';

import { Project } from '../../projects/models/project.model.js';


const { Types } = mongoose;


/**
 * =========================================================
 * HELPERS
 * =========================================================
 */

const isValidObjectId = (id) => {
  return Types.ObjectId.isValid(id);
};


/**
 * =========================================================
 * ORGANIZATION VALIDATION
 * =========================================================
 */

const ensureOrganizationExists = async (
  organizationId,
  session = null
) => {
  if (!isValidObjectId(organizationId)) {
    const error = new Error(
      'Invalid organization ID.'
    );

    error.statusCode = 400;
    error.code =
      'INVALID_ORGANIZATION_ID';

    throw error;
  }

  let query = Organization.findOne({
    _id: organizationId,
    deletedAt: null,
  }).lean();

  if (session) {
    query = query.session(session);
  }

  const organization =
    await query;

  if (!organization) {
    const error = new Error(
      'Organization not found.'
    );

    error.statusCode = 404;
    error.code =
      'ORGANIZATION_NOT_FOUND';

    throw error;
  }

  return organization;
};


/**
 * =========================================================
 * PROJECT VALIDATION
 * =========================================================
 */

const ensureProjectExists = async ({
  organizationId,
  projectId,
  session = null,
}) => {
  if (!isValidObjectId(projectId)) {
    const error = new Error(
      'Invalid project ID.'
    );

    error.statusCode = 400;
    error.code =
      'INVALID_PROJECT_ID';

    throw error;
  }

  let query = Project.findOne({
    _id: projectId,
    organizationId,
    deletedAt: null,
  }).lean();

  if (session) {
    query = query.session(session);
  }

  const project =
    await query;

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  return project;
};


/**
 * =========================================================
 * CREATE PROJECT STATUS HISTORY
 * =========================================================
 *
 * This function supports both:
 *
 * 1. Normal standalone creation
 * 2. MongoDB transaction/session
 *
 * Status history should normally be created internally
 * from project/workflow services.
 */

export const createProjectStatusHistory =
  async ({
    organizationId,
    projectId,
    previousStatus = null,
    newStatus,
    source = 'SYSTEM',
    action = 'STATUS_CHANGED',
    changedBy = null,
    reason = null,
    changedAt = null,
    session = null,
  }) => {

    /**
     * Validate organization.
     */
    await ensureOrganizationExists(
      organizationId,
      session
    );


    /**
     * Validate project and organization
     * ownership together.
     */
    const project =
      await ensureProjectExists({
        organizationId,
        projectId,
        session,
      });


    /**
     * CREATED action cannot have
     * previous status.
     */
    if (
      action === 'CREATED' &&
      previousStatus !== null &&
      previousStatus !== undefined
    ) {
      const error = new Error(
        'Previous status must be empty for a created project.'
      );

      error.statusCode = 422;
      error.code =
        'INVALID_INITIAL_STATUS_HISTORY';

      throw error;
    }


    /**
     * STATUS_CHANGED requires
     * previous status.
     */
    if (
      action === 'STATUS_CHANGED' &&
      !previousStatus
    ) {
      const error = new Error(
        'Previous status is required for a status change.'
      );

      error.statusCode = 422;
      error.code =
        'PREVIOUS_STATUS_REQUIRED';

      throw error;
    }


    /**
     * Prevent meaningless transition.
     */
    if (
      previousStatus &&
      previousStatus === newStatus
    ) {
      const error = new Error(
        'New status must be different from previous status.'
      );

      error.statusCode = 422;
      error.code =
        'STATUS_NOT_CHANGED';

      throw error;
    }


    /**
     * Find latest history record.
     *
     * This prevents accidental duplicate
     * status-history records.
     */
    let latestHistoryQuery =
      ProjectStatusHistory.findOne({
        organizationId,
        projectId,
      })
        .sort({
          changedAt: -1,
          createdAt: -1,
        })
        .lean();

    if (session) {
      latestHistoryQuery =
        latestHistoryQuery.session(
          session
        );
    }

    const latestHistory =
      await latestHistoryQuery;


    /**
     * Duplicate protection.
     */
    if (
      latestHistory &&
      latestHistory.newStatus ===
        newStatus &&
      latestHistory.previousStatus ===
        previousStatus
    ) {
      return latestHistory;
    }


    /**
     * Prepare history document.
     */
    const historyData = {
      organizationId,

      projectId:
        project._id,

      previousStatus:
        previousStatus || null,

      newStatus,

      source,

      action,

      changedBy:
        changedBy || null,

      reason:
        reason || null,

      changedAt:
        changedAt
          ? new Date(changedAt)
          : new Date(),
    };


    /**
     * Create with session when transaction
     * is active.
     *
     * Mongoose create() expects an array
     * when passing session options.
     */
    const documents =
      await ProjectStatusHistory.create(
        [historyData],
        session
          ? { session }
          : undefined
      );

    const history =
      documents[0];

    return history.toSafeObject();
  };


/**
 * =========================================================
 * LIST PROJECT STATUS HISTORY
 * =========================================================
 */

export const listProjectStatusHistory =
  async ({
    organizationId,
    projectId,
    changedBy,
    previousStatus,
    newStatus,
    source,
    action,
    page = 1,
    limit = 20,
    sortOrder = 'desc',
  }) => {

    /**
     * Organization isolation.
     */
    await ensureOrganizationExists(
      organizationId
    );


    /**
     * If project filter exists,
     * verify project belongs to organization.
     */
    if (projectId) {
      await ensureProjectExists({
        organizationId,
        projectId,
      });
    }


    /**
     * Base filter.
     */
    const filter = {
      organizationId,
    };


    if (projectId) {
      filter.projectId =
        projectId;
    }


    /**
     * Changed-by filter.
     */
    if (changedBy) {
      if (!isValidObjectId(changedBy)) {
        const error = new Error(
          'Invalid changedBy user ID.'
        );

        error.statusCode = 400;
        error.code =
          'INVALID_CHANGED_BY_ID';

        throw error;
      }

      filter.changedBy =
        changedBy;
    }


    /**
     * Status filters.
     */
    if (previousStatus) {
      filter.previousStatus =
        previousStatus;
    }

    if (newStatus) {
      filter.newStatus =
        newStatus;
    }


    /**
     * Source/action filters.
     */
    if (source) {
      filter.source =
        source;
    }

    if (action) {
      filter.action =
        action;
    }


    /**
     * Pagination.
     */
    const safePage =
      Math.max(
        1,
        Number(page) || 1
      );

    const safeLimit =
      Math.min(
        100,
        Math.max(
          1,
          Number(limit) || 20
        )
      );

    const skip =
      (safePage - 1) *
      safeLimit;


    /**
     * Sort.
     */
    const sortDirection =
      sortOrder === 'asc'
        ? 1
        : -1;


    /**
     * Query data + count in parallel.
     */
    const [
      history,
      total,
    ] = await Promise.all([

      ProjectStatusHistory
        .find(filter)

        .populate({
          path: 'projectId',

          select:
            'projectCode projectName status',
        })

        .populate({
          path: 'changedBy',

          select:
            'name email',
        })

        .sort({
          changedAt:
            sortDirection,

          createdAt:
            sortDirection,

          _id:
            sortDirection,
        })

        .skip(skip)

        .limit(safeLimit)

        .lean(),

      ProjectStatusHistory
        .countDocuments(filter),
    ]);


    return {
      data: history,

      pagination: {
        page: safePage,

        limit: safeLimit,

        total,

        totalPages:
          Math.ceil(
            total / safeLimit
          ),

        hasNextPage:
          safePage * safeLimit <
          total,

        hasPreviousPage:
          safePage > 1,
      },
    };
  };


/**
 * =========================================================
 * GET SINGLE HISTORY RECORD
 * =========================================================
 */

export const getProjectStatusHistoryById =
  async ({
    organizationId,
    historyId,
  }) => {

    await ensureOrganizationExists(
      organizationId
    );


    if (
      !isValidObjectId(historyId)
    ) {
      const error = new Error(
        'Invalid project status history ID.'
      );

      error.statusCode = 400;
      error.code =
        'INVALID_STATUS_HISTORY_ID';

      throw error;
    }


    const history =
      await ProjectStatusHistory
        .findOne({
          _id: historyId,
          organizationId,
        })

        .populate({
          path: 'projectId',

          select:
            'projectCode projectName status',
        })

        .populate({
          path: 'changedBy',

          select:
            'name email',
        })

        .lean();


    if (!history) {
      const error = new Error(
        'Project status history record not found.'
      );

      error.statusCode = 404;
      error.code =
        'STATUS_HISTORY_NOT_FOUND';

      throw error;
    }


    return history;
  };


/**
 * =========================================================
 * GET HISTORY FOR SPECIFIC PROJECT
 * =========================================================
 */

export const getProjectHistory =
  async ({
    organizationId,
    projectId,
    page = 1,
    limit = 20,
    sortOrder = 'desc',
  }) => {

    /**
     * First verify project belongs to
     * authenticated organization.
     */
    await ensureProjectExists({
      organizationId,
      projectId,
    });


    return listProjectStatusHistory({
      organizationId,

      projectId,

      page,

      limit,

      sortOrder,
    });
  };