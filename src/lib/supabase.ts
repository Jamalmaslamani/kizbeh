"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Browser Supabase client. The session is kept in localStorage and refreshed
 *  automatically, so a player who signs in once stays signed in. */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } },
    );
  }
  return client;
}

export type Profile = {
  id: string;
  email: string | null;
  name: string | null;
  avatar: string | null;
  is_admin: boolean;
  free_games_used: number;
  wallet: number;
  notify_prompted: boolean;
};

const ERRORS: Record<string, string> = {
  not_signed_in: "لازم تسجّل دخول أول.",
  no_name: "اختار شخصيتك واسمك أول.",
  room_not_found: "ما لقينا غرفة بهالكود.",
  game_in_progress: "اللعبة بلّشت بهالغرفة، استنى لتخلص.",
  room_full: "الغرفة مليانة.",
  not_admin: "هاد الشي للأدمن بس.",
  wrong_phase: "صار تغيير باللعبة، جرّب كمان مرة.",
  category_not_allowed: "هالنوع مش متاح باللعبة المجانية.",
  no_categories: "اختار نوع أسئلة واحد على الأقل.",
  need_players: "لازم يكون في لاعبين اثنين على الأقل.",
  payment_required: "لازم تدفع لتبلّش لعبة جديدة.",
  already_answered: "ثبّتت جوابك قبل.",
  lie_is_truth: "هاد هو الجواب الصح! اكتب كذبة.",
  own_option: "ما فيك تصوّت لجوابك.",
  empty: "اكتب شي أول.",
};

export function errorText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  const key = Object.keys(ERRORS).find((k) => msg.includes(k));
  return key ? ERRORS[key] : "صار خطأ، جرّب كمان مرة.";
}
