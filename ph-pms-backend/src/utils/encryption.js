import crypto from 'node:crypto'; export const hashValue=v=>crypto.createHash('sha256').update(v).digest('hex');
