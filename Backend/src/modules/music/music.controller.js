import CryptoJS from "crypto-js";

// JioSaavn DES encryption key
const JIOSAAVN_SECRET_KEY = CryptoJS.enc.Utf8.parse("38346591");

// Helper function to decrypt media URL
const decryptMediaUrl = (encryptedUrl) => {
    if (!encryptedUrl) return null;
    try {
        const decrypted = CryptoJS.DES.decrypt(
            { ciphertext: CryptoJS.enc.Base64.parse(encryptedUrl) },
            JIOSAAVN_SECRET_KEY,
            { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
        );
        let url = decrypted.toString(CryptoJS.enc.Utf8);
        if (!url) return null;

        // Upgrade 96kbps / 160kbps to 320kbps high quality
        url = url.replace(/_96\.mp4$/, "_320.mp4");
        return url;
    } catch (err) {
        console.error("Error decrypting media URL:", err);
        return null;
    }
};

// Helper function to get high-resolution poster image (500x500)
const formatImageUrl = (imageUrl) => {
    if (!imageUrl) return "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80";
    return imageUrl.replace(/150x150/, "500x500");
};

// GET /api/music/search?q=kesariya
export const searchMusic = async (req, res) => {
    try {
        const query = req.query.q;
        if (!query || !query.trim()) {
            return res.status(400).json({ success: false, message: "Search query is required" });
        }

        const saavnUrl = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&p=1&n=20&q=${encodeURIComponent(query.trim())}`;
        
        const response = await fetch(saavnUrl);
        const data = await response.json();

        if (!data.results || !Array.isArray(data.results)) {
            return res.status(200).json({ success: true, songs: [] });
        }

        // Format clean song objects for Frontend
        const formattedSongs = data.results
            .map((item) => {
                const streamUrl = decryptMediaUrl(item.encrypted_media_url);
                if (!streamUrl) return null;

                return {
                    id: item.id,
                    title: item.song ? item.song.replace(/&quot;/g, '"').replace(/&#039;/g, "'") : "Unknown Title",
                    artist: item.primary_artists || item.music || "Unknown Artist",
                    album: item.album || "",
                    image: formatImageUrl(item.image),
                    streamUrl: streamUrl,
                    duration: parseInt(item.duration, 10) || 0,
                    year: item.year || ""
                };
            })
            .filter(Boolean); // Remove null items

        return res.status(200).json({
            success: true,
            count: formattedSongs.length,
            songs: formattedSongs
        });

    } catch (error) {
        console.error("Search music controller error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch music from provider"
        });
    }
};
