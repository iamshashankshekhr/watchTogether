import mongoose from "mongoose";

async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI)
        console.log("DB Connected Successfully");
    } catch (err) {
        console.error("ERROR AAYA", err);
    }
}

export default connectDB ;