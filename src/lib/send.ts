import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export type Notif = { id: number; title: string; body: string; link: string; audience: string; channels: string[] };

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return createClient(URL, key, { auth: { persistSession: false } });
}

export function userClient(authHeader: string) {
  return createClient(URL, ANON, { auth: { persistSession: false }, global: { headers: { Authorization: authHeader } } });
}

function chunk<T>(xs: T[], n: number) {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

/** Sends one notification by push and/or email to the given users. Returns how many deliveries went out. */
export async function deliver(n: Notif, userIds: string[]): Promise<number> {
  const admin = serviceClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  let sent = 0;

  if (n.channels.includes("push") && process.env.VAPID_PRIVATE_KEY && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:hello@kizbeh.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const payload = JSON.stringify({ title: n.title, body: n.body, url: n.link || "/" });
    for (const ids of chunk(userIds, 200)) {
      const { data: subs } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").in("user_id", ids);
      await Promise.all((subs ?? []).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
        }
      }));
    }
  }

  if (n.channels.includes("email") && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    const link = site ? `${site}${n.link || "/"}` : "";
    const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#12213F;color:#fff;padding:28px;border-radius:16px;max-width:480px">
      <div style="font-size:28px;font-weight:bold;color:#FF6B5B">كذبة</div>
      <h2 style="margin:16px 0 8px">${escapeHtml(n.title)}</h2>
      <p style="color:#D5DCEB;line-height:1.7">${escapeHtml(n.body)}</p>
      ${link ? `<a href="${link}" style="display:inline-block;margin-top:12px;background:#FF6B5B;color:#12213F;padding:12px 22px;border-radius:12px;font-weight:bold;text-decoration:none">افتح كذبة</a>` : ""}
    </div>`;
    for (const ids of chunk(userIds, 100)) {
      const { data: users } = await admin.from("profiles").select("email").in("id", ids).not("email", "is", null);
      const to = (users ?? []).map((u) => u.email as string);
      if (!to.length) continue;
      // Resend batch: one email per person so addresses are never shared
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(to.map((email) => ({ from: process.env.EMAIL_FROM, to: [email], subject: n.title, html }))),
      });
      if (res.ok) sent += to.length;
    }
  }
  return sent;
}

export async function audience(sb: SupabaseClient, aud: string): Promise<string[]> {
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.rpc("audience_user_ids", { p_audience: aud }).range(from, from + 999);
    if (error) throw error;
    ids.push(...((data as string[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  return ids;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
