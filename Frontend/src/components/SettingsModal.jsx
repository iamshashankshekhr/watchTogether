import { useState } from "react";
import { updateProfileName } from "../features/auth/services/authService";
import { renameRoom } from "../features/room/services/roomService";

/**
 * Shared dark frosted settings modal for updating user display name and jam name(s).
 */
const SettingsModal = ({
    onClose,
    user,
    onUserUpdated,
    // Optional room context (used inside RoomPage)
    roomCode,
    roomName,
    canRenameJam = false,
    onRoomRenamed,
    // Optional dashboard context (used inside HomePage)
    hostedRooms = [],
    onHostedRoomRenamed
}) => {
    const initialUserName = user?.name || "";
    const [displayName, setDisplayName] = useState(initialUserName);

    const hasHostedList = !roomCode && Array.isArray(hostedRooms) && hostedRooms.length > 0;
    const [selectedCode, setSelectedCode] = useState(
        roomCode || (hasHostedList ? hostedRooms[0].roomCode : "")
    );

    const initialJamName = roomCode
        ? (roomName || "")
        : (hasHostedList ? (hostedRooms[0].name || "") : "");
    const [jamName, setJamName] = useState(initialJamName);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const handleSelectHostedRoom = (nextCode) => {
        setSelectedCode(nextCode);
        const match = hostedRooms.find((r) => r.roomCode === nextCode);
        setJamName(match?.name || "");
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const trimmedName = displayName.trim();
        if (!trimmedName) {
            setError("Your name cannot be empty.");
            return;
        }

        const activeCode = roomCode || selectedCode;
        const canEditJam = Boolean(activeCode) && (roomCode ? canRenameJam : true);
        const trimmedJam = jamName.trim();
        if (canEditJam && !trimmedJam) {
            setError("Jam name cannot be empty.");
            return;
        }

        setSaving(true);
        setError("");

        try {
            if (trimmedName !== initialUserName) {
                const profileRes = await updateProfileName(trimmedName);
                onUserUpdated?.(profileRes?.user?.name || trimmedName);
            }

            if (canEditJam && trimmedJam !== (roomCode ? (roomName || "") : (hostedRooms.find((r) => r.roomCode === activeCode)?.name || ""))) {
                await renameRoom(activeCode, trimmedJam);
                if (roomCode) {
                    onRoomRenamed?.(trimmedJam);
                } else {
                    onHostedRoomRenamed?.(activeCode, trimmedJam);
                }
            }

            onClose();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to save settings.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="am-modal-overlay" onClick={onClose}>
            <form
                className="am-modal-card"
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleSave}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                    <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#ffffff", margin: 0 }}>
                        Settings
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="am-circle-btn"
                        aria-label="Close settings"
                        style={{ width: "30px", height: "30px", fontSize: "0.9rem" }}
                    >
                        ✕
                    </button>
                </div>

                {error && (
                    <div
                        style={{
                            padding: "9px 12px",
                            borderRadius: "10px",
                            background: "rgba(255, 69, 58, 0.14)",
                            border: "1px solid rgba(255, 69, 58, 0.35)",
                            color: "#ff6961",
                            fontSize: "0.82rem"
                        }}
                    >
                        {error}
                    </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                        Your Name
                    </label>
                    <input
                        type="text"
                        className="input-field"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Enter your display name"
                        maxLength={40}
                    />
                </div>

                {roomCode && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                            Jam Name (#{roomCode})
                        </label>
                        <input
                            type="text"
                            className="input-field"
                            value={jamName}
                            onChange={(e) => setJamName(e.target.value)}
                            placeholder="Enter jam name"
                            maxLength={50}
                            disabled={!canRenameJam}
                            style={!canRenameJam ? { opacity: 0.6, cursor: "not-allowed" } : undefined}
                        />
                        {!canRenameJam && (
                            <span style={{ fontSize: "0.72rem", color: "#8e8e93" }}>
                                Only the host can rename this jam.
                            </span>
                        )}
                    </div>
                )}

                {hasHostedList && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                            Rename Hosted Jam
                        </label>
                        {hostedRooms.length > 1 && (
                            <select
                                className="input-field"
                                value={selectedCode}
                                onChange={(e) => handleSelectHostedRoom(e.target.value)}
                            >
                                {hostedRooms.map((r) => (
                                    <option key={r.roomCode} value={r.roomCode} style={{ background: "#141418" }}>
                                        #{r.roomCode} — {r.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        <input
                            type="text"
                            className="input-field"
                            value={jamName}
                            onChange={(e) => setJamName(e.target.value)}
                            placeholder="Enter new jam name"
                            maxLength={50}
                        />
                    </div>
                )}

                <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-secondary"
                        style={{ flex: 1, borderRadius: "999px" }}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="btn btn-neon"
                        style={{ flex: 1, borderRadius: "999px" }}
                    >
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default SettingsModal;
