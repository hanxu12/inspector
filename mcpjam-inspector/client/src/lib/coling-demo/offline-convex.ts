import { useCallback } from "react";
import { ConvexReactClient } from "convex/react";

const OFFLINE_CONVEX_ORIGIN = "https://offline.invalid";

/**
 * WebSocket stub that stays in CONNECTING without opening a network socket.
 *
 * Used only when `isLocalDemo()` is active so components calling `useQuery` or
 * `useConvexAuth` receive a valid `ConvexReactClient` context while opening
 * zero connections to `rt.mcpjam.com`.
 */
export class InertWebSocket implements WebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  readonly url: string;
  readonly protocol = "";
  readonly extensions = "";
  readonly bufferedAmount = 0;
  binaryType: BinaryType = "blob";
  readyState: number = InertWebSocket.CONNECTING;

  onopen: ((this: WebSocket, ev: Event) => unknown) | null = null;
  onerror: ((this: WebSocket, ev: Event) => unknown) | null = null;
  onclose: ((this: WebSocket, ev: CloseEvent) => unknown) | null = null;
  onmessage: ((this: WebSocket, ev: MessageEvent) => unknown) | null = null;

  constructor(url: string | URL, _protocols?: string | string[]) {
    this.url = String(url);
  }

  send(_data: string | ArrayBufferLike | Blob | ArrayBufferView): void {}

  close(_code?: number, _reason?: string): void {
    this.readyState = InertWebSocket.CLOSED;
  }

  addEventListener(): void {}

  removeEventListener(): void {}

  dispatchEvent(_event: Event): boolean {
    return false;
  }
}

export function createDemoOfflineConvexClient(): ConvexReactClient {
  return new ConvexReactClient(OFFLINE_CONVEX_ORIGIN, {
    skipConvexDeploymentUrlCheck: true,
    unsavedChangesWarning: false,
    logger: false,
    webSocketConstructor: InertWebSocket,
  });
}

export function useOfflineConvexAuth() {
  const fetchAccessToken = useCallback(async () => null, []);
  return {
    isLoading: false,
    isAuthenticated: false,
    fetchAccessToken,
  };
}
