import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type T = Database["public"]["Tables"];
export type Trip = T["trips"]["Row"];
export type Member = T["trip_members"]["Row"];
export type Accommodation = T["accommodations"]["Row"];
export type Vote = T["votes"]["Row"];
export type ItineraryItem = T["itinerary_items"]["Row"];

function check<D>(r: { data: D | null; error: { message: string } | null }): D {
  if (r.error) throw new Error(r.error.message);
  return r.data as D;
}

export const tripsQuery = () =>
  queryOptions({
    queryKey: ["trips"],
    queryFn: async () => {
      const trips = check(await supabase.from("trips").select("*").order("start_date", { ascending: true }));
      const ids = trips.map((t) => t.id);
      const members = ids.length
        ? check(await supabase.from("trip_members").select("trip_id").in("trip_id", ids))
        : [];
      return trips.map((t) => ({ ...t, memberCount: members.filter((m) => m.trip_id === t.id).length }));
    },
  });

export const tripQuery = (tripId: string) =>
  queryOptions({
    queryKey: ["trip", tripId],
    queryFn: async () => {
      const [trip, members, accommodations, votes, itinerary] = await Promise.all([
        supabase.from("trips").select("*").eq("id", tripId).maybeSingle(),
        supabase.from("trip_members").select("*").eq("trip_id", tripId).order("created_at"),
        supabase.from("accommodations").select("*").eq("trip_id", tripId).order("created_at"),
        supabase.from("votes").select("*").eq("trip_id", tripId),
        supabase.from("itinerary_items").select("*").eq("trip_id", tripId).order("date").order("time", { nullsFirst: true }),
      ]);
      return {
        trip: check(trip),
        members: check(members),
        accommodations: check(accommodations),
        votes: check(votes),
        itinerary: check(itinerary),
      };
    },
  });

export type TripBundle = Awaited<ReturnType<NonNullable<ReturnType<typeof tripQuery>["queryFn"]>>>;

export { supabase, check };
