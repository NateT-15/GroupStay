import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDays, MapPin, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TripForm, toTripRow } from "@/components/trip/trip-form";
import { lovable } from "@/integrations/lovable-client";
import { supabase, tripsQuery } from "@/lib/trips";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "My trips — GroupStay" },
      { name: "description", content: "Your group trips on GroupStay." },
      { property: "og:title", content: "My trips — GroupStay" },
      { property: "og:description", content: "Your group trips on GroupStay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

export const fmtDates = (s: string | null, e: string | null) =>
  s ? `${format(parseISO(s), "MMM d")}${e ? ` – ${format(parseISO(e), "MMM d, yyyy")}` : ""}` : "Dates TBD";

function Dashboard() {
  const { data: session } = lovable.auth.useSession();
  const trips = useQuery(tripsQuery());
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: async (row: ReturnType<typeof toTripRow>) => {
      const { data, error } = await supabase.from("trips").insert({ ...row, owner_id: session!.user.id }).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["trips"] });
      setOpen(false);
      toast.success("Trip created");
      navigate({ to: "/trips/$tripId", params: { tripId: id } });
    },
    onError: () => toast.error("Could not create the trip"),
  });

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Welcome back{session?.user.name ? `, ${session.user.name}` : ""}</p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Your trips</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-sunset text-accent-foreground hover:opacity-90"><Plus className="size-4" /> New trip</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Plan a new trip</DialogTitle></DialogHeader>
            <TripForm submitLabel="Create trip" pending={create.isPending} onSubmit={(v) => create.mutate(toTripRow(v))} />
          </DialogContent>
        </Dialog>
      </div>

      {trips.isLoading ? (
        <p className="mt-10 text-muted-foreground">Loading trips…</p>
      ) : trips.isError ? (
        <p className="mt-10 text-destructive">Couldn't load your trips. Try refreshing.</p>
      ) : !trips.data?.length ? (
        <div className="mt-10 rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <h2 className="font-display text-2xl font-bold">No trips yet</h2>
          <p className="mt-2 text-muted-foreground">Create your first trip, then share the invite link with your group.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trips.data.map((t) => (
            <Link key={t.id} to="/trips/$tripId" params={{ tripId: t.id }} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition hover:-translate-y-0.5">
              <div className="h-24 bg-ocean" />
              <div className="p-5">
                <h3 className="truncate font-display text-xl font-bold group-hover:text-primary">{t.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-4 shrink-0" /><span className="truncate">{t.destination}</span></p>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5"><CalendarDays className="size-4" />{fmtDates(t.start_date, t.end_date)}</span>
                  <span className="flex items-center gap-1.5"><Users className="size-4" />{t.memberCount}</span>
                </div>
                {t.owner_id === session?.user.id && <span className="mt-3 inline-block rounded-full bg-secondary px-2 py-0.5 text-xs">Organizer</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
