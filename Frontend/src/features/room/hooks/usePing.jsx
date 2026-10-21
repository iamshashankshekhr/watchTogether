import { useState, useEffect } from "react";
import apiClient from "../../../api/axios";

export const usePing = () => {
    const [ping, setPing] = useState(null);

    useEffect(() => {
        const measurePing = async () => {
            const start = performance.now(); // High precision JS timer
            try {
                await apiClient.get("/ping"); // Calls /api/ping
                const end = performance.now();
                setPing(Math.round(end - start)); // Round-trip latency in ms
            } catch (err) {
                console.error("Ping error:", err);
            }
        };

        measurePing();
        const intervalId = setInterval(measurePing, 3000);

        return () => {
            clearInterval(intervalId);
        };
    }, []); // Dependency array: run once on mount

    return ping;
};

export default usePing;
