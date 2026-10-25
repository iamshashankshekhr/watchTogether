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

// Regular expression to catch normal people remixes, sped up, slowed, covers, etc.
const UNOFFICIAL_PATTERNS = /\b(remix|slowed|reverb|sped\s*up|speed\s*up|nightcore|8d\s*audio|lofi|lo-fi|tribute|cover|instrumental|karaoke|mashup|edit|bass\s*boosted|flip|rework|bootleg)\b/i;

// GET /api/music/search?q=query
export const searchMusic = async (req, res) => {
    try {
        const query = req.query.q;
        if (!query || !query.trim()) {
            return res.status(400).json({ success: false, message: "Search query is required" });
        }

        const rawQuery = query.trim();

        // Smart query aliases for famous tracks/artists with special spelling
        let searchQ = rawQuery;
        if (/^fein$/i.test(rawQuery)) searchQ = "FE!N travis scott";
        if (/^weekend$/i.test(rawQuery)) searchQ = "the weeknd";

        // Check if user explicitly asked for a remix, cover, lofi, or slowed version
        const isExplicitRemixSearch = /remix|slowed|reverb|sped|lofi|cover|instrumental|karaoke/i.test(rawQuery);

        // Fetch up to 45 results so we have enough candidate tracks to filter and rank
        const saavnUrl = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&n=45&p=1&q=${encodeURIComponent(searchQ)}`;
        
        const response = await fetch(saavnUrl);
        const data = await response.json();

        if (!data.results || !Array.isArray(data.results)) {
            return res.status(200).json({ success: true, songs: [] });
        }

        // Parse and calculate Official Relevance Score
        const candidates = data.results
            .map((item) => {
                const enc = item.more_info?.encrypted_media_url || item.encrypted_media_url;
                const streamUrl = decryptMediaUrl(enc);
                if (!streamUrl) return null;

                const title = cleanText(item.title || item.song || "Unknown Track");

                // Extract primary artist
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

                const playCount = parseInt(item.play_count || item.more_info?.play_count || 0, 10);
                const isRemixOrCover = UNOFFICIAL_PATTERNS.test(title) || UNOFFICIAL_PATTERNS.test(artist);

                // Calculate ranking score
                let score = playCount;

                // Match boosts
                const queryRegex = new RegExp(rawQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
                if (queryRegex.test(title)) score += 500000;
                if (queryRegex.test(artist)) score += 300000;

                // Heavy penalty for normal people remixes / slowed / sped up / unofficial uploads
                if (isRemixOrCover && !isExplicitRemixSearch) {
                    score = score * 0.0001; // Push to bottom
                }

                return {
                    id: item.id,
                    title,
                    artist,
                    album: cleanText(item.more_info?.album || item.album || ""),
                    image: formatImageUrl(item.image),
                    streamUrl,
                    duration: parseInt(item.more_info?.duration || item.duration, 10) || 0,
                    year: item.year || item.more_info?.release_date?.substring(0, 4) || "",
                    playCount,
                    score
                };
            })
            .filter(Boolean);

        // Sort by Official Relevance Score (Highest Quality / Most Official First)
        candidates.sort((a, b) => b.score - a.score);

        // Deduplicate duplicate versions (same title + artist)
        const seenDedupe = new Set();
        const formattedSongs = [];

        for (const song of candidates) {
            // Clean title for deduplication (strip '(From "...")', '[Bonus Track]', etc.)
            const simplifiedTitle = song.title.split("(")[0].split("[")[0].trim().toLowerCase();
            const dedupeKey = `${simplifiedTitle}-${song.artist.toLowerCase()}`;
            
            if (seenDedupe.has(dedupeKey)) continue;
            seenDedupe.add(dedupeKey);

            formattedSongs.push({
                id: song.id,
                title: song.title,
                artist: song.artist,
                album: song.album,
                image: song.image,
                streamUrl: song.streamUrl,
                duration: song.duration,
                year: song.year
            });

            if (formattedSongs.length >= 25) break;
        }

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
