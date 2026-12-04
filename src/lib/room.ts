"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, errorText } from "./supabase";

export type Phase = "lobby" | "intro" | "category" | "answer" | "vote" | "results" | "final";
export type Player = { id: string; name: string; avatar: string; score: number; answered: boolean; done: boolean; voted: boolean };
export type Category = { id: number; name: string; is_free: boolean };
export type Option = { key: string; text: string; mine: boolean };
export type ResultOption = { key: string; text: string; is_truth: boolean; authors: string[]; voters: string[] };

export type RoomState = {
  id: string; code: string; phase: Phase; round: number; total_rounds: number; admin_id: string;
  selected_categories: number[]; round_category: number | null; is_free: boolean | null; game_no: number;
  phase_ends_at: string | null; server_now: string; version: number;
  next_game_free: boolean; price: number; payments_enabled: boolean; prize: number;
  players: Player[]; categories: Category[];
  question?: { text: string; category: string };
  me: { id: string; answer: string | null; is_correct: boolean | null; lie: string | null; vote: string | null };
  options?: Option[];
  results?: ResultOption[];
  round_points?: Record<string, number>;
};

/** Joins (if needed) and follows a room live. Every change re-reads the state the server lets this player see. */
export function useRoom(code: string, enabled: boolean) {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offset = useRef(0);
  const loadingRef = useRef(false);
  const again = useRef(false);

  // 1) find or join the room
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      const sb = supabase();
      const { data: existing } = await sb.rpc("room_by_code", { p_code: code });
      if (existing) { if (alive) setRoomId(existing as string); return; }
      const { data, error } = await sb.rpc("join_room", { p_code: code });
      if (!alive) return;
      if (error) setError(errorText(error));
      else setRoomId(data as string);
    })();
    return () => { alive = false; };
  }, [code, enabled]);

  const loadRef = useRef<() => void>(() => {});
  const load = useCallback(async () => {
    if (!roomId) return;
    if (loadingRef.current) { again.current = true; return; }
    loadingRef.current = true;
    const { data, error } = await supabase().rpc("get_room_state", { p_room: roomId });
    loadingRef.current = false;
    if (error) { setError(errorText(error)); return; }
    const s = data as RoomState;
    offset.current = new Date(s.server_now).getTime() - Date.now();
    setState((prev) => (prev && prev.version > s.version && prev.game_no === s.game_no ? prev : s));
    if (again.current) { again.current = false; loadRef.current(); }
  }, [roomId]);
  useEffect(() => { loadRef.current = load; }, [load]);

  // 2) live updates (+ a slow poll as a safety net)
  useEffect(() => {
    if (!roomId) return;
    load();
    const sb = supabase();
    const ch = sb
      .channel(`room-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "room_players", filter: `room_id=eq.${roomId}` }, () => load())
      .subscribe();
    const poll = setInterval(load, 5000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { sb.removeChannel(ch); clearInterval(poll); document.removeEventListener("visibilitychange", onVis); };
  }, [roomId, load]);

  // 3) phase timer: when it runs out, ask the server to move on
  const [left, setLeft] = useState<number | null>(null);
  const ticked = useRef<string | null>(null);
  useEffect(() => {
    if (!state?.phase_ends_at || !roomId) { setLeft(null); return; }
    const end = new Date(state.phase_ends_at).getTime();
    const step = () => {
      const ms = end - (Date.now() + offset.current);
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      const tag = `${state.version}-${state.phase_ends_at}`;
      if (ms <= 0 && ticked.current !== tag) {
        ticked.current = tag;
        // small random delay so not every phone calls at the same moment
        setTimeout(() => supabase().rpc("tick", { p_room: roomId }).then(() => load()), Math.random() * 600);
      }
    };
    step();
    const t = setInterval(step, 250);
    return () => clearInterval(t);
  }, [state?.phase_ends_at, state?.version, roomId, load]);

  const call = useCallback(async (fn: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await supabase().rpc(fn, { p_room: roomId, ...args });
    if (error) throw new Error(errorText(error));
    load();
    return data;
  }, [roomId, load]);

  return { state, error, left, call, reload: load };
}
