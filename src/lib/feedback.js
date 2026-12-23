import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { settings } from "./settings.js";

let context;
let output;

/** Browsers only allow audio after a touch or key press, so the context is created on the first one. */
function unlock() {
  if (!context) {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    output = context.createDynamicsCompressor();
    output.connect(context.destination);
  }
  if (context.state !== "running") context.resume();
}
["pointerdown", "keydown"].forEach((type) => window.addEventListener(type, unlock, { capture: true }));

function note({ from, to = from, at = 0, length = 0.15, type = "triangle", volume = 0.2 }) {
  const start = context.currentTime + at;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}

const melody = (pitches, step, options) => pitches.map((from, index) => ({ from, at: index * step, ...options }));

const SOUNDS = {
  tap: [{ from: 520, to: 440, length: 0.05, volume: 0.08 }],
  O: [{ from: 330, to: 520, length: 0.13, type: "sine", volume: 0.35 }],
  X: [
    { from: 300, to: 190, length: 0.07, type: "square", volume: 0.07 },
    { from: 260, to: 170, at: 0.08, length: 0.08, type: "square", volume: 0.07 },
  ],
  vanish: [{ from: 700, to: 180, length: 0.18, type: "sine", volume: 0.09 }],
  tick: [{ from: 1100, length: 0.035, type: "square", volume: 0.05 }],
  toast: melody([660, 880], 0.07, { length: 0.1, type: "sine", volume: 0.12 }),
  match: melody([392, 523, 784], 0.09, { length: 0.16, volume: 0.18 }),
  win: [...melody([523, 659, 784, 1047], 0.1, { length: 0.22, volume: 0.22 }), { from: 1319, at: 0.42, length: 0.5, volume: 0.2 }],
  loss: melody([392, 370, 349, 262], 0.16, { length: 0.26, volume: 0.17 }),
  draw: melody([440, 440, 330], 0.13, { length: 0.16, volume: 0.16 }),
  achievement: melody([784, 988, 1175, 1568], 0.075, { length: 0.25, type: "sine", volume: 0.16 }),
};

export function playSound(name) {
  if (settings.get().sound && context?.state === "running") SOUNDS[name].forEach(note);
}

const VIBRATIONS = { place: 12, win: [30, 50, 30, 50, 80], loss: 120, draw: [40, 40, 40] };
const NOTIFICATIONS = { win: NotificationType.Success, loss: NotificationType.Error, draw: NotificationType.Warning };

export function vibrate(kind) {
  if (!settings.get().haptics) return;
  if (!Capacitor.isNativePlatform()) return navigator.vibrate?.(VIBRATIONS[kind]);
  const done = kind === "place" ? Haptics.impact({ style: ImpactStyle.Light }) : Haptics.notification({ type: NOTIFICATIONS[kind] });
  done.catch(() => {}); // devices without a vibration motor
}
