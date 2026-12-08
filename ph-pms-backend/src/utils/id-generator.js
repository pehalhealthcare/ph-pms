/**
 * PehalHealthcare Project Management System (PH-PMS)
 * Standard Entity Code Generator (BRD Section 10)
 *
 * Convention:
 * Project: PHT-[YEAR]-[TYPE]-[SEQUENCE] (e.g. PHT-2026-AICMS-001)
 * Task: <projectCode>-TSK-<SEQUENCE>   (e.g. PHT-2026-AICMS-001-TSK-00234)
 * Bug: <projectCode>-BUG-<SEQUENCE>    (e.g. PHT-2026-AICMS-001-BUG-0014)
 * CR: <projectCode>-CR-<SEQUENCE>      (e.g. PHT-2026-AICMS-001-CR-003)
 * Release: <projectCode>-REL-<VERSION> (e.g. PHT-2026-AICMS-001-REL-1.3.0)
 */

export function generateProjectCode({
  year = new Date().getFullYear(),
  type = 'GEN',
  sequence = 1,
} = {}) {
  const cleanType = String(type).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'GEN';
  const cleanSeq = String(sequence).padStart(3, '0');
  return `PHT-${year}-${cleanType}-${cleanSeq}`;
}

export function generateEntityId({
  projectCode,
  entityType = 'TSK',
  sequence = 1,
  version = null,
} = {}) {
  const prefix = projectCode ? String(projectCode).trim().toUpperCase() : `PHT-${new Date().getFullYear()}-GEN-001`;
  const type = String(entityType).toUpperCase();

  if (type === 'REL' && version) {
    return `${prefix}-REL-${version}`;
  }

  const padLength = type === 'TSK' ? 5 : type === 'BUG' ? 4 : 3;
  const seqFormatted = String(sequence).padStart(padLength, '0');

  return `${prefix}-${type}-${seqFormatted}`;
}
