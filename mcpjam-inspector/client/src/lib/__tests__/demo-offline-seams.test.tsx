import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConvexProviderWithAuth, useConvexAuth } from "convex/react";
import {
  AuthKitProvider,
  LoginRequiredError,
  useAuth,
} from "../auth/authkit-react-entry";
import { startWorkosAuth } from "../auth/workos-auth-start";
import {
  createDemoOfflineConvexClient,
  useOfflineConvexAuth,
} from "../coling-demo/offline-convex";

function Probe() {
  const auth = useAuth();
  const convexAuth = useConvexAuth();
  return (
    <div
      data-testid="probe"
      data-auth-loading={String(auth.isLoading)}
      data-user={auth.user ? "signed-in" : "none"}
      data-convex-loading={String(convexAuth.isLoading)}
      data-convex-authed={String(convexAuth.isAuthenticated)}
    />
  );
}

afterEach(() => {
  delete window.__MCP_RUNTIME_CONFIG__;
});

describe("COLING demo offline provider seams", () => {
  it("short-circuits WorkOS and Convex synchronously when localDemo is active", async () => {
    window.__MCP_RUNTIME_CONFIG__ = { localDemo: true };
    const client = createDemoOfflineConvexClient();
    let capturedAuth: ReturnType<typeof useAuth> | null = null;

    function Capture() {
      capturedAuth = useAuth();
      return <Probe />;
    }

    render(
      <AuthKitProvider clientId="">
        <ConvexProviderWithAuth client={client} useAuth={useOfflineConvexAuth}>
          <Capture />
        </ConvexProviderWithAuth>
      </AuthKitProvider>,
    );

    const el = screen.getByTestId("probe");
    expect(el.dataset.authLoading).toBe("false");
    expect(el.dataset.user).toBe("none");
    expect(el.dataset.convexLoading).toBe("false");
    expect(el.dataset.convexAuthed).toBe("false");

    await expect(capturedAuth!.getAccessToken()).rejects.toBeInstanceOf(
      LoginRequiredError,
    );

    const startSpy = vi.fn();
    expect(await startWorkosAuth(startSpy, "https://inspector.hanxu.dev")).toBe(
      "blocked",
    );
    expect(startSpy).not.toHaveBeenCalled();
  });
});
