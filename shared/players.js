export const AVATARS = ["🦜", "🐆", "🦥", "🐊", "🦦", "🐒", "🦩", "🐢", "👵", "🤠", "👽", "🤖", "🥥", "⚽", "🎸", "🌶️"];
export const BOT_AVATAR = { low: "🌱", middle: "⭐", high: "🔥", super: "🧠" };
export const REACTIONS = ["👏", "😂", "😱", "🤔", "😭", "🔥"];

// Vowel signs, as in प्रिया, are marks of their own script; marks any letter can carry are left out, as they pile up.
const MARK = String.raw`(?!\p{Script=Inherited})\p{M}`;
const NAME_PATTERN = new RegExp(String.raw`^(?=.{2,16}$)[\p{L}\p{N}](?:[\p{L}\p{N} _.-]|${MARK})*(?:[\p{L}\p{N}]|${MARK})$`, "u");

export const cleanName = (name) => (typeof name === "string" ? name.normalize("NFC").trim().replace(/\s+/g, " ") : "");
export const isValidName = (name) => NAME_PATTERN.test(name);
