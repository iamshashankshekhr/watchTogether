import apiClient from "../../../api/axios";


export const getRoomDetails = async (roomCode) =>{

    const res = await apiClient.get(`/rooms/${roomCode}`);
    console.log(res.data)
    return res.data
}

// 2. Room Leave karna
export const leaveRoom = async (roomCode) => {
    const res = await apiClient.post("/rooms/leave", { roomCode });
    console.log(res.data);
    return res.data;
};
