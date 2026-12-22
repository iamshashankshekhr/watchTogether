import apiClient from "../../../api/axios";

// 1. User Registration
export const registerUser = async (userData) => {
    const res = await apiClient.post('/auth/register', userData);
    return res.data;
};

// 2. User Login
export const loginUser = async (credentials) => {
    const res = await apiClient.post('/auth/login', credentials);
    return res.data;
};

// 3. Guest Login
export const guestLogin = async () => {
    const res = await apiClient.post('/auth/guest');
    return res.data;
};

// 4. User Logout
export const logoutUser = async () => {
    const res = await apiClient.post('/auth/logout');
    return res.data;
};

// 5. Google OAuth Login
export const googleAuthLogin = async (payload) => {
    const body = typeof payload === "string" ? { credential: payload } : payload;
    const res = await apiClient.post('/auth/google', body);
    return res.data;
};

// 6. Update display name
export const updateProfileName = async (name) => {
    const res = await apiClient.patch('/auth/profile', { name });
    return res.data;
};

