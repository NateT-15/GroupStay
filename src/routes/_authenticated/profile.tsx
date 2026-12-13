import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/lib/trips";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — GroupStay" },
      { name: "description", content: "Manage your GroupStay profile." },
      { property: "og:title", content: "Profile — GroupStay" },
      { property: "og:description", content: "Manage your GroupStay profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data: session } = lovable.auth.useSession();
  const uid = session?.user.id ?? "";
  const qc = useQueryClient();
  const profile = useQuery({
    queryKey: ["profile", uid],
    queryFn: async () => (await supabase.from("profiles").select("*").eq("user_id", uid).maybeSingle()).data,
  });
  const [name, setName] = useState("");
  useEffect(() => {
    setName(profile.data?.display_name ?? session?.user.name ?? "");
  }, [profile.data, session?.user.name]);
  const save = useMutation({
    mutationFn: async () => {
      const display_name = name.trim();
      const r1 = await supabase.from("profiles").upsert({ user_id: uid, display_name, email: session?.user.email ?? null }, { onConflict: "user_id" });
      if (r1.error) throw r1.error;
      const r2 = await supabase.from("trip_members").update({ display_name }).eq("user_id", uid);
      if (r2.error) throw r2.error;
    },
    onSuccess: () => { toast.success("Profile saved"); qc.invalidateQueries(); },
    onError: () => toast.error("Could not save your profile"),
  });
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display text-3xl font-bold">Your profile</h1>
      <div className="mt-6 space-y-5 rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="space-y-1.5">
          <Label htmlFor="p-name">Display name</Label>
          <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <p className="text-xs text-muted-foreground">This is how other travelers see you.</p>
        </div>
        <div className="space-y-1.5"><Label>Email</Label><p className="text-sm">{session?.user.email ?? "—"}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
          <Button variant="outline" onClick={() => { const { error } = lovable.auth.openAccount({ locale: "en" }); if (error) toast.error("Could not open account settings"); }}>
            Manage account & password
          </Button>
        </div>
      </div>
    </div>
  );
}
