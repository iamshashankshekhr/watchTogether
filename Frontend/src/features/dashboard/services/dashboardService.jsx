import apiClient from "../../../api/axios";

// 1. Create a new Room (saved for logged-in users, temporary for guests)
export const createRoom = async (name = "") => {
    const res = await apiClient.post("/rooms/create", { name });
    return res.data;
};

// 2. Fetch saved rooms owned by the current logged-in user
export const getMyRooms = async () => {
    const res = await apiClient.get("/rooms/my-rooms");
    return res.data;
};

// 3. Join an existing Room by 6-digit code
export const joinRoom = async (roomCode) => {
    const res = await apiClient.post("/rooms/join", { roomCode });
    return res.data;
};

// 4. Permanently delete a saved Room (host only)
export const deleteRoom = async (roomCode) => {
    const res = await apiClient.delete(`/rooms/${roomCode}`);
    return res.data;
};

// 5. Remove a friend's saved room from the current user's dashboard
export const unsaveRoom = async (roomCode) => {
    const res = await apiClient.delete(`/rooms/${roomCode}/save`);
    return res.data;
};
