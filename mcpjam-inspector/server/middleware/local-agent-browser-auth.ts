import type { Context, MiddlewareHandler } from "hono";
import { HOSTED_MODE, LOCAL_AGENT_SESSIONS_ENABLED } from "../config.js";
import { validateToken } from "../services/session-token.js";
import { isLocalhostRequest } from "../utils/localhost-check.js";
import { isAllowedRequestOrigin } from "./origin-validation.js";

/**
 * A local Playground browser proves access with the launcher's session secret,
 * independently of its cloud account. Do not extend this to remote hosts or
 * absent Origins: the same consent can authorize commands on this machine.
 */
export function isLocalAgentBrowserRequest(c: Context): boolean {
  if (HOSTED_MODE || !LOCAL_AGENT_SESSIONS_ENABLED) return false;
  const origin = c.req.header("origin");
  if (!origin || !URL.canParse(origin) || !isAllowedRequestOrigin(origin)) {
    return false;
  }
  if (
    !isLocalhostRequest(new URL(origin).hostname) ||
    !isLocalhostRequest(c.req.header("host")) ||
    !isLocalhostRequest(new URL(c.req.url).hostname)
  ) {
    return false;
  }
  const header = c.req.header("X-MCP-Session-Auth");
  return header?.startsWith("Bearer ") === true && validateToken(header.slice(7));
}

/** Keep the existing member gates for callers without local browser access. */
export function allowLocalAgentSession(memberGate: MiddlewareHandler): MiddlewareHandler {
  return (c, next) =>
    isLocalAgentBrowserRequest(c) ? next() : memberGate(c, next);
}
