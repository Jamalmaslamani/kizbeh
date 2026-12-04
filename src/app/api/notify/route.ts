import { audience, deliver, serviceClient, userClient, type Notif } from "@/lib/send";

/** Admin sends a notification now. Body: { id: number, test?: boolean } */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization");
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });
  const sb = userClient(auth);
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (!isAdmin) return Response.json({ error: "forbidden" }, { status: 403 });

  const { id, test } = (await req.json()) as { id: number; test?: boolean };
  const { data: n } = await sb.from("notifications").select("*").eq("id", id).single();
  if (!n) return Response.json({ error: "not_found" }, { status: 404 });

  try {
    let ids: string[];
    if (test) {
      const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
      ids = u.user ? [u.user.id] : [];
    } else {
      ids = await audience(sb, n.audience);
    }
    const sent = await deliver(n as Notif, ids);
    if (!test) {
      await serviceClient().from("notifications")
        .update({ status: "sent", sent_at: new Date().toISOString(), sent_count: sent }).eq("id", id);
    }
    return Response.json({ ok: true, recipients: ids.length, sent });
  } catch (e) {
    if (!test) await serviceClient().from("notifications").update({ status: "failed" }).eq("id", id);
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
