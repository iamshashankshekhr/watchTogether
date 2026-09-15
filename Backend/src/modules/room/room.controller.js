import roomModel from "./room.model.js";
import { generateRoomCode } from "./room.utils.js";
import { getIO } from "../socket/index.js";





export async function createRoom(req, res) {

    try {


        const hostId = req.user.id;


        if (!hostId) {
            return res.status(401).json({
                message: "Unauthorized: User not found in session"
            });
        }

        let roomCode = ""
        let isUnique = false;
        let attempt = 0;

        while (!isUnique && attempt < 10) {
            roomCode = generateRoomCode();
            const existingRoom = await roomModel.findOne({
                roomCode
            })
            if (!existingRoom) {
                isUnique = true;
            }
            attempt++
        }

        if (!isUnique) {
            return res.status(500).json({
                message: "Failed to generate a unique room code. Please try again."
            })
        }

        const { videoId, title } = req.body || {};

        const newRoom = await roomModel.create({
            roomCode,
            host: hostId,
            member: [hostId],
            isActive: true,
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

export async function joinRoom(req, res) {
    try {
        const { roomCode } = req.body;
        const userId = req.user.id;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const updatedRoom = await roomModel.findOneAndUpdate(
            { roomCode, isActive: true },
            { $addToSet: { member: userId } },
            { new: true }
        )
        .populate('host', 'name email avatar')
        .populate('member', 'name email avatar');

        if (!updatedRoom) {
            return res.status(404).json({ message: "Active room not found" });
        }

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
        const { roomCode } = req.body;
        const userId = req.user.id || req.user._id;

        if (!roomCode) {
            return res.status(400).json({ message: 'Room code is required.' });
        }

        const room = await roomModel.findOne({ roomCode, isActive: true });

        if (!room) {
            return res.status(404).json({ message: 'Active room not found.' });
        }

        const isHost = room.host.toString() === userId.toString();

        if (isHost) {
            // Host leaving: permanently delete the room from the database
            await roomModel.findByIdAndDelete(room._id);

            // Notify all members still connected via socket that the room is gone
            try {
                getIO().to(roomCode).emit("room:closed", {
                    message: "The host has ended the room."
                });
            } catch (_) {
                // Socket server may not be initialized in test environments — safe to ignore
            }

            return res.status(200).json({
                message: "Room deleted. Host has left and the room has been closed.",
            });
        }

        // Regular member leaving: remove from members list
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
        const { roomCode } = req.params;

        if (!roomCode) {
            return res.status(400).json({ message: "Room code is required" });
        }

        const room = await roomModel.findOne({ roomCode, isActive: true })
            .populate("host", "name email avatar")
            .populate("member", "name email avatar");

        if (!room) {
            return res.status(404).json({ message: "Active room not found" });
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