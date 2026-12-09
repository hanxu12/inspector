/**
 * Adds a developer's local credentials (see `local-secret-overrides.ts`) to the
 * HTTP MCP servers handed to an agent session.
 *
 * The inspector's own connections get these headers on the server, but a
 * session's server list comes from the browser, which never sees them. Without
 * this a server that works in the Inspector connects to the agent with no
 * credential and its tools are missing. Applying them here keeps the secrets on
 * the server: they go to the agent process and into no trace event.
 */
import type { AgentMcpServer } from "../../../shared/agent-session-protocol.js";
import { HOSTED_MODE } from "../../config.js";
import { logger } from "../logger.js";
import {
  localSecretHeadersFor,
  localSecretsEnabled,
  normalizeServerUrl,
  type LocalSecretOptions,
} from "../local-secret-overrides.js";

export type AgentMcpServerTransform = (
  servers: readonly AgentMcpServer[],
) => readonly AgentMcpServer[];

/** A transform with the default environment: off unless local secrets are enabled. */
export function localSecretMcpServers(
  options: Partial<LocalSecretOptions> = {},
): AgentMcpServerTransform {
  const resolved: LocalSecretOptions = {
    hostedMode: HOSTED_MODE,
    warn: (message, context) => logger.warn(message, context),
    ...options,
  };
  return (servers) => {
    if (!localSecretsEnabled(resolved)) return servers;
    return servers.map((server) => {
      if (server.type !== "http") return server;
      const local = localSecretHeadersFor(server.url, resolved);
      if (!local) return server;
      logger.info("[agent-sessions] applying local secret headers", {
        server: server.name,
        url: normalizeServerUrl(server.url),
        headerNames: Object.keys(local),
      });
      // Header names are case-insensitive: a local value replaces the
      // browser's, so a stale "authorization" cannot ride along.
      const localNames = new Set(Object.keys(local).map((n) => n.toLowerCase()));
      return {
        ...server,
        headers: [
          ...server.headers.filter((h) => !localNames.has(h.name.toLowerCase())),
          ...Object.entries(local).map(([name, value]) => ({ name, value })),
        ],
      };
    });
  };
}
