import { createContext, useContext, type ComponentProps } from "react";
import {
  AuthKitError,
  AuthKitProvider as UpstreamAuthKitProvider,
  LoginRequiredError,
  getClaims,
  useAuth as useUpstreamAuth,
  type User,
} from "@workos-inc/authkit-react/dist/index";
import { isLocalDemo } from "@/lib/runtime-config";

type AuthHookValue = ReturnType<typeof useUpstreamAuth>;

const OFFLINE_AUTH_VALUE: AuthHookValue = {
  isLoading: false,
  user: null,
  role: null,
  roles: null,
  organizationId: null,
  permissions: [],
  featureFlags: [],
  impersonator: null,
  authenticationMethod: null,
  signIn: async () => {},
  signUp: async () => {},
  getUser: () => null,
  getAccessToken: () => Promise.reject(new LoginRequiredError()),
  switchToOrganization: async () => undefined,
  signOut: async () => {},
  getSignInUrl: async () => "",
  getSignUpUrl: async () => "",
};

const OfflineAuthContext = createContext<AuthHookValue | null>(null);

/**
 * Provider seam for WorkOS AuthKit.
 *
 * When `localDemo` is active (`MCPJAM_LOCAL_DEMO=true`), the demo runs
 * standalone without talking to WorkOS or `login.mcpjam.com`. Outside
 * `localDemo`, this delegates unchanged to `@workos-inc/authkit-react`.
 */
export function AuthKitProvider(
  props: ComponentProps<typeof UpstreamAuthKitProvider>,
) {
  if (isLocalDemo()) {
    return (
      <OfflineAuthContext.Provider value={OFFLINE_AUTH_VALUE}>
        {props.children}
      </OfflineAuthContext.Provider>
    );
  }
  return <UpstreamAuthKitProvider {...props} />;
}

export function useAuth(): AuthHookValue {
  const offline = useContext(OfflineAuthContext);
  if (offline !== null) {
    return offline;
  }
  return useUpstreamAuth();
}

export { AuthKitError, LoginRequiredError, getClaims };
export type { User };
