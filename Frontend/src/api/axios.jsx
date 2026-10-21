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
            } catch (_) {}
        }
    }
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

export default apiClient;