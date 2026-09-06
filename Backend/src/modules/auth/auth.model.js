import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            sparse: true
        },
        password: {
            type: String,
            required: [true, "Password is required"]
        },
        avatar: {
            type: String,
            default: ""
        },
        isGuest: {
            type: Boolean,
            default: false
        },
        guestExpiresAt: {
            type: Date
        }
    },
    {
        timestamps: true
    }
);

const userModel = mongoose.model("User", userSchema);

export default userModel;
