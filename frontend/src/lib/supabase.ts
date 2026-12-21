// The one Supabase client the browser uses, built from the Vite-exposed
// environment. Only the project URL and the *publishable* key reach the
// browser; neither is a secret (see docs/specs/accounts.md). Supabase persists
// the session in the browser, so a reload keeps the user signed in until the
// session expires or they sign out.
//
// This module is the single seam over `@supabase/supabase-js`: everything else
// (the auth context, the API layer) talks to the helpers below, so tests can
// mock this module and never reach the network.

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

// Vite only exposes variables prefixed with VITE_ to client code. The deploy
// configuration maps the project's SUPABASE_* settings onto these names.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as
  string | undefined;

// A missing setting is a deployment mistake, not a runtime condition to paper
// over: fail loudly rather than build a client that silently cannot sign in.
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error(
    "Missing Supabase configuration: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
  );
}

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

/** Sign in with an email and password. Rejects with the Supabase error on a bad credential. */
export async function signInWithPassword(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
  return data.session;
}

/** End the current session. */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}

/** The current session, or null when signed out. */
export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/**
 * Subscribe to sign-in / sign-out changes. Returns an unsubscribe function so
 * the caller can tear the listener down on unmount.
 */
export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => data.subscription.unsubscribe();
}

export type { Session };
