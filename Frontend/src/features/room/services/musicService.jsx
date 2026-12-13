import apiClient from "../../../api/axios";

// Search JioSaavn tracks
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

// Search YouTube videos (or auto-resolve pasted YouTube links)
export const searchYouTubeMusic = async (query) => {
    if (!query || !query.trim()) {
        return { songs: [], needsApiKey: false, message: "" };
    }

    try {
        const response = await apiClient.get("/music/youtube/search", {
            params: { q: query.trim() }
        });
        return {
            songs: response.data?.songs || [],
            needsApiKey: Boolean(response.data?.needsApiKey),
            message: response.data?.message || ""
        };
    } catch (error) {
        console.error("Error searching YouTube:", error);
        return {
            songs: [],
            needsApiKey: false,
            message: error.response?.data?.message || "Failed to search YouTube"
        };
    }
};

// Resolve a single YouTube URL into a playable track object
export const resolveYouTubeUrl = async (url) => {
    const response = await apiClient.get("/music/youtube/resolve", {
        params: { url: url.trim() }
    });
    return response.data?.song || null;
};
