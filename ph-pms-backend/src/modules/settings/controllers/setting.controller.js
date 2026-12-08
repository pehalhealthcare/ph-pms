import * as service from "../services/setting.service.js";
import { ok, created } from "../../../utils/api-response.js";

export const getGeneral = async (req, res) => ok(res, await service.getGeneralSettings(req.user));
export const updateGeneral = async (req, res) => ok(res, await service.updateGeneralSettings(req.body, req.user), "Settings saved.");
export const runBackup = async (req, res) => ok(res, await service.triggerBackup(req.user), "Backup completed.");
export const resetGeneral = async (req, res) => ok(res, await service.resetGeneralSettings(req.user), "Settings reset to defaults.");

export const listWorkflows = async (req, res) => ok(res, await service.listWorkflows(req.user, req.query));
export const createWorkflow = async (req, res) => created(res, await service.createWorkflow(req.body, req.user), "Workflow created.");
export const updateWorkflow = async (req, res) => ok(res, await service.updateWorkflow(req.params.id, req.body, req.user), "Workflow updated.");
export const deleteWorkflow = async (req, res) => ok(res, await service.deleteWorkflow(req.params.id, req.user), "Workflow deleted.");

export const listMasterData = async (req, res) => ok(res, await service.listMasterData(req.user, req.query));
export const createMasterData = async (req, res) => created(res, await service.createMasterData(req.body, req.user), "Master data created.");
export const updateMasterData = async (req, res) => ok(res, await service.updateMasterData(req.params.id, req.body, req.user), "Master data updated.");
export const deleteMasterData = async (req, res) => ok(res, await service.deleteMasterData(req.params.id, req.user), "Master data deleted.");

export const health = async (req, res) => ok(res, await service.getSystemHealth(req.user));

export const listFlags = async (req, res) => ok(res, await service.listFeatureFlags(req.user, req.query));
export const createFlag = async (req, res) => created(res, await service.createFeatureFlag(req.body, req.user), "Feature flag created.");
export const updateFlag = async (req, res) => ok(res, await service.updateFeatureFlag(req.params.id, req.body, req.user), "Feature flag updated.");
export const deleteFlag = async (req, res) => ok(res, await service.deleteFeatureFlag(req.params.id, req.user), "Feature flag deleted.");
