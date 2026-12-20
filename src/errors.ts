import { ERROR_CODES, type PluginErrorCode } from './constants.js';

export type { PluginErrorCode };

export interface SerializedPluginError {
  isPluginError: boolean;
  code: PluginErrorCode;
  message: string;
  details?: unknown;
}

const ERROR_CODE_SET: ReadonlySet<string> = new Set(ERROR_CODES);

function isPluginErrorCode(value: unknown): value is PluginErrorCode {
  return typeof value === 'string' && ERROR_CODE_SET.has(value);
}

export class PluginError extends Error {
  code: PluginErrorCode;
  details?: unknown;

  constructor(code: PluginErrorCode, message?: string, details: unknown = undefined) {
    const normalizedCode: PluginErrorCode = isPluginErrorCode(code) ? code : 'INTERNAL_ERROR';
    super(typeof message === 'string' && message.length > 0 ? message : normalizedCode);
    this.name = 'PluginError';
    this.code = normalizedCode;
    if (details !== undefined) this.details = details;
  }
}

const FORBIDDEN_DETAIL_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeDetailsValue(
  value: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet()
): unknown {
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
    const errWithCode = value as Error & { code?: unknown };
    const errObj: { name: string; message: string; code?: string } = {
      name: typeof value.name === 'string' ? value.name.slice(0, 128) : 'Error',
      message: typeof value.message === 'string' ? value.message.slice(0, 2000) : String(value),
    };
    if (typeof errWithCode.code === 'string' && errWithCode.code) {
      errObj.code = errWithCode.code.slice(0, 128);
    }
    return errObj;
  }

  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    try {
      if (Array.isArray(value)) {
        const out: unknown[] = [];
        const limit = Math.min(value.length, 50);
        for (let i = 0; i < limit; i++) {
          const item = sanitizeDetailsValue(value[i], depth + 1, seen);
          out.push(item === undefined ? null : item);
        }
        return out;
      }
      const out: Record<string, unknown> = {};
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

export function serializePluginError(err: unknown): SerializedPluginError {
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
    const obj = err as Record<string, unknown>;
    const code: PluginErrorCode = isPluginErrorCode(obj.code) ? obj.code : 'INTERNAL_ERROR';
    const details = sanitizeDetailsValue(obj.details);
    return {
      isPluginError: Boolean(obj.isPluginError || isPluginErrorCode(obj.code)),
      code,
      message: typeof obj.message === 'string' && obj.message ? obj.message : String(err),
      ...(details !== undefined ? { details } : {}),
    };
  }
  return {
    isPluginError: false,
    code: 'INTERNAL_ERROR',
    message: typeof err === 'string' ? err : 'Unknown plugin error',
  };
}

export function deserializePluginError(payload: SerializedPluginError): PluginError {
  if (!payload || typeof payload !== 'object') {
    return new PluginError('INTERNAL_ERROR', 'Unknown plugin error');
  }
  return new PluginError(payload.code || 'INTERNAL_ERROR', payload.message || '', payload.details);
}
