/**
 * Centralized Frontend Configuration.
 * Uses same-origin /api when served from the Express backend (port 5000),
 * or http://localhost:5000/api when opened from another local dev server.
 * Override via localStorage key `cricmate_api_base_url` in Settings for LAN/HTTPS testing.
 */
(function initConfig(global) {
  const DEFAULT_PORT_URL = 'http://localhost:5000/api';
  const STORAGE_API_KEY = 'cricmate_api_base_url';

  function resolveApiBaseUrl() {
    try {
      const envUrl = global.__CRICMATE_ENV__ && global.__CRICMATE_ENV__.API_BASE_URL;
      if (envUrl && /^https?:\/\//i.test(String(envUrl).trim())) {
        return String(envUrl).trim().replace(/\/+$/, '');
      }
      const override = global.localStorage.getItem(STORAGE_API_KEY);
      if (override && /^https?:\/\//i.test(override.trim())) {
        return override.trim().replace(/\/+$/, '');
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }

    if (global.location && /^https?:$/i.test(global.location.protocol)) {
      if (global.location.port === '5000' || (!global.location.port && global.location.hostname !== 'localhost')) {
        return `${global.location.origin}/api`;
      }
      if (global.location.hostname && global.location.hostname !== 'localhost' && global.location.hostname !== '127.0.0.1') {
        return `${global.location.protocol}//${global.location.hostname}:5000/api`;
      }
    }

    return DEFAULT_PORT_URL;
  }

  const API_BASE_URL = resolveApiBaseUrl();
  const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

  global.CricMateConfig = {
    API_BASE_URL,
    BACKEND_ORIGIN,
    REQUEST_TIMEOUT_MS: 12000,
    STORAGE_API_KEY,
    setApiBaseUrl(url) {
      const normalized = String(url || '').trim().replace(/\/+$/, '');
      if (!normalized) {
        global.localStorage.removeItem(STORAGE_API_KEY);
      } else {
        global.localStorage.setItem(STORAGE_API_KEY, normalized);
      }
      global.CricMateConfig.API_BASE_URL = resolveApiBaseUrl();
      global.CricMateConfig.BACKEND_ORIGIN = global.CricMateConfig.API_BASE_URL.replace(/\/api\/?$/, '');
      return global.CricMateConfig.API_BASE_URL;
    },
  };
})(window);
