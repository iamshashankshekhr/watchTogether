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
            unique: true,
            lowercase: true,
            trim: true,
            sparse: true,
            required: function (){
                return !this.isGuest;
            }
        },
        password: {
            type: String,
            required: function(){
                return !this.isGuest
            }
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
