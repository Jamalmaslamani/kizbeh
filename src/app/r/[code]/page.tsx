"use client";
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Btn, Screen, Spinner, TopBar } from "@/components/ui";
import { rememberNext, useAuth } from "@/lib/auth";
import { useRoom } from "@/lib/room";
import { AnswerPhase, CategoryPhase, FinalPhase, IntroPhase, LobbyPhase, ResultsPhase, VotePhase } from "./phases";

export default function RoomPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const ready = !loading && !!session && !!profile?.name;

  useEffect(() => {
    if (loading) return;
    if (!session) { rememberNext(`/r/${code}`); router.replace("/login"); }
    else if (profile && !profile.name) { rememberNext(`/r/${code}`); router.replace("/profile"); }
  }, [loading, session, profile, code, router]);

  const room = useRoom(code, ready);
  const s = room.state;

  if (room.error && !s)
    return (
      <Screen>
        <TopBar />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="m-0 text-lg font-extrabold">{room.error}</p>
          <p className="m-0 text-muted">كود الغرفة: <span dir="ltr">{code}</span></p>
        </div>
        <Btn href="/">رجوع للرئيسية</Btn>
      </Screen>
    );
  if (!s) return <Screen><Spinner label="عم نفوت عالغرفة…" /></Screen>;

  const p = { s, left: room.left, call: room.call, isAdmin: s.admin_id === s.me.id };
  switch (s.phase) {
    case "lobby": return <LobbyPhase {...p} />;
    case "intro": return <IntroPhase {...p} />;
    case "category": return <CategoryPhase {...p} />;
    case "answer": return <AnswerPhase {...p} />;
    case "vote": return <VotePhase {...p} />;
    case "results": return <ResultsPhase {...p} />;
    case "final": return <FinalPhase {...p} />;
  }
}
