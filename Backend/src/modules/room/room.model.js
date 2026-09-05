import mongoose, { Schema } from "mongoose";

const roomSchema = new mongoose.Schema(
    {
        roomCode: {
            type: String,
            unique: true,
            required: true,
            trim: true,
            index: true,
            uppercase: true
        },
        host: {
            type: Schema.Types.ObjectId,
            ref: "User"
        },
        member: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
                default: []
            }
        ],
        isActive: {
            type: Boolean,
            default: true
        },
        currentVideo: {
            videoId: {
                type: String,
                required: true,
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

const roomModel = mongoose.model("room", roomSchema);

export default roomModel;
