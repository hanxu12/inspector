/**
 * Who may be handed the session token in a public demo. That is every
 * browser that reaches the demo's own HTTPS origin.
 *
 * The launcher opts in with `--public`, which sets `MCPJAM_DEMO_PUBLIC`.
 * Everyone who opens the address then uses Inspector, its credentials and,
 * with `--agents`, agents on this machine, without an access link. Every other
 * condition matches the private demo: the request names the demo's public
 * host over HTTPS, forwarding headers name nothing else, and an `Origin`,
 * when sent, is that origin, so another site cannot read the token.
 */
import type { Context } from "hono";

export function mayHandOffPublicDemoToken(
  c: Context,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const publicOrigin = env.MCPJAM_PUBLIC_ORIGIN;
  if (
    env.MCPJAM_LOCAL_DEMO !== "true" ||
    env.MCPJAM_DEMO_PUBLIC !== "true" ||
    env.VITE_MCPJAM_HOSTED_MODE === "true" ||
    !publicOrigin ||
    !URL.canParse(publicOrigin)
  ) {
    return false;
  }
  const url = new URL(publicOrigin);
  if (url.protocol !== "https:" || url.origin !== publicOrigin) return false;
  const origin = c.req.header("origin");
  const forwardedHost = c.req.header("x-forwarded-host");
  return (
    c.req.header("host") === url.host &&
    c.req.header("x-forwarded-proto") === "https" &&
    (forwardedHost === undefined || forwardedHost === url.host) &&
    (origin === undefined || origin === publicOrigin)
  );
}
