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

        // Upgrade 96kbps / 160kbps to 320kbps CD high quality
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

// Clean HTML entities from titles and artists
const cleanText = (str) => {
    if (!str) return "";
    return str
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
};

// GET /api/music/search?q=query
export const searchMusic = async (req, res) => {
    try {
        const query = req.query.q;
        if (!query || !query.trim()) {
            return res.status(400).json({ success: false, message: "Search query is required" });
        }

        // Global search without regional cc=in constraint + api_version=4 for international tracks
        const saavnUrl = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&n=35&p=1&q=${encodeURIComponent(query.trim())}`;
        
        const response = await fetch(saavnUrl);
        const data = await response.json();

        if (!data.results || !Array.isArray(data.results)) {
            return res.status(200).json({ success: true, songs: [] });
        }

        const seenDedupe = new Set();

        // Format clean, rich song objects for both English and Indian music
        const formattedSongs = data.results
            .map((item) => {
                // Media URL can be in item.more_info.encrypted_media_url OR top-level item.encrypted_media_url
                const enc = item.more_info?.encrypted_media_url || item.encrypted_media_url;
                const streamUrl = decryptMediaUrl(enc);
                if (!streamUrl) return null;

                const title = cleanText(item.title || item.song || "Unknown Track");

                // Extract rich artist info
                let artist = "";
                if (item.more_info?.artistMap?.primary_artists?.length > 0) {
                    artist = item.more_info.artistMap.primary_artists.map((a) => a.name).join(", ");
                } else if (item.primary_artists) {
                    artist = cleanText(item.primary_artists);
                } else if (item.more_info?.music) {
                    artist = cleanText(item.more_info.music);
                } else {
                    artist = "Unknown Artist";
                }

                // Deduplicate repetitive versions
                const dedupeKey = `${title.toLowerCase()}-${artist.toLowerCase()}`;
                if (seenDedupe.has(dedupeKey)) return null;
                seenDedupe.add(dedupeKey);

                return {
                    id: item.id,
                    title,
                    artist,
                    album: cleanText(item.more_info?.album || item.album || ""),
                    image: formatImageUrl(item.image),
                    streamUrl,
                    duration: parseInt(item.more_info?.duration || item.duration, 10) || 0,
                    year: item.year || item.more_info?.release_date?.substring(0, 4) || ""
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
