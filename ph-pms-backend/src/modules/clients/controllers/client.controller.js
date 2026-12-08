import {
  listClients,
  getClientById,
  createClient,
  updateClient,
  updateClientStatus,
  deleteClient,
  listClientContacts,
  getClientContactById,
  createClientContact,
  updateClientContact,
  deleteClientContact,
  setPrimaryClientContact,
  listClientActivities,
  createClientActivity,
  deleteClientActivity,
} from '../services/client.service.js';

/**
 * GET /clients
 */
export const getClients = async (req, res, next) => {
  try {
    const query = {
      organizationId: req.query.organizationId || req.user?.organizationId,
      ...req.query,
    };
    const result = await listClients(query);

    return res.status(200).json({
      success: true,
      message: 'Clients fetched successfully.',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /clients/:id
 */
export const getClient = async (req, res, next) => {
  try {
    const organizationId =
      req.query.organizationId ||
      req.user?.organizationId;
    const { id } = req.params;

    const client = await getClientById({
      organizationId,
      clientId: id,
    });

    return res.status(200).json({
      success: true,
      message: 'Client fetched successfully.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /clients
 */
export const create = async (req, res, next) => {
  try {
    const organizationId =
      req.body.organizationId ||
      req.user?.organizationId;

    const client = await createClient({
      organizationId,
      data: req.body,
      userId: req.user?.id || null,
    });

    return res.status(201).json({
      success: true,
      message: 'Client created successfully.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /clients/:id
 */
export const update = async (req, res, next) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.query?.organizationId ||
      req.user?.organizationId;

    const client = await updateClient({
      organizationId,
      clientId: req.params.id,
      data: req.body,
      userId: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Client updated successfully.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /clients/:id/status
 */
export const updateStatus = async (req, res, next) => {
  try {
    const organizationId =
      req.body?.organizationId ||
      req.query?.organizationId ||
      req.user?.organizationId;

    const client = await updateClientStatus({
      organizationId,
      clientId: req.params.id,
      status: req.body.status,
      userId: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Client status updated successfully.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /clients/:id
 */
export const remove = async (req, res, next) => {
  try {
    const organizationId =
      req.query?.organizationId ||
      req.body?.organizationId ||
      req.user?.organizationId;

    const client = await deleteClient({
      organizationId,
      clientId: req.params.id,
      userId: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Client deleted successfully.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * CONTACT CONTROLLERS
 * ---------------------------------------------------------
 */
export const getContacts = async (req, res, next) => {
  try {
    const organizationId = req.query.organizationId || req.user?.organizationId;
    const { clientId, search } = req.query;

    const result = await listClientContacts({
      organizationId,
      clientId: clientId || req.params.id,
      search,
    });

    return res.status(200).json({
      success: true,
      message: 'Contacts fetched successfully.',
      data: result.data,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
};

export const getContact = async (req, res, next) => {
  try {
    const organizationId = req.query.organizationId || req.user?.organizationId;
    const contact = await getClientContactById({
      organizationId,
      contactId: req.params.contactId || req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Contact fetched successfully.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

export const createContact = async (req, res, next) => {
  try {
    const organizationId = req.body.organizationId || req.user?.organizationId;
    const clientId = req.body.clientId || req.params.id;

    const contact = await createClientContact({
      organizationId,
      data: { ...req.body, clientId },
      userId: req.user?.id || null,
    });

    return res.status(201).json({
      success: true,
      message: 'Contact created successfully.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

export const updateContact = async (req, res, next) => {
  try {
    const organizationId = req.body?.organizationId || req.user?.organizationId;
    const contact = await updateClientContact({
      organizationId,
      contactId: req.params.contactId || req.params.id,
      data: req.body,
      userId: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Contact updated successfully.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

export const removeContact = async (req, res, next) => {
  try {
    const organizationId = req.query?.organizationId || req.user?.organizationId;
    const contact = await deleteClientContact({
      organizationId,
      contactId: req.params.contactId || req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Contact deleted successfully.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

export const setPrimaryContact = async (req, res, next) => {
  try {
    const organizationId = req.body?.organizationId || req.user?.organizationId;
    const contact = await setPrimaryClientContact({
      organizationId,
      contactId: req.params.contactId || req.params.id,
      userId: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Primary contact updated successfully.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * ACTIVITY CONTROLLERS
 * ---------------------------------------------------------
 */
export const getActivities = async (req, res, next) => {
  try {
    const organizationId = req.query.organizationId || req.user?.organizationId;
    const { clientId, type, channel, search } = req.query;

    const result = await listClientActivities({
      organizationId,
      clientId: clientId || req.params.id,
      type,
      channel,
      search,
    });

    return res.status(200).json({
      success: true,
      message: 'Activities fetched successfully.',
      data: result.data,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
};

export const createActivity = async (req, res, next) => {
  try {
    const organizationId = req.body.organizationId || req.user?.organizationId;
    const activity = await createClientActivity({
      organizationId,
      data: req.body,
      userId: req.user?.id || null,
      userName: req.user?.name || req.body?.performedByName || 'Current User',
    });

    return res.status(201).json({
      success: true,
      message: 'Activity logged successfully.',
      data: activity,
    });
  } catch (error) {
    next(error);
  }
};

export const removeActivity = async (req, res, next) => {
  try {
    const organizationId = req.query?.organizationId || req.user?.organizationId;
    const activity = await deleteClientActivity({
      organizationId,
      activityId: req.params.activityId || req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Activity deleted successfully.',
      data: activity,
    });
  } catch (error) {
    next(error);
  }
};
