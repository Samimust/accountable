// The auth context: who is signed in, and how to sign in and out. It owns the
// Supabase session, derives a display name and initials for the shell, and
// wires the API layer so every request carries the access token and a 401
// drops the app back to the sign-in screen (see docs/specs/accounts.md).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getSession,
  onAuthChange,
  signInWithPassword,
  signOut as supabaseSignOut,
  type Session,
} from "./supabase";
import { setAuthHandlers } from "./api";

/** The signed-in user, as the app needs them: the Supabase id, the email, and display bits. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  initials: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  /** The display name of the signed-in user, or an empty string when signed out. */
  name: string;
  /** One or two initials for the avatar, or an empty string when signed out. */
  initials: string;
  /** True until the initial session lookup settles, so the gate can wait. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * A display label for a record's who-added / who-last-changed id: the
   * signed-in person's own name when the id is theirs, otherwise a short,
   * stable label derived from the id (see addedByLabel).
   */
  labelForUser: (userId: string | null | undefined) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Supabase stores a chosen display name under user_metadata; fall back to the email's local part. */
function displayNameFromSession(session: Session): string {
  const metadata = session.user.user_metadata as { name?: unknown; full_name?: unknown };
  const fromMetadata = metadata?.name ?? metadata?.full_name;
  if (typeof fromMetadata === "string" && fromMetadata.trim()) {
    return fromMetadata.trim();
  }
  const email = session.user.email ?? "";
  const localPart = email.split("@")[0] ?? "";
  return localPart || email;
}

/** Up to two initials from a display name: "Sam Rivera" → "SR", "sam" → "S". */
export function initialsFromName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "";
  }
  const letters = words.length === 1 ? [words[0][0]] : [words[0][0], words[words.length - 1][0]];
  return letters.join("").toUpperCase();
}

// How many leading characters of a user id the fallback label keeps. Enough to
// stay distinct between seeded accounts without showing the whole opaque id.
const USER_LABEL_PREFIX_LENGTH = 8;

/**
 * A display label for a record's created_by / updated_by id. The id holds a
 * Supabase user id (a UUID) or the seed id, as plain text — there is no users
 * table to look names up in (see docs/specs/accounts.md). So: the signed-in
 * person's own name when the id is theirs, otherwise a short, stable label
 * derived from the id. The same id always yields the same label.
 */
export function addedByLabel(
  userId: string | null | undefined,
  currentUser: AuthUser | null,
): string {
  if (!userId) {
    return "Unknown";
  }
  if (currentUser && userId === currentUser.id) {
    return currentUser.name;
  }
  const head = userId.slice(0, USER_LABEL_PREFIX_LENGTH);
  const truncated = userId.length > USER_LABEL_PREFIX_LENGTH;
  return `user-${head}${truncated ? "…" : ""}`;
}

function userFromSession(session: Session | null): AuthUser | null {
  if (!session) {
    return null;
  }
  const name = displayNameFromSession(session);
  return {
    id: session.user.id,
    email: session.user.email ?? "",
    name,
    initials: initialsFromName(name),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // The API layer reads the access token through this ref, which we update in
  // the render body (not an effect) so it reflects the current session *before*
  // any child renders. React runs child effects before parent effects, so a
  // child query firing in the same commit as a sign-in (or on first mount with a
  // stored session) would otherwise read a stale, empty token, get a 401 and
  // tear the session down.
  const sessionRef = useRef<Session | null>(session);
  sessionRef.current = session;
  const handlersRegisteredRef = useRef(false);

  // Wire the handlers synchronously during render, before children render, with
  // stable closures over the ref. getAccessToken therefore always returns the
  // latest session's token; onUnauthorized drops the session so a rejected token
  // returns the user to the sign-in screen. Registering once keeps render pure of
  // repeated side effects; the closures never go stale because they read the ref.
  if (!handlersRegisteredRef.current) {
    handlersRegisteredRef.current = true;
    setAuthHandlers({
      getAccessToken: () => sessionRef.current?.access_token ?? null,
      onUnauthorized: () => setSession(null),
    });
  }

  // Resolve the existing session on load, then follow sign-in/out changes.
  useEffect(() => {
    let active = true;
    getSession()
      .then((current) => {
        if (active) {
          setSession(current);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    const unsubscribe = onAuthChange((next) => {
      if (active) {
        setSession(next);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const next = await signInWithPassword(email, password);
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    // Clear the local session even if Supabase's logout call fails (e.g. the
    // network is down): the user asked to sign out, so the app must return to
    // the sign-in screen rather than leave them apparently signed in. The
    // failure is logged, not rethrown, since there is no sign-out error UI and
    // an uncaught rejection would surface as a console error on every such call.
    try {
      await supabaseSignOut();
    } catch (error) {
      console.error("Supabase sign-out failed; clearing the session anyway", error);
    }
    setSession(null);
  }, []);

  const user = useMemo(() => userFromSession(session), [session]);

  const labelForUser = useCallback(
    (userId: string | null | undefined) => addedByLabel(userId, user),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      name: user?.name ?? "",
      initials: user?.initials ?? "",
      loading,
      signIn,
      signOut,
      labelForUser,
    }),
    [user, loading, signIn, signOut, labelForUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return value;
}
