"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Screen, Spinner } from "@/components/ui";
import { nextStep, useAuth } from "@/lib/auth";

/** Google sign-in comes back here; the Supabase client finishes the sign-in from the URL */
export default function AuthDone() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  useEffect(() => {
    if (loading) return;
    if (!session) {
      const t = setTimeout(() => router.replace("/login"), 4000);
      return () => clearTimeout(t);
    }
    if (profile) router.replace(nextStep(profile));
  }, [loading, session, profile, router]);
  return <Screen><Spinner label="عم نسجّل دخولك…" /></Screen>;
}
