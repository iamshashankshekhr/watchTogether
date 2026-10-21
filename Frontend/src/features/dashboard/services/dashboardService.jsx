import apiClient from "../../../api/axios";

// 1. Create a new Room
export const createRoom = async () => {
    const res = await apiClient.post("/rooms/create");
    return res.data;
};

// 2. Join an existing Room by 6-digit code
export const joinRoom = async (roomCode) => {
    const res = await apiClient.post("/rooms/join", { roomCode });
    return res.data;
};