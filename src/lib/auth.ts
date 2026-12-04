"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Profile } from "./supabase";

const NEXT_KEY = "kz-next";

export function rememberNext(path: string) {
  try { localStorage.setItem(NEXT_KEY, path); } catch {}
}
export function takeNext(): string {
  try {
    const v = localStorage.getItem(NEXT_KEY);
    localStorage.removeItem(NEXT_KEY);
    return v && v.startsWith("/") ? v : "/";
  } catch { return "/"; }
}
export function peekNext(): string {
  try { return localStorage.getItem(NEXT_KEY) || "/"; } catch { return "/"; }
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string | undefined) => {
    if (!uid) { setProfile(null); return null; }
    const { data } = await supabase().from("profiles").select("*").eq("id", uid).maybeSingle();
    setProfile((data as Profile) ?? null);
    return (data as Profile) ?? null;
  }, []);

  useEffect(() => {
    const sb = supabase();
    let alive = true;
    sb.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      if (alive) setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      loadProfile(s?.user.id);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  return { session, profile, loading, refresh: () => loadProfile(session?.user.id) };
}

/** Where a signed-in player goes next: notification prompt (once), then profile setup, then their destination */
export function nextStep(profile: Profile | null): string {
  if (!profile) return "/login";
  if (!profile.notify_prompted) return "/notify";
  if (!profile.name) return "/profile";
  return takeNext();
}
