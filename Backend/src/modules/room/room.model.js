import mongoose, { Schema } from "mongoose";

const trackSchema = new mongoose.Schema(
    {
        id: { type: Schema.Types.Mixed, required: true },
        source: { type: String, default: "jiosaavn" },
        videoId: { type: String, default: "" },
        title: { type: String, default: "" },
        artist: { type: String, default: "" },
        album: { type: String, default: "" },
        image: { type: String, default: "" },
        duration: { type: String, default: "" },
        src: { type: String, default: "" }
    },
    { _id: false }
);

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
        name: {
            type: String,
            trim: true,
            default: "My Jam Room",
            maxlength: 50
        },
        host: {
            type: Schema.Types.ObjectId,
            ref: "User",
            index: true
        },
        member: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
                default: []
            }
        ],
        savedBy: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
                index: true
            }
        ],
        isSaved: {
            type: Boolean,
            default: false
        },
        isActive: {
            type: Boolean,
            default: true
        },
        tracks: {
            type: [trackSchema],
            default: []
        },
        currentTrackIndex: {
            type: Number,
            default: 0
        },
        permission: {
            type: String,
            enum: ["admins", "everyone"],
            default: "admins"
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

const roomModel = mongoose.model("room", roomSchema);

export default roomModel;
