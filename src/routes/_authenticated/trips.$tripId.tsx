import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { format, parseISO } from "date-fns";
import { Check, Copy, MapPin, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TripForm, toTripRow } from "@/components/trip/trip-form";
import { lovable } from "@/integrations/lovable-client";
import { costPerTraveler, leadingOption, money, nightsBetween } from "@/lib/cost";
import { supabase, tripQuery } from "@/lib/trips";

export const Route = createFileRoute("/_authenticated/trips/$tripId")({
  head: () => ({
    meta: [
      { title: "Trip — GroupStay" },
      { name: "description", content: "Plan this group trip on GroupStay." },
      { property: "og:title", content: "Trip — GroupStay" },
      { property: "og:description", content: "Plan this group trip on GroupStay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TripPage,
});

const fmtDates = (s: string | null, e: string | null) =>
  s ? `${format(parseISO(s), "MMM d")}${e ? ` – ${format(parseISO(e), "MMM d, yyyy")}` : ""}` : "Dates TBD";

function TripPage() {
  const { tripId } = Route.useParams();
  const { data: session } = lovable.auth.useSession();
  const uid = session?.user.id ?? "";
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery(tripQuery(tripId));
  const refresh = () => qc.invalidateQueries({ queryKey: ["trip", tripId] });
  const run = useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: unknown }>) => {
      const { error } = await fn();
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("That didn't save. Please try again."),
  });
  const [editOpen, setEditOpen] = useState(false);

  if (q.isLoading) return <p className="text-muted-foreground">Loading trip…</p>;
  if (q.isError || !q.data?.trip) return <p>Trip not found. <Link to="/dashboard" className="text-primary underline">Back to my trips</Link></p>;
  const { trip, members, accommodations, votes, itinerary } = q.data;
  const isOwner = trip.owner_id === uid;
  const tallies = accommodations.map((a) => ({ accommodationId: a.id, votes: votes.filter((v) => v.accommodation_id === a.id).length }));
  const leaderId = leadingOption(tallies);
  const myVote = votes.find((v) => v.user_id === uid)?.accommodation_id;
  const selected = accommodations.find((a) => a.id === trip.selected_accommodation_id);
  const costBasis = selected ?? accommodations.find((a) => a.id === leaderId);
  const total = Number(costBasis?.total_cost ?? 0);
  const share = costPerTraveler(total, members.length);
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/join/${trip.invite_code}` : "";
  const upcoming = itinerary.slice(0, 4);

  const vote = (accId: string) =>
    run.mutate(() =>
      myVote === accId
        ? supabase.from("votes").delete().eq("trip_id", tripId).eq("user_id", uid)
        : supabase.from("votes").upsert({ trip_id: tripId, user_id: uid, accommodation_id: accId }, { onConflict: "trip_id,user_id" }),
    );

  return (
    <div>
      <div className="overflow-hidden rounded-3xl bg-ocean p-6 text-primary-foreground shadow-soft sm:p-8">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
          <div className="min-w-0">
            <h1 className="truncate font-display text-3xl font-bold sm:text-4xl">{trip.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 opacity-90"><MapPin className="size-4 shrink-0" />{trip.destination} · {fmtDates(trip.start_date, trip.end_date)}</p>
            {trip.description && <p className="mt-2 max-w-2xl text-sm opacity-80">{trip.description}</p>}
          </div>
          {isOwner && (
            <div className="flex flex-col gap-2">
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild><Button variant="secondary" size="sm">Edit trip</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Edit trip</DialogTitle></DialogHeader>
                  <TripForm
                    submitLabel="Save changes"
                    pending={run.isPending}
                    initial={{ name: trip.name, destination: trip.destination, start_date: trip.start_date ?? "", end_date: trip.end_date ?? "", description: trip.description ?? "" }}
                    onSubmit={(v) => { run.mutate(() => supabase.from("trips").update(toTripRow(v)).eq("id", tripId)); setEditOpen(false); }}
                  />
                </DialogContent>
              </Dialog>
              <Button variant="ghost" size="sm" className="text-primary-foreground" onClick={async () => {
                if (!confirm("Delete this trip for everyone?")) return;
                const { error } = await supabase.from("trips").delete().eq("id", tripId);
                if (error) return toast.error("Could not delete trip");
                await qc.invalidateQueries({ queryKey: ["trips"] });
                navigate({ to: "/dashboard" });
              }}>Delete</Button>
            </div>
          )}
        </div>
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Dashboard</TabsTrigger>
          <TabsTrigger value="stays">Stays & voting</TabsTrigger>
          <TabsTrigger value="costs">Cost split</TabsTrigger>
          <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
          <TabsTrigger value="travelers">Travelers</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 md:grid-cols-2">
          <Card title="Trip summary">
            <Stat label="Travelers" value={String(members.length)} />
            <Stat label="Nights" value={String(nightsBetween(trip.start_date, trip.end_date) || "—")} />
            <Stat label="Selected stay" value={selected?.name ?? "Not chosen yet"} />
          </Card>
          <Card title="Voting results">
            {accommodations.length === 0 ? <Empty text="No stays added yet." /> : tallies.map((t) => {
              const a = accommodations.find((x) => x.id === t.accommodationId);
              const pct = votes.length ? (t.votes / votes.length) * 100 : 0;
              return (
                <div key={t.accommodationId} className="mb-3">
                  <div className="flex justify-between text-sm"><span className="truncate">{a?.name}{t.accommodationId === leaderId && " 🏆"}</span><span>{t.votes}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-sunset" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </Card>
          <Card title="Cost summary">
            <Stat label={selected ? "Selected stay total" : "Leading stay total"} value={money(total)} />
            <Stat label="Per traveler" value={money(share)} big />
          </Card>
          <Card title="Upcoming itinerary">
            {upcoming.length === 0 ? <Empty text="Nothing planned yet." /> : upcoming.map((i) => (
              <p key={i.id} className="mb-2 text-sm"><span className="font-medium">{format(parseISO(i.date), "EEE MMM d")}{i.time ? ` · ${i.time.slice(0, 5)}` : ""}</span> — {i.activity_name}</p>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="stays">
          <AddStay onAdd={(row) => run.mutate(() => supabase.from("accommodations").insert({ ...row, trip_id: tripId, created_by: uid }))} />
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {accommodations.map((a) => {
              const count = tallies.find((t) => t.accommodationId === a.id)?.votes ?? 0;
              return (
                <div key={a.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
                  {a.image_url ? <img src={a.image_url} alt={a.name} loading="lazy" className="h-40 w-full object-cover" /> : <div className="h-40 bg-sunset" />}
                  <div className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 truncate font-semibold">{a.name}</h3>
                      {a.id === trip.selected_accommodation_id && <span className="shrink-0 rounded-full bg-success px-2 py-0.5 text-xs text-primary-foreground">Selected</span>}
                    </div>
                    {a.location && <p className="text-sm text-muted-foreground">{a.location}</p>}
                    <p className="text-sm">{money(Number(a.total_cost))} total{a.nightly_cost ? ` · ${money(Number(a.nightly_cost))}/night` : ""}</p>
                    {a.description && <p className="line-clamp-3 text-sm text-muted-foreground">{a.description}</p>}
                    <p className="text-sm font-medium">{count} vote{count === 1 ? "" : "s"}{a.id === leaderId && " · Leading"}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant={myVote === a.id ? "default" : "outline"} onClick={() => vote(a.id)}>
                        {myVote === a.id ? <><Check className="size-4" /> Your vote</> : "Vote"}
                      </Button>
                      {isOwner && a.id !== trip.selected_accommodation_id && (
                        <Button size="sm" variant="secondary" onClick={() => run.mutate(() => supabase.from("trips").update({ selected_accommodation_id: a.id }).eq("id", tripId))}><Trophy className="size-4" /> Select</Button>
                      )}
                      <Button size="icon" variant="ghost" aria-label="Delete stay" onClick={() => run.mutate(() => supabase.from("accommodations").delete().eq("id", a.id))}><Trash2 className="size-4" /></Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="costs">
          <Card title={costBasis ? `Split for ${costBasis.name}` : "No stay to split yet"}>
            <p className="mb-4 text-sm text-muted-foreground">{money(total)} ÷ {members.length} traveler{members.length === 1 ? "" : "s"} = <span className="font-semibold text-foreground">{money(share)}</span> each</p>
            {members.map((m) => (
              <div key={m.id} className="flex justify-between border-t border-border py-2 text-sm"><span>{m.display_name ?? "Traveler"}</span><span className="font-medium">{money(share)}</span></div>
            ))}
            <p className="mt-3 text-xs text-muted-foreground">For planning only — GroupStay doesn't process payments.</p>
          </Card>
        </TabsContent>

        <TabsContent value="itinerary">
          <AddItem tripStart={trip.start_date} onAdd={(row) => run.mutate(() => supabase.from("itinerary_items").insert({ ...row, trip_id: tripId, created_by: uid }))} />
          <div className="mt-6 space-y-3">
            {itinerary.length === 0 && <Empty text="No activities yet." />}
            {itinerary.map((i) => (
              <div key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl border border-border bg-card p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase text-accent">{format(parseISO(i.date), "EEE, MMM d")}{i.time ? ` · ${i.time.slice(0, 5)}` : ""}</p>
                  <p className="font-semibold">{i.activity_name}</p>
                  {i.description && <p className="text-sm text-muted-foreground">{i.description}</p>}
                </div>
                <Button size="icon" variant="ghost" aria-label="Delete activity" onClick={() => run.mutate(() => supabase.from("itinerary_items").delete().eq("id", i.id))}><Trash2 className="size-4" /></Button>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="travelers">
          <Card title="Invite link">
            <div className="flex gap-2"><Input readOnly value={inviteUrl} /><Button onClick={() => { navigator.clipboard.writeText(inviteUrl); toast.success("Invite link copied"); }}><Copy className="size-4" /> Copy</Button></div>
          </Card>
          <div className="mt-4"><Card title={`Travelers (${members.length})`}>
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between border-t border-border py-2 text-sm">
                <span>{m.display_name ?? "Traveler"} {m.role === "organizer" && <span className="text-muted-foreground">· Organizer</span>}</span>
                {isOwner && m.user_id !== uid && <Button size="sm" variant="ghost" onClick={() => run.mutate(() => supabase.from("trip_members").delete().eq("id", m.id))}>Remove</Button>}
              </div>
            ))}
          </Card></div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-border bg-card p-5 shadow-soft"><h2 className="mb-3 font-display text-lg font-bold">{title}</h2>{children}</div>;
}
function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return <div className="flex justify-between py-1 text-sm"><span className="text-muted-foreground">{label}</span><span className={big ? "text-xl font-bold text-primary" : "font-medium"}>{value}</span></div>;
}
function Empty({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

function AddStay({ onAdd }: { onAdd: (r: { name: string; location: string | null; nightly_cost: number | null; total_cost: number; description: string | null; image_url: string | null }) => void }) {
  const [f, setF] = useState({ name: "", location: "", nightly: "", total: "", description: "", image: "" });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const total = Number(f.total);
    if (!f.name.trim() || !(total >= 0) || f.total === "") return toast.error("Name and total cost are required");
    if (f.image && !/^https?:\/\//.test(f.image)) return toast.error("Image URL must start with http");
    onAdd({ name: f.name.trim(), location: f.location.trim() || null, nightly_cost: f.nightly ? Number(f.nightly) : null, total_cost: total, description: f.description.trim() || null, image_url: f.image.trim() || null });
    setF({ name: "", location: "", nightly: "", total: "", description: "", image: "" });
  };
  const s = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-3">
      <Input placeholder="Property name" value={f.name} onChange={s("name")} aria-label="Property name" />
      <Input placeholder="Location" value={f.location} onChange={s("location")} aria-label="Location" />
      <Input placeholder="Image URL" value={f.image} onChange={s("image")} aria-label="Image URL" />
      <Input type="number" min="0" step="0.01" placeholder="Nightly cost" value={f.nightly} onChange={s("nightly")} aria-label="Nightly cost" />
      <Input type="number" min="0" step="0.01" placeholder="Total cost" value={f.total} onChange={s("total")} aria-label="Total cost" />
      <Input placeholder="Description" value={f.description} onChange={s("description")} aria-label="Description" />
      <Button type="submit" className="sm:col-span-3">Add stay option</Button>
    </form>
  );
}

function AddItem({ tripStart, onAdd }: { tripStart: string | null; onAdd: (r: { date: string; time: string | null; activity_name: string; description: string | null }) => void }) {
  const [f, setF] = useState({ date: tripStart ?? "", time: "", name: "", description: "" });
  const s = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!f.date || !f.name.trim()) return toast.error("Date and activity are required");
      onAdd({ date: f.date, time: f.time || null, activity_name: f.name.trim(), description: f.description.trim() || null });
      setF({ ...f, time: "", name: "", description: "" });
    }} className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-4">
      <Input type="date" value={f.date} onChange={s("date")} aria-label="Date" />
      <Input type="time" value={f.time} onChange={s("time")} aria-label="Time" />
      <Input placeholder="Activity" value={f.name} onChange={s("name")} aria-label="Activity" />
      <Input placeholder="Description" value={f.description} onChange={s("description")} aria-label="Description" />
      <Button type="submit" className="sm:col-span-4">Add to itinerary</Button>
    </form>
  );
}
