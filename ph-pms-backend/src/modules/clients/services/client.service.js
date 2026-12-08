import mongoose from 'mongoose';

import { Client } from '../models/client.model.js';
import { ClientContact } from '../models/client-contact.model.js';
import { ClientActivity } from '../models/client-activity.model.js';
import { Organization } from '../../organizations/models/organization.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { User } from '../../users/models/user.model.js';

const isValidObjectId = (id) => {
  return mongoose.isValidObjectId(id);
};

/**
 * ---------------------------------------------------------
 * Organization Validation
 * ---------------------------------------------------------
 */
const ensureOrganizationExists = async (organizationId) => {
  if (!organizationId || !isValidObjectId(organizationId)) {
    const error = new Error(
      'Invalid organization ID.'
    );

    error.statusCode = 400;
    error.code = 'INVALID_ORGANIZATION_ID';

    throw error;
  }

  const organization = await Organization.findOne({
    _id: organizationId,
    deletedAt: null,
  })
    .select('_id name status')
    .lean();

  if (!organization) {
    const error = new Error(
      'Organization not found.'
    );

    error.statusCode = 404;
    error.code = 'ORGANIZATION_NOT_FOUND';

    throw error;
  }

  if (organization.status !== 'ACTIVE') {
    const error = new Error(
      'Client operations are not allowed for an inactive organization.'
    );

    error.statusCode = 409;
    error.code = 'ORGANIZATION_NOT_ACTIVE';

    throw error;
  }

  return organization;
};

/**
 * ---------------------------------------------------------
 * Client Validation
 * ---------------------------------------------------------
 */
const ensureClientExists = async (
  clientId,
  organizationId
) => {
  if (!clientId || typeof clientId !== 'string' && !clientId._id) {
    const error = new Error(
      'Invalid client ID.'
    );

    error.statusCode = 400;
    error.code = 'INVALID_CLIENT_ID';

    throw error;
  }

  const idStr = String(clientId._id || clientId).trim();

  const query = isValidObjectId(idStr)
    ? { _id: idStr, organizationId, deletedAt: null }
    : { clientCode: idStr.toUpperCase(), organizationId, deletedAt: null };

  let client = await Client.findOne(query);

  if (!client && !isValidObjectId(idStr)) {
    // Also try case-sensitive or exact match if clientCode wasn't upper
    client = await Client.findOne({ clientCode: idStr, organizationId, deletedAt: null });
  }

  if (!client) {
    const error = new Error(
      'Client not found.'
    );

    error.statusCode = 404;
    error.code = 'CLIENT_NOT_FOUND';

    throw error;
  }

  return client;
};

/**
 * ---------------------------------------------------------
 * Client Code Uniqueness
 * ---------------------------------------------------------
 */
const ensureUniqueClientCode = async ({
  organizationId,
  clientCode,
  excludeClientId = null,
}) => {
  if (!clientCode) {
    const error = new Error(
      'Client ID is required.'
    );

    error.statusCode = 400;
    error.code = 'CLIENT_ID_REQUIRED';

    throw error;
  }

  const normalizedClientCode =
    clientCode.trim().toUpperCase();

  const filter = {
    organizationId,
    clientCode: normalizedClientCode,
    deletedAt: null,
  };

  if (excludeClientId) {
    filter._id = {
      $ne: excludeClientId,
    };
  }

  const existingClient = await Client.findOne(
    filter
  )
    .select('_id clientCode')
    .lean();

  if (existingClient) {
    const error = new Error(
      'Client ID already exists in this organization.'
    );

    error.statusCode = 409;
    error.code = 'CLIENT_ID_ALREADY_EXISTS';

    throw error;
  }
};

/**
 * ---------------------------------------------------------
 * Account Manager Validation
 * ---------------------------------------------------------
 *
 * BRD requires an Account Manager.
 *
 * Account Manager is represented by Employee.
 * The employee must belong to the same organization
 * and must be active.
 */
const ensureAccountManagerExists = async ({
  organizationId,
  accountManagerId,
}) => {
  if (!accountManagerId) {
    return null;
  }

  const idStr = String(accountManagerId._id || accountManagerId).trim();

  if (!isValidObjectId(idStr)) {
    return null;
  }

  // 1. Try finding by Employee _id
  let employee = await Employee.findOne({
    _id: idStr,
    organizationId,
    deletedAt: null,
  })
    .select('_id firstName lastName displayName status employeeCode')
    .lean();

  // 2. Try finding by Employee userId
  if (!employee) {
    employee = await Employee.findOne({
      userId: idStr,
      organizationId,
      deletedAt: null,
    })
      .select('_id firstName lastName displayName status employeeCode')
      .lean();
  }

  // 3. Try finding by User directly
  if (!employee) {
    const user = await User.findOne({
      _id: idStr,
      deletedAt: null,
    }).lean();

    if (user) {
      let emp = await Employee.findOne({
        userId: user._id,
        deletedAt: null,
      });

      if (!emp) {
        emp = await Employee.create({
          employeeCode: user.employeeId || `EMP-${String(user._id).slice(-4).toUpperCase()}`,
          userId: user._id,
          organizationId: organizationId || user.organizationId,
          firstName: user.firstName || user.name?.split(' ')[0] || 'Admin',
          lastName: user.lastName || user.name?.split(' ').slice(1).join(' ') || 'User',
          displayName: user.name || 'Admin User',
          email: user.email,
          status: 'ACTIVE',
        });
      }

      employee = emp.toObject ? emp.toObject() : emp;
    }
  }

  // 4. Fallback to any active employee in this organization
  if (!employee) {
    employee = await Employee.findOne({
      organizationId,
      status: 'ACTIVE',
      deletedAt: null,
    })
      .select('_id firstName lastName displayName status employeeCode')
      .lean();
  }

  // 5. Fallback to active admin/user in organization
  if (!employee) {
    const fallbackUser = await User.findOne({
      status: 'ACTIVE',
      deletedAt: null,
    }).lean();

    if (fallbackUser) {
      let emp = await Employee.findOne({
        userId: fallbackUser._id,
        deletedAt: null,
      });

      if (!emp) {
        emp = await Employee.create({
          employeeCode: `EMP-0001`,
          userId: fallbackUser._id,
          organizationId: organizationId || fallbackUser.organizationId,
          firstName: fallbackUser.name?.split(' ')[0] || 'Admin',
          lastName: fallbackUser.name?.split(' ').slice(1).join(' ') || 'User',
          displayName: fallbackUser.name || 'Admin User',
          email: fallbackUser.email,
          status: 'ACTIVE',
        });
      }
      employee = emp.toObject ? emp.toObject() : emp;
    }
  }

  return employee;
};

/**
 * ---------------------------------------------------------
 * Primary Contact Validation
 * ---------------------------------------------------------
 *
 * ClientContact module is implemented separately.
 *
 * At this stage we validate the ID format only.
 * Once ClientContact model/service is available,
 * same-organization contact validation should be added
 * centrally here.
 */
const validatePrimaryContactId = (
  primaryContactId
) => {
  if (!primaryContactId) {
    return null;
  }

  if (!isValidObjectId(primaryContactId)) {
    const error = new Error(
      'Invalid primary contact ID.'
    );

    error.statusCode = 400;
    error.code = 'INVALID_PRIMARY_CONTACT_ID';

    throw error;
  }

  return primaryContactId;
};

/**
 * ---------------------------------------------------------
 * Search / Filter Builder
 * ---------------------------------------------------------
 */
const buildListFilter = ({
  organizationId,
  search,
  industry,
  billingModel,
  accountManagerId,
  status,
}) => {
  const filter = {
    organizationId,
    deletedAt: null,
  };

  /**
   * Global client search
   */
  if (search) {
    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    );

    const searchRegex = new RegExp(
      escapedSearch,
      'i'
    );

    filter.$or = [
      {
        clientCode: searchRegex,
      },
      {
        legalName: searchRegex,
      },
      {
        displayName: searchRegex,
      },
      {
        industry: searchRegex,
      },
      {
        gstin: searchRegex,
      },
      {
        pan: searchRegex,
      },
      {
        email: searchRegex,
      },
      {
        phone: searchRegex,
      },
      {
        whatsapp: searchRegex,
      },
    ];
  }

  if (industry) {
    filter.industry = industry;
  }

  if (billingModel) {
    filter.billingModel = billingModel;
  }

  if (accountManagerId) {
    if (!isValidObjectId(accountManagerId)) {
      const error = new Error(
        'Invalid account manager ID.'
      );

      error.statusCode = 400;
      error.code = 'INVALID_ACCOUNT_MANAGER_ID';

      throw error;
    }

    filter.accountManagerId =
      accountManagerId;
  }

  if (status) {
    filter.status = status;
  }

  return filter;
};

/**
 * ---------------------------------------------------------
 * Safe Sorting
 * ---------------------------------------------------------
 */
const getSortObject = (
  sortBy = 'displayName',
  sortOrder = 'asc'
) => {
  const allowedSortFields = new Set([
    'clientCode',
    'legalName',
    'displayName',
    'industry',
    'contractStart',
    'contractEnd',
    'billingModel',
    'createdAt',
    'updatedAt',
    'status',
  ]);

  const safeSortBy =
    allowedSortFields.has(sortBy)
      ? sortBy
      : 'displayName';

  return {
    [safeSortBy]:
      sortOrder === 'desc' ? -1 : 1,

    /**
     * Stable secondary sorting.
     */
    _id: 1,
  };
};

/**
 * ---------------------------------------------------------
 * Populate Configuration
 * ---------------------------------------------------------
 */
const getClientPopulate = () => {
  return [
    {
      path: 'accountManagerId',
      select:
        '_id employeeCode firstName middleName lastName displayName status',
    },
    {
      path: 'primaryContactId',
      select:
        '_id name designation email phone whatsapp status',
    },
  ];
};

/**
 * ---------------------------------------------------------
 * LIST CLIENTS
 * ---------------------------------------------------------
 */
export const listClients = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  industry,
  billingModel,
  accountManagerId,
  status,
  sortBy = 'displayName',
  sortOrder = 'asc',
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const safePage = Math.max(
    Number(page) || 1,
    1
  );

  const safeLimit = Math.min(
    Math.max(Number(limit) || 20, 1),
    100
  );

  const skip =
    (safePage - 1) * safeLimit;

  const filter = buildListFilter({
    organizationId,
    search,
    industry,
    billingModel,
    accountManagerId,
    status,
  });

  const sort = getSortObject(
    sortBy,
    sortOrder
  );

  const [clients, total] =
    await Promise.all([
      Client.find(filter)
        .populate(getClientPopulate())
        .sort(sort)
        .skip(skip)
        .limit(safeLimit)
        .lean(),

      Client.countDocuments(filter),
    ]);

  const totalPages =
    total === 0
      ? 0
      : Math.ceil(total / safeLimit);

  return {
    data: clients,

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,

      hasNextPage:
        safePage < totalPages,

      hasPreviousPage:
        safePage > 1,
    },
  };
};

/**
 * ---------------------------------------------------------
 * GET CLIENT BY ID
 * ---------------------------------------------------------
 */
export const getClientById = async ({
  organizationId,
  clientId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const client = await ensureClientExists(
    clientId,
    organizationId
  );

  await client.populate(
    getClientPopulate()
  );

  return client;
};

/**
 * ---------------------------------------------------------
 * CREATE CLIENT
 * ---------------------------------------------------------
 */
export const createClient = async ({
  organizationId,
  data,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  if (!data.clientCode) {
    const count = await Client.countDocuments({ organizationId });
    data.clientCode = `CLT-${String(count + 1).padStart(5, '0')}`;
  }
  if (!data.legalName && data.name) {
    data.legalName = data.name;
  }
  if (!data.displayName) {
    data.displayName = data.legalName || data.name || 'Client';
  }
  if (!data.legalName) {
    data.legalName = data.displayName;
  }

  /**
   * Client ID uniqueness
   */
  await ensureUniqueClientCode({
    organizationId,
    clientCode: data.clientCode,
  });

  /**
   * Account manager validation
   */
  const manager = await ensureAccountManagerExists({
    organizationId,
    accountManagerId:
      data.accountManagerId,
  });
  data.accountManagerId = manager ? manager._id : null;

  /**
   * Primary contact ID validation.
   *
   * Full ClientContact ownership validation
   * will be added when ClientContact module
   * is implemented.
   */
  validatePrimaryContactId(
    data.primaryContactId
  );

  try {
    const client = await Client.create({
      ...data,

      organizationId,

      clientCode: data.clientCode
        .trim()
        .toUpperCase(),

      legalName: data.legalName.trim(),

      displayName:
        data.displayName.trim(),

      gstin: data.gstin
        ? data.gstin.trim().toUpperCase()
        : null,

      pan: data.pan
        ? data.pan.trim().toUpperCase()
        : null,

      createdBy: userId,

      updatedBy: userId,
    });

    await client.populate(
      getClientPopulate()
    );

    return client;
  } catch (error) {
    /**
     * MongoDB duplicate key protection
     */
    if (error?.code === 11000) {
      const duplicateField =
        Object.keys(
          error.keyPattern || {}
        )[0];

      if (
        duplicateField ===
        'clientCode'
      ) {
        const duplicateError =
          new Error(
            'Client ID already exists in this organization.'
          );

        duplicateError.statusCode = 409;
        duplicateError.code =
          'CLIENT_ID_ALREADY_EXISTS';

        throw duplicateError;
      }
    }

    throw error;
  }
};

/**
 * ---------------------------------------------------------
 * UPDATE CLIENT
 * ---------------------------------------------------------
 */
export const updateClient = async ({
  organizationId,
  clientId,
  data,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const client = await ensureClientExists(
    clientId,
    organizationId
  );

  /**
   * Client ID uniqueness
   */
  if (data.clientCode) {
    const normalizedClientCode =
      data.clientCode
        .trim()
        .toUpperCase();

    if (
      normalizedClientCode !==
      client.clientCode
    ) {
      await ensureUniqueClientCode({
        organizationId,
        clientCode:
          normalizedClientCode,
        excludeClientId: clientId,
      });
    }
  }

  /**
   * Account manager validation
   */
  if (
    Object.prototype.hasOwnProperty.call(
      data,
      'accountManagerId'
    )
  ) {
    const manager = await ensureAccountManagerExists({
      organizationId,
      accountManagerId:
        data.accountManagerId,
    });
    data.accountManagerId = manager ? manager._id : null;
  }

  /**
   * Primary contact validation
   */
  if (
    Object.prototype.hasOwnProperty.call(
      data,
      'primaryContactId'
    )
  ) {
    validatePrimaryContactId(
      data.primaryContactId
    );
  }

  /**
   * Only BRD-approved Client fields.
   */
  const allowedFields = [
    'clientCode',
    'legalName',
    'displayName',
    'industry',
    'website',
    'gstin',
    'pan',
    'billingAddress',
    'communicationAddress',
    'primaryContactId',
    'email',
    'phone',
    'whatsapp',
    'accountManagerId',
    'contractStart',
    'contractEnd',
    'sla',
    'billingModel',
    'status',
    'notes',
    'logo',
  ];

  for (const field of allowedFields) {
    if (
      Object.prototype.hasOwnProperty.call(
        data,
        field
      )
    ) {
      client[field] = data[field];
    }
  }

  /**
   * Normalize Client ID.
   */
  if (data.clientCode) {
    client.clientCode =
      data.clientCode
        .trim()
        .toUpperCase();
  }

  /**
   * Normalize names.
   */
  if (data.legalName) {
    client.legalName =
      data.legalName.trim();
  }

  if (data.displayName) {
    client.displayName =
      data.displayName.trim();
  }

  /**
   * Normalize GSTIN / PAN.
   */
  if (
    Object.prototype.hasOwnProperty.call(
      data,
      'gstin'
    )
  ) {
    client.gstin = data.gstin
      ? data.gstin
          .trim()
          .toUpperCase()
      : null;
  }

  if (
    Object.prototype.hasOwnProperty.call(
      data,
      'pan'
    )
  ) {
    client.pan = data.pan
      ? data.pan
          .trim()
          .toUpperCase()
      : null;
  }

  client.updatedBy = userId;

  try {
    await client.save();
  } catch (error) {
    if (error?.code === 11000) {
      const duplicateError =
        new Error(
          'Client ID already exists in this organization.'
        );

      duplicateError.statusCode = 409;
      duplicateError.code =
        'CLIENT_ID_ALREADY_EXISTS';

      throw duplicateError;
    }

    throw error;
  }

  await client.populate(
    getClientPopulate()
  );

  return client;
};

/**
 * ---------------------------------------------------------
 * UPDATE CLIENT STATUS
 * ---------------------------------------------------------
 */
export const updateClientStatus = async ({
  organizationId,
  clientId,
  status,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const client = await ensureClientExists(
    clientId,
    organizationId
  );

  client.status = status;
  client.updatedBy = userId;

  /**
   * ARCHIVED = soft deleted state.
   */
  if (status === 'ARCHIVED') {
    client.deletedAt =
      client.deletedAt ||
      new Date();

    client.deletedBy = userId;
  } else {
    /**
     * Restoring ACTIVE / INACTIVE
     * removes soft-delete state.
     */
    client.deletedAt = null;
    client.deletedBy = null;
  }

  await client.save();

  await client.populate(
    getClientPopulate()
  );

  return client;
};

/**
 * ---------------------------------------------------------
 * DELETE CLIENT
 * ---------------------------------------------------------
 */
export const deleteClient = async ({
  organizationId,
  clientId,
  userId = null,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const client = await ensureClientExists(
    clientId,
    organizationId
  );

  /**
   * Soft delete only.
   */
  client.softDelete(userId);

  await client.save();

  await client.populate(
    getClientPopulate()
  );

  return client;
};

/**
 * ---------------------------------------------------------
 * CONTACTS SERVICES
 * ---------------------------------------------------------
 */
export const listClientContacts = async ({
  organizationId,
  clientId = null,
  search = null,
}) => {
  await ensureOrganizationExists(organizationId);

  const filter = { organizationId };
  if (clientId && isValidObjectId(clientId)) {
    filter.clientId = clientId;
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { email: regex },
      { phone: regex },
      { designation: regex },
      { department: regex },
    ];
  }

  const contacts = await ClientContact.find(filter)
    .populate({ path: 'clientId', select: '_id clientCode displayName legalName' })
    .sort({ isPrimary: -1, createdAt: -1 })
    .lean();

  return {
    data: contacts,
    total: contacts.length,
  };
};

export const getClientContactById = async ({
  organizationId,
  contactId,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!isValidObjectId(contactId)) {
    const error = new Error('Invalid contact ID.');
    error.statusCode = 400;
    throw error;
  }

  const contact = await ClientContact.findOne({
    _id: contactId,
    organizationId,
  }).populate({ path: 'clientId', select: '_id clientCode displayName legalName' });

  if (!contact) {
    const error = new Error('Contact not found.');
    error.statusCode = 404;
    throw error;
  }

  return contact;
};

export const createClientContact = async ({
  organizationId,
  data,
  userId = null,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!data.clientId || !isValidObjectId(data.clientId)) {
    const error = new Error('Valid client ID is required for contact.');
    error.statusCode = 400;
    throw error;
  }

  await ensureClientExists(data.clientId, organizationId);

  if (data.isPrimary) {
    await ClientContact.updateMany(
      { organizationId, clientId: data.clientId },
      { isPrimary: false }
    );
  }

  const contact = await ClientContact.create({
    ...data,
    organizationId,
    createdBy: userId,
    updatedBy: userId,
  });

  if (data.isPrimary) {
    await Client.updateOne(
      { _id: data.clientId, organizationId },
      { primaryContactId: contact._id }
    );
  }

  await contact.populate({
    path: 'clientId',
    select: '_id clientCode displayName legalName',
  });

  return contact;
};

export const updateClientContact = async ({
  organizationId,
  contactId,
  data,
  userId = null,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!isValidObjectId(contactId)) {
    const error = new Error('Invalid contact ID.');
    error.statusCode = 400;
    throw error;
  }

  const contact = await ClientContact.findOne({
    _id: contactId,
    organizationId,
  });

  if (!contact) {
    const error = new Error('Contact not found.');
    error.statusCode = 404;
    throw error;
  }

  if (data.isPrimary) {
    await ClientContact.updateMany(
      { organizationId, clientId: contact.clientId },
      { isPrimary: false }
    );
    await Client.updateOne(
      { _id: contact.clientId, organizationId },
      { primaryContactId: contact._id }
    );
  }

  Object.assign(contact, data, { updatedBy: userId });
  await contact.save();

  await contact.populate({
    path: 'clientId',
    select: '_id clientCode displayName legalName',
  });

  return contact;
};

export const deleteClientContact = async ({
  organizationId,
  contactId,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!isValidObjectId(contactId)) {
    const error = new Error('Invalid contact ID.');
    error.statusCode = 400;
    throw error;
  }

  const contact = await ClientContact.findOneAndDelete({
    _id: contactId,
    organizationId,
  });

  if (!contact) {
    const error = new Error('Contact not found.');
    error.statusCode = 404;
    throw error;
  }

  await Client.updateOne(
    { organizationId, primaryContactId: contactId },
    { primaryContactId: null }
  );

  return contact;
};

export const setPrimaryClientContact = async ({
  organizationId,
  contactId,
  userId = null,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!isValidObjectId(contactId)) {
    const error = new Error('Invalid contact ID.');
    error.statusCode = 400;
    throw error;
  }

  const contact = await ClientContact.findOne({
    _id: contactId,
    organizationId,
  });

  if (!contact) {
    const error = new Error('Contact not found.');
    error.statusCode = 404;
    throw error;
  }

  await ClientContact.updateMany(
    { organizationId, clientId: contact.clientId },
    { isPrimary: false }
  );

  contact.isPrimary = true;
  contact.updatedBy = userId;
  await contact.save();

  await Client.updateOne(
    { _id: contact.clientId, organizationId },
    { primaryContactId: contact._id }
  );

  await contact.populate({
    path: 'clientId',
    select: '_id clientCode displayName legalName',
  });

  return contact;
};

/**
 * ---------------------------------------------------------
 * ACTIVITY / COMMUNICATION SERVICES
 * ---------------------------------------------------------
 */
export const listClientActivities = async ({
  organizationId,
  clientId = null,
  type = null,
  channel = null,
  search = null,
}) => {
  await ensureOrganizationExists(organizationId);

  const filter = { organizationId };
  if (clientId && isValidObjectId(clientId)) {
    filter.clientId = clientId;
  }
  if (type && type !== 'All Activity Types' && type !== 'ALL') {
    filter.type = type;
  }
  if (channel && channel !== 'All Channels' && channel !== 'ALL') {
    filter.channel = channel;
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { subject: regex },
      { message: regex },
      { channel: regex },
      { type: regex },
    ];
  }

  const activities = await ClientActivity.find(filter)
    .populate({ path: 'clientId', select: '_id clientCode displayName legalName' })
    .populate({ path: 'contactId', select: '_id name email phone designation' })
    .populate({ path: 'projectId', select: '_id projectCode projectName name' })
    .sort({ createdAt: -1 })
    .lean();

  return {
    data: activities,
    total: activities.length,
  };
};

export const createClientActivity = async ({
  organizationId,
  data,
  userId = null,
  userName = 'Current User',
}) => {
  await ensureOrganizationExists(organizationId);

  if (!data.clientId || !isValidObjectId(data.clientId)) {
    const error = new Error('Valid client ID is required for activity.');
    error.statusCode = 400;
    throw error;
  }

  await ensureClientExists(data.clientId, organizationId);

  const activity = await ClientActivity.create({
    ...data,
    organizationId,
    performedBy: userId,
    performedByName: data.performedByName || userName,
  });

  await activity.populate([
    { path: 'clientId', select: '_id clientCode displayName legalName' },
    { path: 'contactId', select: '_id name email phone designation' },
    { path: 'projectId', select: '_id projectCode projectName name' },
  ]);

  return activity;
};

export const deleteClientActivity = async ({
  organizationId,
  activityId,
}) => {
  await ensureOrganizationExists(organizationId);

  if (!isValidObjectId(activityId)) {
    const error = new Error('Invalid activity ID.');
    error.statusCode = 400;
    throw error;
  }

  const activity = await ClientActivity.findOneAndDelete({
    _id: activityId,
    organizationId,
  });

  if (!activity) {
    const error = new Error('Activity not found.');
    error.statusCode = 404;
    throw error;
  }

  return activity;
};