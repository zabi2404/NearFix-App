import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchAuthSession,
  signInWithRedirect,
  signOut,
} from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { backendConfigured } from "@/lib/amplify";
import { selectRole, verifiedRoles, type Role } from "@/lib/roles";
import { loadProfile, type UserProfile } from "@/data/user";

type State = {
  phase: "loading" | "signedOut" | "signedIn" | "error" | "unconfigured";
  profile: UserProfile | null;
  role: Role | null;
  groups: Role[];
  error: string | null;
};
const initial: State = {
  phase: backendConfigured ? "loading" : "unconfigured",
  profile: null,
  role: null,
  groups: [],
  error: null,
};
const Context = createContext<
  | (State & {
      refresh: (forceRefresh?: boolean) => Promise<void>;
      login: () => Promise<void>;
      logout: () => Promise<void>;
    })
  | null
>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const request = useRef(0);
  const refresh = useCallback(async (forceRefresh = false) => {
    if (!backendConfigured) return;
    const sequence = ++request.current;
    const apply = (next: State) => {
      if (sequence === request.current) setState(next);
    };
    try {
      const session = await fetchAuthSession({ forceRefresh });
      if (!session.tokens) {
        apply({ ...initial, phase: "signedOut" });
        return;
      }
      const groups = verifiedRoles(
        session.tokens.idToken?.payload["cognito:groups"],
      );
      const profile = await loadProfile();
      const role = selectRole(groups, profile.activeRole);
      if (!role) throw new Error("Your account has no valid NearFix role.");
      if (profile.status === "SUSPENDED")
        throw new Error("Your account is suspended. Contact NearFix support.");
      apply({ phase: "signedIn", role, groups, profile, error: null });
    } catch (error) {
      apply({
        ...initial,
        phase: "error",
        error:
          error instanceof Error
            ? error.message
            : "Unable to restore your session.",
      });
    }
  }, []);
  useEffect(() => {
    if (!backendConfigured) return;
    const stop = Hub.listen("auth", ({ payload }) => {
      if (payload.event === "signedOut") {
        ++request.current;
        setState({ ...initial, phase: "signedOut" });
      }
      if (
        payload.event === "signedIn" ||
        payload.event === "signInWithRedirect" ||
        payload.event === "tokenRefresh"
      )
        void refresh();
      if (
        payload.event === "signInWithRedirect_failure" ||
        payload.event === "tokenRefresh_failure"
      ) {
        ++request.current;
        setState({
          ...initial,
          phase: "error",
          error: "Authentication could not be completed. Please try again.",
        });
      }
    });
    void refresh();
    return () => {
      ++request.current;
      stop();
    };
  }, [refresh]);
  const login = async () => {
    if (!backendConfigured)
      throw new Error(
        "Add amplify_outputs.json from the deployed web backend first.",
      );
    await signInWithRedirect({ provider: "Google" });
    await refresh();
  };
  const logout = async () => {
    await signOut();
    ++request.current;
    setState({ ...initial, phase: "signedOut" });
  };
  return (
    <Context.Provider value={{ ...state, refresh, login, logout }}>
      {children}
    </Context.Provider>
  );
}
export const useSession = () => {
  const value = useContext(Context);
  if (!value) throw new Error("SessionProvider is missing.");
  return value;
};
