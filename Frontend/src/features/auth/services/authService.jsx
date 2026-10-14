import api from "../../../api/axios";

export const register = async (userData) => {
    try {
        const response = await api.post("/auth/register", userData);
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const login = async (credential) => {
    try {
        const response = await api.post("/auth/login", credential);
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const guestLogin = async () => {
    try {
        const response = await api.post("/auth/guest", {});
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const logout = async () => {
    try {
        const response = await api.post("/auth/logout", {});
        return response.data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};