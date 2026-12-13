import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { AppHeader, AuthButtons } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/join/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Join a trip — GroupStay" },
      { name: "description", content: "You've been invited to plan a trip on GroupStay." },
      { property: "og:title", content: "Join a trip — GroupStay" },
      { property: "og:description", content: "You've been invited to plan a trip on GroupStay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Join,
});

function Join() {
  const { code } = Route.useParams();
  const { data: session } = lovable.auth.useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const preview = useQuery({
    queryKey: ["invite", code],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("trip_preview", { _code: code });
      if (error) throw error;
      return data[0] ?? null;
    },
  });
  const join = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("join_trip", {
        _code: code,
        _name: session?.user.name ?? session?.user.email ?? "Traveler",
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (tripId) => {
      await qc.invalidateQueries({ queryKey: ["trips"] });
      toast.success("You joined the trip!");
      navigate({ to: "/trips/$tripId", params: { tripId } });
    },
    onError: () => toast.error("Could not join this trip"),
  });
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold">You're invited ✈️</h1>
        {!session ? (
          <>
            <p className="mt-3 text-muted-foreground">Log in or create an account to join this trip.</p>
            <div className="mt-6 flex justify-center">
              <AuthButtons callbackURL={`/join/${code}`} large />
            </div>
          </>
        ) : preview.isLoading ? (
          <p className="mt-6 text-muted-foreground">Loading invite…</p>
        ) : !preview.data ? (
          <p className="mt-6 text-muted-foreground">This invite link isn't valid anymore.</p>
        ) : (
          <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="font-display text-2xl font-bold">{preview.data.name}</h2>
            <p className="mt-2 flex items-center justify-center gap-1 text-muted-foreground">
              <MapPin className="size-4" /> {preview.data.destination}
            </p>
            <Button className="mt-6 bg-sunset text-accent-foreground" size="lg" disabled={join.isPending} onClick={() => join.mutate()}>
              Join trip
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
