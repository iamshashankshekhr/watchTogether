import crypto from "crypto";

const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateRoomCode(length = 6) {
    let result = "";
    const randomBytes = crypto.randomBytes(length);

    for (let i = 0; i < length; i++) {
        const randomIndex = randomBytes[i] % CHARACTERS.length;
        result += CHARACTERS[randomIndex];
    }

    return result;
}
