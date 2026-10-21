/**
 * Application Configuration Module
 * Centralizes environment resolution with enterprise-standard fallback patterns
 */

const rawBackendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:3001";

// Normalize URL by removing any trailing slashes
export const BACKEND_URL = rawBackendUrl.replace(/\/+$/, "");
export const API_BASE_URL = `${BACKEND_URL}/api`;
export const SOCKET_URL = BACKEND_URL;

export const APP_CONFIG = {
    backendUrl: BACKEND_URL,
    apiBaseUrl: API_BASE_URL,
    socketUrl: SOCKET_URL,
    isProduction: import.meta.env.PROD,
    isDevelopment: import.meta.env.DEV
};

export default APP_CONFIG;
