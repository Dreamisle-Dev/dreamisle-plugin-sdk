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

const FORBIDDEN_DETAIL_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeDetailsValue(value, depth = 0, seen = new WeakSet()) {
  if (value === undefined) return undefined;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'string') return value.length > 2000 ? value.slice(0, 2000) : value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;

  if (depth >= 4) {
    return typeof value === 'object' ? '[Object]' : String(value);
  }

  if (value instanceof Error) {
    const errObj = {
      name: typeof value.name === 'string' ? value.name.slice(0, 128) : 'Error',
      message: typeof value.message === 'string' ? value.message.slice(0, 2000) : String(value),
    };
    if (typeof value.code === 'string' && value.code) {
      errObj.code = value.code.slice(0, 128);
    }
    return errObj;
  }

  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    try {
      if (Array.isArray(value)) {
        const out = [];
        const limit = Math.min(value.length, 50);
        for (let i = 0; i < limit; i++) {
          const item = sanitizeDetailsValue(value[i], depth + 1, seen);
          out.push(item === undefined ? null : item);
        }
        return out;
      }
      const out = {};
      let count = 0;
      for (const [k, v] of Object.entries(value)) {
        if (count >= 50) break;
        if (typeof k !== 'string' || !k || FORBIDDEN_DETAIL_KEYS.has(k)) continue;
        const sanitized = sanitizeDetailsValue(v, depth + 1, seen);
        if (sanitized !== undefined) {
          out[k.slice(0, 128)] = sanitized;
          count++;
        }
      }
      return out;
    } finally {
      seen.delete(value);
    }
  }

  return undefined;
}

export function serializePluginError(err) {
  if (err instanceof PluginError) {
    const details = sanitizeDetailsValue(err.details);
    return {
      isPluginError: true,
      code: err.code,
      message: err.message,
      ...(details !== undefined ? { details } : {}),
    };
  }
  if (err && typeof err === 'object') {
    const code = ERROR_CODE_SET.has(err.code) ? err.code : 'INTERNAL_ERROR';
    const details = sanitizeDetailsValue(err.details);
    return {
      isPluginError: Boolean(err.isPluginError || ERROR_CODE_SET.has(err.code)),
      code,
      message: typeof err.message === 'string' && err.message ? err.message : String(err),
      ...(details !== undefined ? { details } : {}),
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
