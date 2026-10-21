import apiClient from "../../../api/axios";

// Gaane search karne ke liye function
export const searchMusic = async (query) => {
    if (!query || !query.trim()) return [];
    
    try {
        const response = await apiClient.get("/music/search", {
            params: { q: query.trim() }
        });
        return response.data?.songs || [];
    } catch (error) {
        console.error("Error searching music:", error);
        return [];
    }
};
