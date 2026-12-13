import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type TripValues = { name: string; destination: string; start_date: string; end_date: string; description: string };

export function TripForm({ initial, onSubmit, pending, submitLabel }: {
  initial?: Partial<TripValues>;
  onSubmit: (v: TripValues) => void;
  pending: boolean;
  submitLabel: string;
}) {
  const [v, setV] = useState<TripValues>({
    name: initial?.name ?? "",
    destination: initial?.destination ?? "",
    start_date: initial?.start_date ?? "",
    end_date: initial?.end_date ?? "",
    description: initial?.description ?? "",
  });
  const [err, setErr] = useState("");
  const set = (k: keyof TripValues) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.name.trim() || !v.destination.trim()) return setErr("Trip name and destination are required.");
    if (v.start_date && v.end_date && v.end_date < v.start_date) return setErr("End date must be after the start date.");
    setErr("");
    onSubmit(v);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="t-name">Trip name</Label><Input id="t-name" value={v.name} onChange={set("name")} placeholder="Spring break in Lisbon" maxLength={100} /></div>
      <div className="space-y-1.5"><Label htmlFor="t-dest">Destination</Label><Input id="t-dest" value={v.destination} onChange={set("destination")} placeholder="Lisbon, Portugal" maxLength={100} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="t-start">Start date</Label><Input id="t-start" type="date" value={v.start_date} onChange={set("start_date")} /></div>
        <div className="space-y-1.5"><Label htmlFor="t-end">End date</Label><Input id="t-end" type="date" value={v.end_date} onChange={set("end_date")} /></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="t-desc">Notes</Label><Textarea id="t-desc" value={v.description} onChange={set("description")} maxLength={1000} /></div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <Button type="submit" disabled={pending} className="w-full">{submitLabel}</Button>
    </form>
  );
}

export const toTripRow = (v: TripValues) => ({
  name: v.name.trim(),
  destination: v.destination.trim(),
  start_date: v.start_date || null,
  end_date: v.end_date || null,
  description: v.description.trim() || null,
});
