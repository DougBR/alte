import { useSyncExternalStore } from "react";
import { playSound } from "./feedback.js";

const VISIBLE_MS = 3600;
const VISIBLE_WHILE_OTHERS_WAIT_MS = 1900;
const listeners = new Set();
let queue = [];
let timer;
let nextId = 1;

function update(next) {
  const previous = queue[0];
  queue = next;
  const [current] = queue;
  if (current && current !== previous && current.sound) playSound(current.sound);
  clearTimeout(timer);
  if (current) timer = setTimeout(() => dismiss(current.id), queue.length > 1 ? VISIBLE_WHILE_OTHERS_WAIT_MS : VISIBLE_MS);
  listeners.forEach((listener) => listener());
}

export const dismiss = (id) => update(queue.filter((item) => item.id !== id));

/** One toast shows at a time, so they never cover the score. tone: "info" | "good" | "bad" | "gold". */
export function toast({ icon, title, text, tone = "info", sound = "toast" }) {
  if (queue.some((item) => item.title === title)) return;
  update([...queue, { id: nextId++, icon, title, text, tone, sound }]);
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useToast = () => useSyncExternalStore(subscribe, () => queue[0]);
