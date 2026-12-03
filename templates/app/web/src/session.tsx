import { createContext, useContext } from "react";

export interface Session {
  subject: string | null;
  login(): Promise<unknown>;
  logout(): Promise<unknown> | void;
  token(): Promise<string>;
}

// undefined: provider unconfigured; null: provider is initializing.
export const SessionContext = createContext<Session | null | undefined>(
  undefined,
);
export const useSession = () => useContext(SessionContext);
