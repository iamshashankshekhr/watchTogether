import {parseCookie} from "cookie";
import jwt from "jsonwebtoken"


export async function socketMiddleware(socket, next) {
    
    try {
        const rawCookie = socket.handshake.headers.cookie;

        let token = null;

        //  Extract token from browser cookies (if available)

        if(rawCookie){
            const parseCookies = parseCookie(rawCookie);
            token = parseCookies?.token;
        }





        //  Fallback: also check

        if(!token && socket.handshake.auth?.token){
            token = socket.handshake.auth.token;
        }

        // Reject if no token was found
        if (!token) {
            return next(new Error("Authentication error: No token provided"));
        }

        // Verifying JWT token

        const decoded = jwt.verify(token,process.env.JWT_SECRET)


        //Attach decoded user info to the socket instance (id, isGuest)

        socket.user = decoded


        // Allow connection to proceed

        next()


    } catch (error) {
        return next(new Error("Authentication error: Invalid or expired token"));
    }
}