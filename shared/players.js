export const AVATARS = ["🦜", "🐆", "🦥", "🐊", "🦦", "🐒", "🦩", "🐢", "👵", "🤠", "👽", "🤖", "🥥", "⚽", "🎸", "🌶️"];
export const BOT_AVATAR = { low: "🌱", middle: "⭐", high: "🔥", super: "🧠" };
export const REACTIONS = ["👏", "😂", "😱", "🤔", "😭", "🔥"];

const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,14}[\p{L}\p{N}]$/u;

export const cleanName = (name) => (typeof name === "string" ? name.normalize("NFC").trim().replace(/\s+/g, " ") : "");
export const isValidName = (name) => NAME_PATTERN.test(name);
