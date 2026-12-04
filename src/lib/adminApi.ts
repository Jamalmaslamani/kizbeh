"use client";
import { supabase } from "./supabase";

export async function sendNotification(id: number, test = false) {
  const { data } = await supabase().auth.getSession();
  const res = await fetch("/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ id, test }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "send_failed");
  return json as { recipients: number; sent: number };
}
