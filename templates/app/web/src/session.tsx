import { createContext, useContext } from "react";

export interface Session {
  signedIn: boolean;
  login(): Promise<unknown>;
  logout(): Promise<unknown> | void;
  token(): Promise<string>;
}
export const SessionContext = createContext<Session | null>(null);
export const useSession = () => useContext(SessionContext);
