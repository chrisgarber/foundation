import { useEffect, useState, type PropsWithChildren } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import { SessionContext } from "./session";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env;
const client = url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;

export function Auth({children}: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  return <SessionContext.Provider value={client ? {
    signedIn: !!session,
    login: async () => {
      const {error} = await client.auth.signInWithOAuth({provider: "github", options: {redirectTo: location.origin}});
      if (error) throw error;
    },
    logout: async () => { const {error} = await client.auth.signOut(); if (error) throw error; },
    token: async () => {
      const {data, error} = await client.auth.getSession();
      if (error || !data.session) throw new Error("Session unavailable");
      return data.session.access_token;
    },
  } : null}>{children}</SessionContext.Provider>;
}
