import { ERROR_CODES } from './constants.js';

const ERROR_CODE_SET = new Set(ERROR_CODES);

export class PluginError extends Error {
  constructor(code, message, details = undefined) {
    const normalizedCode = ERROR_CODE_SET.has(code) ? code : 'INTERNAL_ERROR';
    super(typeof message === 'string' && message.length > 0 ? message : normalizedCode);
    this.name = 'PluginError';
    this.code = normalizedCode;
    if (details !== undefined) this.details = details;
  }
}

export function serializePluginError(err) {
  if (err instanceof PluginError) {
    return {
      isPluginError: true,
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }
  if (err && typeof err === 'object') {
    const code = ERROR_CODE_SET.has(err.code) ? err.code : 'INTERNAL_ERROR';
    return {
      isPluginError: Boolean(err.isPluginError || ERROR_CODE_SET.has(err.code)),
      code,
      message: typeof err.message === 'string' && err.message ? err.message : String(err),
    };
  }
  return {
    isPluginError: false,
    code: 'INTERNAL_ERROR',
    message: typeof err === 'string' ? err : 'Unknown plugin error',
  };
}

export function deserializePluginError(payload) {
  if (!payload || typeof payload !== 'object') {
    return new PluginError('INTERNAL_ERROR', 'Unknown plugin error');
  }
  return new PluginError(payload.code || 'INTERNAL_ERROR', payload.message || '', payload.details);
}
