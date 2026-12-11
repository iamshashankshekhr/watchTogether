import axios from "axios";
import { API_BASE_URL } from "../config/appConfig";

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true
});

// Automatically attach Bearer token to all outgoing requests (essential for cross-domain environments)
apiClient.interceptors.request.use((config) => {
    let token = localStorage.getItem("token");
    if (!token) {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            try {
                token = JSON.parse(storedUser)?.token;
            } catch {
                // Ignore malformed stored user JSON
            }
        }
    }
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

// Automatically log out when backend rejects an expired or invalid session token
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const requestUrl = error.config?.url || "";
        const isAuthAction =
            requestUrl.includes("/auth/login") ||
            requestUrl.includes("/auth/register") ||
            requestUrl.includes("/auth/google") ||
            requestUrl.includes("/auth/guest");

        if ((status === 401 || status === 403) && !isAuthAction) {
            localStorage.removeItem("user");
            localStorage.removeItem("token");
            window.dispatchEvent(new Event("auth:expired"));
        }
        return Promise.reject(error);
    }
);

export default apiClient;