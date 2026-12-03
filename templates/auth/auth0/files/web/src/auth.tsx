import type { PropsWithChildren } from "react";
import { Auth0Provider, useAuth0 } from "@auth0/auth0-react";
import { SessionContext } from "./session";

function Bridge({ children }: PropsWithChildren) {
  const sdk = useAuth0();
  return (
    <SessionContext.Provider
      value={
        sdk.isLoading
          ? null
          : {
              subject: sdk.isAuthenticated ? (sdk.user?.sub ?? null) : null,
              login: () => sdk.loginWithRedirect(),
              logout: () =>
                sdk.logout({ logoutParams: { returnTo: location.origin } }),
              token: async () => {
                const token = await sdk.getAccessTokenSilently();
                if (!token) throw new Error("Session unavailable");
                return token;
              },
            }
      }
    >
      {children}
    </SessionContext.Provider>
  );
}
export function Auth({ children }: PropsWithChildren) {
  const {
    VITE_AUTH_DOMAIN: domain,
    VITE_AUTH_CLIENT_ID: clientId,
    VITE_AUTH_AUDIENCE: audience,
  } = import.meta.env;
  if (!domain || !clientId || !audience) return children;
  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{ audience, redirect_uri: location.origin }}
    >
      <Bridge>{children}</Bridge>
    </Auth0Provider>
  );
}
