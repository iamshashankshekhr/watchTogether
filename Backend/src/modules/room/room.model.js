import mongoose, { Schema } from "mongoose";

const roomSchema = new mongoose.Schema(
    {
        roomCode: {
            type: String,
            unique: true,
            required: [true, "Room code is required"],
            trim: true,
            index: true,
            uppercase: true
        },
        host: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Host is required"]
        },
        members: [
            {
                type: Schema.Types.ObjectId,
                ref: "User"
            }
        ],
        isActive: {
            type: Boolean,
            default: true
        },
        currentVideo: {
            videoId: {
                type: String,
                default: ""
            },
            title: {
                type: String,
                default: ""
            },
            playing: {
                type: Boolean,
                default: false
            },
            currentTime: {
                type: Number,
                default: 0
            }
        }
    },
    {
        timestamps: true
    }
);

const roomModel = mongoose.model("Room", roomSchema);

export default roomModel;
