import roomModel from "./room.model.js";
import userModel from "../auth/auth.model.js";
import { generateRoomCode } from "./room.utils.js";
import { getIO, cancelRoomCleanup } from "../socket/index.js";
import { cleanupRoomMusicState } from "../socket/music.socket.js";

const normalizeCode = (code) => (code ? code.toString().trim().toUpperCase() : "");

export async function createRoom(req, res) {
    try {
        const hostId = req.user.id;
        if (!hostId) {
            return res.status(401).json({
                message: "Unauthorized: User not found in session"
            });
        }

        const hostUser = await userModel.findById(hostId).select("isGuest");
        const isGuest = req.user.isGuest ?? hostUser?.isGuest ?? false;

        let roomCode = "";
        let isUnique = false;
        let attempt = 0;

        while (!isUnique && attempt < 10) {
            roomCode = generateRoomCode();
            const existingRoom = await roomModel.findOne({ roomCode });
            if (!existingRoom) {
                isUnique = true;
            }
            attempt++;
        }

        if (!isUnique) {
            return res.status(500).json({
                message: "Failed to generate a unique room code. Please try again."
            });
        }

        const { videoId, title, name } = req.body || {};
        const roomName = typeof name === "string" && name.trim() ? name.trim().slice(0, 50) : "My Jam Room";

        const newRoom = await roomModel.create({
            roomCode,
            name: roomName,
            host: hostId,
            member: [hostId],
            isSaved: !isGuest,
            isActive: true,
            tracks: [],
            currentTrackIndex: 0,
            permission: "admins",
            currentVideo: {
                videoId: videoId || "",
                title: title || "",
                playing: false,
                currentTime: 0
            }
        });

        const populatedRoom = await roomModel.findById(newRoom._id)
            .populate("host", "name email avatar")
            .populate("member", "name email avatar");

        return res.status(201).json({
            message: "Room created successfully",
            room: populatedRoom
        });
    } catch (error) {
        console.error("Create room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function getMyRooms(req, res) {
    try {
        const userId = req.user.id;
        if (!userId || req.user.isGuest) {
            return res.status(200).json({ rooms: [] });
        }

        const rooms = await roomModel
            .find({
                isSaved: true,
                $or: [{ host: userId }, { savedBy: userId }]
            })
            .populate("host", "name")
            .sort({ updatedAt: -1 })
            .select("roomCode name host isActive isSaved tracks currentTrackIndex updatedAt createdAt");

        const formattedRooms = rooms.map((r) => {
            const hostObjId = r.host?._id?.toString() || r.host?.toString();
            const isHost = Boolean(hostObjId && hostObjId === userId.toString());
            return {
                _id: r._id,
                roomCode: r.roomCode,
                name: r.name || "My Jam Room",
                isHost,
                hostName: r.host?.name || "Host",
                isActive: r.isActive,
                isSaved: r.isSaved,
                trackCount: Array.isArray(r.tracks) ? r.tracks.length : 0,
                updatedAt: r.updatedAt,
                createdAt: r.createdAt
            };
        });

        return res.status(200).json({ rooms: formattedRooms });
    } catch (error) {
        console.error("Get my rooms error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function joinRoom(req, res) {
    try {
        const roomCode = normalizeCode(req.body?.roomCode);
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const existingRoom = await roomModel.findOne({ roomCode });
        if (!existingRoom) {
            return res.status(404).json({ message: "Room not found" });
        }

        const isHost = existingRoom.host?.toString() === userId.toString();

        // Friends can only join when the host is currently active in the room
        if (!existingRoom.isActive) {
            if (!(existingRoom.isSaved && isHost)) {
                return res.status(404).json({
                    message: "This room is currently offline. Only the host can activate it."
                });
            }
        }

        cancelRoomCleanup(roomCode);

        const updatedRoom = await roomModel.findByIdAndUpdate(
            existingRoom._id,
            {
                $set: { isActive: true },
                $addToSet: { member: userId }
            },
            { new: true }
        )
            .populate("host", "name email avatar")
            .populate("member", "name email avatar");

        return res.status(200).json({
            message: "Joined room successfully",
            room: updatedRoom
        });
    } catch (error) {
        console.error("Join room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function leaveRoom(req, res) {
    try {
        const roomCode = normalizeCode(req.body?.roomCode);
        const userId = req.user.id || req.user._id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required." });
        }

        const room = await roomModel.findOne({ roomCode });
        if (!room) {
            return res.status(404).json({ message: "Room not found." });
        }

        const isHost = room.host?.toString() === userId.toString();

        // Saved host rooms stay in the host's account, but go offline when the host leaves
        if (room.isSaved) {
            if (isHost) {
                cancelRoomCleanup(roomCode);
                await roomModel.findByIdAndUpdate(room._id, {
                    $set: { isActive: false, member: [] }
                });
                cleanupRoomMusicState(roomCode);

                try {
                    getIO().to(roomCode).emit("room:closed", {
                        message: "Host left the room. It remains saved in the host's account."
                    });
                } catch {
                    // Socket server not initialized or no listeners
                }

                return res.status(200).json({
                    message: "Room deactivated and saved in your account.",
                    roomDeleted: false
                });
            }

            const updatedRoom = await roomModel.findByIdAndUpdate(
                room._id,
                { $pull: { member: userId } },
                { new: true }
            )
                .populate("host", "name email avatar")
                .populate("member", "name email avatar");

            return res.status(200).json({
                message: "Left room successfully.",
                room: updatedRoom,
                roomDeleted: false
            });
        }

        // Temporary guest room: remove user and delete if empty
        const updatedRoom = await roomModel.findByIdAndUpdate(
            room._id,
            { $pull: { member: userId } },
            { new: true }
        );

        if (!updatedRoom || !updatedRoom.member || updatedRoom.member.length === 0) {
            await roomModel.findByIdAndDelete(room._id);
            cleanupRoomMusicState(roomCode);

            try {
                getIO().to(roomCode).emit("room:closed", {
                    message: "Room deleted because all members left."
                });
            } catch {
                // Ignore if IO unavailable
            }

            return res.status(200).json({
                message: "Room deleted. All users have left the room.",
                roomDeleted: true
            });
        }

        if (isHost && updatedRoom.member.length > 0) {
            updatedRoom.host = updatedRoom.member[0];
            await updatedRoom.save();
        }

        const populatedRoom = await roomModel.findById(updatedRoom._id)
            .populate("host", "name email avatar")
            .populate("member", "name email avatar");

        return res.status(200).json({
            message: "Left room successfully.",
            room: populatedRoom,
            roomDeleted: false
        });
    } catch (error) {
        console.error("Leave room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function getRoomByCode(req, res) {
    try {
        const roomCode = normalizeCode(req.params?.roomCode);
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        let room = await roomModel.findOne({ roomCode })
            .populate("host", "name email avatar")
            .populate("member", "name email avatar");

        if (!room) {
            return res.status(404).json({ message: "Active room not found" });
        }

        const hostId = room.host?._id?.toString() || room.host?.toString();
        const isHost = Boolean(hostId && userId && hostId === userId.toString());

        if (!room.isActive) {
            if (room.isSaved && isHost) {
                cancelRoomCleanup(roomCode);
                room = await roomModel.findByIdAndUpdate(
                    room._id,
                    {
                        $set: { isActive: true },
                        $addToSet: { member: userId }
                    },
                    { new: true }
                )
                    .populate("host", "name email avatar")
                    .populate("member", "name email avatar");
            } else {
                return res.status(404).json({
                    message: "This room is offline. Ask the host to open it first."
                });
            }
        }

        return res.status(200).json({
            message: "Room fetched successfully",
            room
        });
    } catch (error) {
        console.error("Get room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function deleteRoom(req, res) {
    try {
        const roomCode = normalizeCode(req.params?.roomCode);
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const room = await roomModel.findOne({ roomCode });
        if (!room) {
            return res.status(404).json({ message: "Room not found" });
        }

        if (room.host?.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Only the room host can delete this room" });
        }

        cancelRoomCleanup(roomCode);
        await roomModel.findByIdAndDelete(room._id);
        cleanupRoomMusicState(roomCode);

        try {
            getIO().to(roomCode).emit("room:closed", {
                message: "This room was permanently deleted by the host."
            });
        } catch {
            // Ignore if IO unavailable
        }

        return res.status(200).json({
            message: "Room deleted permanently",
            roomCode
        });
    } catch (error) {
        console.error("Delete room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function saveRoom(req, res) {
    try {
        const roomCode = normalizeCode(req.params?.roomCode);
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const dbUser = await userModel.findById(userId).select("isGuest");
        if (req.user.isGuest || dbUser?.isGuest) {
            return res.status(403).json({
                message: "Guest users cannot save rooms. Please sign in with Email or Google."
            });
        }

        const room = await roomModel.findOne({ roomCode });
        if (!room) {
            return res.status(404).json({ message: "Room not found" });
        }

        if (!room.isSaved) {
            return res.status(400).json({
                message: "Temporary guest rooms cannot be saved."
            });
        }

        if (room.host?.toString() === userId.toString()) {
            return res.status(200).json({
                message: "Room is already saved in your account.",
                saved: true
            });
        }

        await roomModel.findByIdAndUpdate(room._id, {
            $addToSet: { savedBy: userId }
        });

        return res.status(200).json({
            message: "Room saved to your account.",
            saved: true
        });
    } catch (error) {
        console.error("Save room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function unsaveRoom(req, res) {
    try {
        const roomCode = normalizeCode(req.params?.roomCode);
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const room = await roomModel.findOne({ roomCode });
        if (!room) {
            return res.status(404).json({ message: "Room not found" });
        }

        await roomModel.findByIdAndUpdate(room._id, {
            $pull: { savedBy: userId }
        });

        return res.status(200).json({
            message: "Room removed from your saved list.",
            saved: false
        });
    } catch (error) {
        console.error("Unsave room error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}
