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
const BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    Referer: "https://www.jiosaavn.com/",
    Origin: "https://www.jiosaavn.com"
};

const fetchSaavnOfficial = async (searchQ) => {
    const saavnUrl = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&n=45&p=1&q=${encodeURIComponent(searchQ)}`;
    const response = await fetch(saavnUrl, {
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(7000)
    });

    if (!response.ok) {
        throw new Error(`JioSaavn official HTTP ${response.status}`);
    }

    const rawText = await response.text();
    const data = JSON.parse(rawText);

    if (!data || !Array.isArray(data.results)) {
        return [];
    }

    return data.results
        .map((item) => {
            const enc = item.more_info?.encrypted_media_url || item.encrypted_media_url;
            const streamUrl = decryptMediaUrl(enc);
            if (!streamUrl) return null;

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

            return {
                id: item.id,
                title: cleanText(item.title || item.song || "Unknown Track"),
                artist,
                album: cleanText(item.more_info?.album || item.album || ""),
                image: formatImageUrl(item.image),
                streamUrl,
                duration: parseInt(item.more_info?.duration || item.duration, 10) || 0,
                year: item.year || item.more_info?.release_date?.substring(0, 4) || "",
                playCount: parseInt(item.play_count || item.more_info?.play_count || 0, 10) || 0
            };
        })
        .filter(Boolean);
};

const fetchSaavnMirror = async (searchQ) => {
    const mirrorUrl = `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(searchQ)}&limit=40`;
    const response = await fetch(mirrorUrl, {
        headers: { Accept: "application/json", "User-Agent": BROWSER_HEADERS["User-Agent"] },
        signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
        throw new Error(`JioSaavn mirror HTTP ${response.status}`);
    }

    const data = await response.json();
    const results = data?.data?.results;
    if (!Array.isArray(results)) {
        return [];
    }

    return results
        .map((item) => {
            const downloads = Array.isArray(item.downloadUrl) ? item.downloadUrl : [];
            const streamUrl =
                downloads.find((d) => d.quality === "320kbps")?.link ||
                downloads[downloads.length - 1]?.link ||
                "";
            if (!streamUrl) return null;

            const images = Array.isArray(item.image) ? item.image : [];
            const rawImage =
                images.find((i) => i.quality === "500x500")?.link ||
                images[images.length - 1]?.link ||
                "";

            return {
                id: item.id,
                title: cleanText(item.name || item.title || "Unknown Track"),
                artist: cleanText(item.primaryArtists || "Unknown Artist"),
                album: cleanText(item.album?.name || item.album || ""),
                image: formatImageUrl(rawImage),
                streamUrl: streamUrl.replace("http://", "https://"),
                duration: parseInt(item.duration, 10) || 0,
                year: item.year ? String(item.year) : "",
                playCount: parseInt(item.playCount || 0, 10) || 0
            };
        })
        .filter(Boolean);
};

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

        let rawSongs = null;
        try {
            const officialResults = await fetchSaavnOfficial(searchQ);
            if (officialResults.length > 0) {
                rawSongs = officialResults;
            }
        } catch (officialErr) {
            console.warn("Primary JioSaavn search failed, trying mirror:", officialErr.message);
        }

        if (!rawSongs) {
            try {
                rawSongs = await fetchSaavnMirror(searchQ);
            } catch (mirrorErr) {
                console.error("Fallback JioSaavn mirror search failed:", mirrorErr.message);
            }
        }

        if (!rawSongs) {
            return res.status(500).json({
                success: false,
                message: "Failed to fetch music from provider"
            });
        }

        if (rawSongs.length === 0) {
            return res.status(200).json({ success: true, count: 0, songs: [] });
        }

        const queryRegex = new RegExp(rawQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

        // Parse and calculate Official Relevance Score
        const candidates = rawSongs.map((item) => {
            const isRemixOrCover = UNOFFICIAL_PATTERNS.test(item.title) || UNOFFICIAL_PATTERNS.test(item.artist);
            let score = item.playCount;

            if (queryRegex.test(item.title)) score += 500000;
            if (queryRegex.test(item.artist)) score += 300000;

            if (isRemixOrCover && !isExplicitRemixSearch) {
                score = score * 0.0001;
            }

            return {
                ...item,
                score
            };
        });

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

// Extract YouTube video ID from standard, short, embed, shorts, or YouTube Music URLs
const extractYouTubeVideoId = (input) => {
    if (!input || typeof input !== "string") return null;
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    try {
        const parsed = new URL(trimmed);
        const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
        if (host === "youtu.be") {
            const id = parsed.pathname.split("/").filter(Boolean)[0];
            return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }
        if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
            const v = parsed.searchParams.get("v");
            if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
            const parts = parsed.pathname.split("/").filter(Boolean);
            if (["shorts", "embed", "live", "v"].includes(parts[0]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || "")) {
                return parts[1];
            }
        }
    } catch {
        return null;
    }
    return null;
};

// Parse ISO 8601 duration (e.g. PT3M45S) into total seconds
const parseIsoDuration = (iso) => {
    if (!iso || typeof iso !== "string") return 0;
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;
    const hours = parseInt(match[1] || "0", 10);
    const mins = parseInt(match[2] || "0", 10);
    const secs = parseInt(match[3] || "0", 10);
    return hours * 3600 + mins * 60 + secs;
};

const fetchYouTubeDurations = async (videoIds, apiKey) => {
    const durationMap = new Map();
    if (!apiKey || !videoIds.length) return durationMap;
    try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(videoIds.join(","))}&key=${encodeURIComponent(apiKey)}`;
        const resp = await fetch(url);
        if (!resp.ok) return durationMap;
        const data = await resp.json();
        for (const item of data.items || []) {
            durationMap.set(item.id, parseIsoDuration(item.contentDetails?.duration));
        }
    } catch {
        // Fallback to unknown duration if videos lookup fails
    }
    return durationMap;
};

const resolveYouTubeByVideoId = async (videoId, apiKey) => {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const resp = await fetch(oembedUrl);
    if (!resp.ok) {
        return null;
    }
    const meta = await resp.json();
    const durations = await fetchYouTubeDurations([videoId], apiKey);
    return {
        id: `yt_${videoId}`,
        source: "youtube",
        videoId,
        title: cleanText(meta.title || "YouTube Track"),
        artist: cleanText(meta.author_name || "YouTube"),
        album: "YouTube",
        image: meta.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        streamUrl: "",
        duration: durations.get(videoId) || 0,
        year: ""
    };
};

// GET /api/music/youtube/resolve?url=...
export const resolveYouTubeUrl = async (req, res) => {
    try {
        const rawUrl = req.query.url || req.query.q;
        const videoId = extractYouTubeVideoId(rawUrl);
        if (!videoId) {
            return res.status(400).json({
                success: false,
                message: "Invalid YouTube URL or Video ID"
            });
        }

        const song = await resolveYouTubeByVideoId(videoId, process.env.YOUTUBE_API_KEY);
        if (!song) {
            return res.status(404).json({
                success: false,
                message: "Could not load metadata for this YouTube video (it may be private or non-embeddable)."
            });
        }

        return res.status(200).json({ success: true, song });
    } catch (error) {
        console.error("Resolve YouTube URL error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to resolve YouTube video"
        });
    }
};

// GET /api/music/youtube/search?q=query
export const searchYouTube = async (req, res) => {
    try {
        const query = req.query.q;
        if (!query || !query.trim()) {
            return res.status(400).json({ success: false, message: "Search query is required" });
        }

        const rawQuery = query.trim();
        const apiKey = process.env.YOUTUBE_API_KEY;

        // Allow pasting any YouTube URL directly into the search bar without needing an API key
        const directVideoId = extractYouTubeVideoId(rawQuery);
        if (directVideoId) {
            const resolved = await resolveYouTubeByVideoId(directVideoId, apiKey);
            return res.status(200).json({
                success: true,
                songs: resolved ? [resolved] : [],
                count: resolved ? 1 : 0
            });
        }

        if (!apiKey) {
            return res.status(200).json({
                success: true,
                needsApiKey: true,
                songs: [],
                message: "Add YOUTUBE_API_KEY in Backend/.env to enable YouTube keyword search, or paste any YouTube link directly."
            });
        }

        const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=15&q=${encodeURIComponent(rawQuery)}&key=${encodeURIComponent(apiKey)}`;
        const response = await fetch(ytUrl);
        const data = await response.json();

        if (!response.ok) {
            const reason = data?.error?.message || "YouTube API request failed";
            return res.status(response.status).json({
                success: false,
                message: reason
            });
        }

        const items = Array.isArray(data.items) ? data.items : [];
        const videoIds = items.map((item) => item.id?.videoId).filter(Boolean);
        const durationMap = await fetchYouTubeDurations(videoIds, apiKey);

        const songs = items
            .map((item) => {
                const videoId = item.id?.videoId;
                if (!videoId) return null;
                const snippet = item.snippet || {};
                const thumb =
                    snippet.thumbnails?.high?.url ||
                    snippet.thumbnails?.medium?.url ||
                    snippet.thumbnails?.default?.url ||
                    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

                return {
                    id: `yt_${videoId}`,
                    source: "youtube",
                    videoId,
                    title: cleanText(snippet.title || "YouTube Video"),
                    artist: cleanText(snippet.channelTitle || "YouTube"),
                    album: "YouTube",
                    image: thumb,
                    streamUrl: "",
                    duration: durationMap.get(videoId) || 0,
                    year: snippet.publishedAt ? snippet.publishedAt.substring(0, 4) : ""
                };
            })
            .filter(Boolean);

        return res.status(200).json({
            success: true,
            count: songs.length,
            songs
        });
    } catch (error) {
        console.error("YouTube search controller error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to search YouTube"
        });
    }
};
