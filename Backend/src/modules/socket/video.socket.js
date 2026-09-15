import roomModel from "../room/room.model.js";






export async function registerVideoHandler(io, socket) {

    // Handle Video Play
   socket.on("video:play", ({ roomCode, currentTime }) => {
    // Broadcasts to everyone in the room EXCEPT the sender
    socket.to(roomCode).emit("video:play", { currentTime });
  });

  // Handle Video Pause
  socket.on("video:pause", ({ roomCode, currentTime }) => {
    // Broadcasts to everyone in the room EXCEPT the sender
    socket.to(roomCode).emit("video:pause", { currentTime });
  });


  // Handle Video Seek
  socket.on("video:seek", ({ roomCode, currentTime }) => {
    // Broadcasts new timestamp so all players jump to the exact same second
    socket.to(roomCode).emit("video:seek", { currentTime });
  });


  // Handle Video Change

  socket.on("video:change",async ( {roomCode,videoId,title} ) =>{

    try {

        //Update creent video on MongoDB

        await roomModel.findOneAndUpdate(

            { roomCode: roomCode },
        { currentVideo: { videoId, title } }

        )

        // Uses io.to(...) to notify EVERYONE including the sender 

        io.to(roomCode).emit("video:change", { videoId, title });
        
    } catch (error) {
        console.error("Database error updating video:", error);
        
    }
  })

  // Late Joiner Catch-up Request
  socket.on("sync:request", ({ roomCode }) => {
    // Asks an existing member in the room to share their time, passing along the new user's ID
    socket.to(roomCode).emit("sync:request", { requesterId: socket.id });
  });

  //  Existing Member Catch-up Response
  
  socket.on("sync:response", ({ requesterId, currentTime, playing }) => {
 // Sends the timestamp directly to the requester's private socket ID
    io.to(requesterId).emit("sync:init", { currentTime, playing });
  });

    
}