import roomModel from "./room.model.js";
import { generateRoomCode } from "./room.utils.js";




export async function createRoom(req,res) {
    
    try {
        

        const hostId = req.user.id;


        if(!hostId){
            return res.status(401).json({
                message: "Unauthorized: User not found in session"
            });
        }

        let roomCode = ""
        let isUnique = false;
        let attempt = 0;

        while(!isUnique && attempt < 10 ){
            roomCode = generateRoomCode();
            const existingRoom = await roomModel.findOne({
                roomCode
            })
            if(!existingRoom){
                isUnique = true;
            }
            attempt++
        }

        if(!isUnique){
            return res.status(500).json({
                message: "Failed to generate a unique room code. Please try again."
            })
        }

        const {videoId, title} = req.body || {};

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