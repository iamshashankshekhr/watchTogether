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
                return !this.isGuest && !this.googleId;
            }
        },
        googleId: {
            type: String,
            default: ""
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

// TTL index: MongoDB will automatically delete guest user documents
// once their guestExpiresAt date has passed (checked every ~60 seconds)
userSchema.index({ guestExpiresAt: 1 }, { expireAfterSeconds: 0 });

const userModel = mongoose.model("User", userSchema);

export default userModel;
