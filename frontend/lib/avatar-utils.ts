/**
 * Shared avatar utilities for consistent initials and colors across the app
 */

const AVATAR_COLORS = [
    "bg-blue-100 text-blue-700",
    "bg-green-100 text-green-700",
    "bg-purple-100 text-purple-700",
    "bg-orange-100 text-orange-700",
    "bg-rose-100 text-rose-700",
    "bg-teal-100 text-teal-700",
];

/**
 * Get 2-letter initials from a full name
 * Safe: handles empty strings, null, and names with special characters
 */
export const getInitials = (name: string): string => {
    if (!name || name.trim().length === 0) return "?";
    return name
        .split(" ")
        .filter(w => w.length > 0)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
};

/**
 * Get a deterministic avatar color based on name hash
 * Same name always produces same color for consistency
 */
export const getAvatarColor = (name: string): string => {
    if (!name || name.length === 0) return AVATAR_COLORS[0];
    return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
};

export { AVATAR_COLORS };
