import { audience, deliver, serviceClient, type Notif } from "@/lib/send";

/** Sends scheduled notifications that are due. Call it on a schedule (see vercel.json) with
 *  "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return Response.json({ error: "unauthorized" }, { status: 401 });
  const sb = serviceClient();
  const { data: due } = await sb.from("notifications").select("*")
    .eq("status", "scheduled").lte("scheduled_at", new Date().toISOString());
  const done: number[] = [];
  for (const n of due ?? []) {
    try {
      const sent = await deliver(n as Notif, await audience(sb, n.audience));
      await sb.from("notifications").update({ status: "sent", sent_at: new Date().toISOString(), sent_count: sent }).eq("id", n.id);
      done.push(n.id);
    } catch {
      await sb.from("notifications").update({ status: "failed" }).eq("id", n.id);
    }
  }
  return Response.json({ sent: done });
}
