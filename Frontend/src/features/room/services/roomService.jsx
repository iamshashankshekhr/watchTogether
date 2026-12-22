import apiClient from "../../../api/axios";

export const getRoomDetails = async (roomCode) => {
    const res = await apiClient.get(`/rooms/${roomCode}`);
    return res.data;
};

export const leaveRoom = async (roomCode) => {
    const res = await apiClient.post("/rooms/leave", { roomCode });
    return res.data;
};

export const saveRoom = async (roomCode) => {
    const res = await apiClient.post(`/rooms/${roomCode}/save`);
    return res.data;
};

export const unsaveRoom = async (roomCode) => {
    const res = await apiClient.delete(`/rooms/${roomCode}/save`);
    return res.data;
};

export const renameRoom = async (roomCode, name) => {
    const res = await apiClient.patch(`/rooms/${roomCode}`, { name });
    return res.data;
};
