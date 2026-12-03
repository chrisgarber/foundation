import type { PropsWithChildren } from "react";
import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { SessionContext } from "./session";

function Bridge({ children }: PropsWithChildren) {
  const sdk = useAuth();
  return (
    <SessionContext.Provider
      value={
        sdk.isLoading
          ? null
          : {
              subject: sdk.user
                ? JSON.stringify([sdk.user.id, sdk.organizationId])
                : null,
              login: () => sdk.signIn(),
              logout: () => sdk.signOut(),
              token: () => sdk.getAccessToken(),
            }
      }
    >
      {children}
    </SessionContext.Provider>
  );
}
export function Auth({ children }: PropsWithChildren) {
  const {
    VITE_WORKOS_CLIENT_ID: clientId,
    VITE_WORKOS_AUTH_HOST: apiHostname,
  } = import.meta.env;
  if (!clientId) return children;
  return (
    <AuthKitProvider
      clientId={clientId}
      apiHostname={apiHostname || undefined}
      redirectUri={location.origin}
      devMode={import.meta.env.DEV}
    >
      <Bridge>{children}</Bridge>
    </AuthKitProvider>
  );
}
