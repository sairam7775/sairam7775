import type { createClient } from "@/lib/supabase/server";
import { parseProposal, proposalForClient } from "@/lib/bento-man/diff";
import type { ChatMessage } from "./chat";

type Db = Awaited<ReturnType<typeof createClient>>;
type RouteCity = { id: string; name: string };

/** Bento Man's conversation for a trip, as the plan page and Bookings both
 *  show it: the last 60 messages, oldest first, and a name for every city
 *  they mention, so an old day proposal keeps its city after the route
 *  changes. `routeCities` are the trip's own, which always win; a page may
 *  pass them while it is still reading them, so the chat's own reads don't
 *  wait for the trip's. */
export async function loadChat(db: Db, tripId: string, routeCities: RouteCity[] | PromiseLike<RouteCity[]>) {
  // Thrown: an empty conversation would hide a suggestion still waiting.
  const { data: rows, error } = await db
    .from("chat_messages")
    .select("id, role, content, proposed_diff, diff_status, created_at")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  const messages: ChatMessage[] = (rows ?? []).reverse().map((m) => {
    const proposal = m.proposed_diff ? parseProposal(m.proposed_diff) : null;
    return {
      id: m.id,
      role: m.role,
      content: m.content,
      // Accept reads the stored row, so the page never needs the bases.
      proposal: proposal && proposalForClient(proposal),
      status: (m.diff_status as ChatMessage["status"]) ?? null,
    };
  });

  const proposalCityIds = [...new Set(messages.flatMap((m) => m.proposal?.days.map((d) => d.cityId) ?? []))];
  const { data: cityRows } = proposalCityIds.length
    ? await db.from("cities").select("id, name, coverage_tier").in("id", proposalCityIds)
    : { data: [] as { id: string; name: string; coverage_tier: string | null }[] };
  const cityNames: Record<string, string> = Object.fromEntries([
    ...(cityRows ?? []).map((c) => [c.id, c.name] as const),
    ...(await routeCities).map((c) => [c.id, c.name] as const),
  ]);
  // How well Bento knows each city a day proposal is in, read now rather
  // than stored with the proposal, so the card says what the page says.
  const cityTiers: Record<string, string> = Object.fromEntries((cityRows ?? []).map((c) => [c.id, c.coverage_tier ?? "stub"] as const));
  return { messages, cityNames, cityTiers };
}
