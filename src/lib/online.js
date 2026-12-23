import { useCallback, useEffect, useRef, useState } from "react";
import { socketUrl } from "./api.js";

const RETRY_MS = [500, 1000, 2000, 4000];
// The server drops whoever stays quiet for 90 s, so players who vanish don't get paired with anybody.
const PING_MS = 20_000;
const FINAL_CLOSE = { 4001: "replaced", 4003: "unauthorized" };

/**
 * One socket for as long as the online screen is open. `link` is "connecting" | "open" | "replaced" | "unauthorized",
 * `state` the last word from the server about where we are, and `onEvent` gets everything that is only a moment.
 */
export function useOnline(token, onEvent) {
  const [link, setLink] = useState("connecting");
  const [state, setState] = useState(null);
  const socketRef = useRef(null);
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  });

  useEffect(() => {
    let attempt = 0;
    let retry;
    let closed = false;

    function connect() {
      const socket = new WebSocket(socketUrl);
      socketRef.current = socket;
      socket.onopen = () => socket.send(JSON.stringify({ type: "auth", token }));
      socket.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        attempt = 0;
        setLink("open");
        if (["error", "reaction", "opponent-left"].includes(message.type)) onEventRef.current(message);
        else setState({ ...message, receivedAt: Date.now() });
      };
      socket.onclose = ({ code }) => {
        if (closed) return;
        if (FINAL_CLOSE[code]) return setLink(FINAL_CLOSE[code]);
        setLink("connecting");
        retry = setTimeout(connect, RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)]);
      };
    }
    connect();
    const ping = setInterval(() => {
      const socket = socketRef.current;
      if (socket.readyState === WebSocket.OPEN) socket.send('{"type":"ping"}');
    }, PING_MS);

    return () => {
      closed = true;
      clearInterval(ping);
      clearTimeout(retry);
      const socket = socketRef.current;
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "leave" }));
      socket.close();
    };
  }, [token]);

  const send = useCallback((message) => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }, []);
  const reset = useCallback(() => setState({ type: "idle" }), []);

  return { link, state, send, reset };
}
