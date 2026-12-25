import { WebrtcProvider } from "y-webrtc";
import * as Y from "yjs";
import { appConfig } from "../../shared/config";
import { loadIceServers, loadSignalingUrl } from "./iceConfig";

export type RoomSync = {
  doc: Y.Doc;
  provider: WebrtcProvider | null;
  signalingUrl: string;
  peerId: string;
};

/** Each phone keeps a copy of the room, so the list and the past weeks are still there next week. */
function keepCopy(doc: Y.Doc, key: string): void {
  try {
    const saved = localStorage.getItem(key);
    if (saved)
      Y.applyUpdate(
        doc,
        Uint8Array.from(atob(saved), (char) => char.charCodeAt(0)),
      );
  } catch (err) {
    console.warn("[sync] the saved copy could not be read:", err);
  }
  doc.on("update", () => {
    try {
      const bytes = Array.from(Y.encodeStateAsUpdate(doc), (byte) => String.fromCharCode(byte));
      localStorage.setItem(key, btoa(bytes.join("")));
    } catch {
      /* private mode or no space left: the room still works while a phone is in it */
    }
  });
}

export function createRoomSync(roomId: string): RoomSync {
  const doc = new Y.Doc();
  keepCopy(doc, `${appConfig.storagePrefix}:copy:${roomId}`);
  let provider: WebrtcProvider | null = null;

  const signalingUrl = loadSignalingUrl();
  const iceServers = loadIceServers();
  const fullRoom = `${appConfig.storagePrefix}:${roomId}`;

  try {
    provider = new WebrtcProvider(fullRoom, doc, {
      signaling: [signalingUrl],
      peerOpts: { config: { iceServers } },
    });
  } catch (err) {
    console.error("[sync] WebrtcProvider failed:", err);
  }

  // The others ignore the very first sign of life of a phone and would count it only 15 seconds later.
  provider?.awareness.setLocalStateField("here", true);

  const peerId =
    (
      provider as unknown as { awareness?: { clientID: number } } | null
    )?.awareness?.clientID?.toString() ?? crypto.randomUUID();

  return { doc, provider, signalingUrl, peerId };
}
