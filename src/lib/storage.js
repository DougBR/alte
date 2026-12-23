import { useSyncExternalStore } from "react";

/** A value kept in localStorage that components can subscribe to. */
export function createStored(key, initial) {
  const listeners = new Set();
  let value = initial;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved !== null) value = Array.isArray(initial) || !initial ? saved : { ...initial, ...saved };
  } catch {
    // unreadable storage: start fresh
  }
  const get = () => value;
  const set = (next) => {
    value = typeof next === "function" ? next(value) : next;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // private mode or full storage: keep it for this session only
    }
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
