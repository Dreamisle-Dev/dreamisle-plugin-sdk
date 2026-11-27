import {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  ERROR_CODES,
  MEDIA_URI_SCHEME,
  PLUGIN_ID_REGEX,
  TRACK_URI_SCHEME,
} from './constants.js';
import { PluginError, deserializePluginError, serializePluginError } from './errors.js';
import {
  formatMediaUrl,
  formatTrackUri,
  isTrackUri,
  isValidPluginId,
  isValidTrackId,
  parseMediaUrl,
  parseTrackUri,
} from './uri.js';
import {
  validateAlbum,
  validateAuthAccount,
  validateBrowseSection,
  validateConfigSchema,
  validateCoverSource,
  validateLyricsPayload,
  validateManifest,
  validatePlaylist,
  validateStreamSource,
  validateTrack,
} from './validate.js';

/**
 * Identity helper for authoring Dreamisle plugins with TypeScript/JSDoc IntelliSense.
 */
export function definePlugin(definition) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    throw new TypeError('definePlugin expects a plugin definition object');
  }
  return definition;
}

export {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  ERROR_CODES,
  MEDIA_URI_SCHEME,
  PLUGIN_ID_REGEX,
  TRACK_URI_SCHEME,
  PluginError,
  serializePluginError,
  deserializePluginError,
  formatTrackUri,
  parseTrackUri,
  isTrackUri,
  formatMediaUrl,
  parseMediaUrl,
  isValidPluginId,
  isValidTrackId,
  validateManifest,
  validateConfigSchema,
  validateTrack,
  validateAlbum,
  validatePlaylist,
  validateStreamSource,
  validateCoverSource,
  validateLyricsPayload,
  validateBrowseSection,
  validateAuthAccount,
};

export default definePlugin;
