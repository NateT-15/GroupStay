import { createFileRoute, Link } from "@tanstack/react-router";
import { BedDouble, CalendarDays, Calculator, Users, Vote, LayoutDashboard } from "lucide-react";
import hero from "@/assets/hero.jpg.asset.json";
import { AppHeader, AuthButtons } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => ({
    ...(typeof s["error"] === "string" ? { error: s["error"] } : {}),
    ...(typeof s["error_description"] === "string" ? { error_description: s["error_description"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "GroupStay — Plan group trips together" },
      { name: "description", content: "Vote on stays, split costs evenly and build a shared itinerary with your travel group." },
      { property: "og:title", content: "GroupStay — Plan group trips together" },
      { property: "og:description", content: "Vote on stays, split costs evenly and build a shared itinerary with your travel group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Users, title: "Invite your crew", text: "Share one link and everyone joins the trip." },
  { icon: BedDouble, title: "Shortlist stays", text: "Add places you found anywhere, with price and photos." },
  { icon: Vote, title: "Vote together", text: "One vote each, change anytime, see who's leading." },
  { icon: Calculator, title: "Split it evenly", text: "Total cost ÷ travelers — no spreadsheet needed." },
  { icon: CalendarDays, title: "Shared itinerary", text: "Plan each day in order, everyone can add." },
  { icon: LayoutDashboard, title: "One dashboard", text: "Dates, votes, costs and plans at a glance." },
];

function Landing() {
  const { data: session } = lovable.auth.useSession();
  const { error, error_description } = Route.useSearch();
  return (
    <div className="min-h-screen">
      <AppHeader />
      {error && (
        <div className="mx-auto mt-4 max-w-6xl px-4">
          <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>Sign-in did not complete.{error_description ? ` ${error_description}` : ""}</p>
            <AuthButtons />
          </div>
        </div>
      )}
      <section className="relative overflow-hidden">
        <img src={hero.url} alt="Friends on a seaside villa terrace at sunset" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-r from-foreground/85 via-foreground/55 to-foreground/10" />
        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:py-36">
          <p className="mb-4 inline-block rounded-full bg-background/15 px-3 py-1 text-sm text-primary-foreground backdrop-blur">
            Group trip planning, minus the group-chat chaos
          </p>
          <h1 className="max-w-2xl font-display text-4xl font-bold leading-tight text-primary-foreground sm:text-6xl">
            Decide where to stay — together.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-primary-foreground/85">
            GroupStay brings your crew's stay options, votes, cost split and itinerary into one shared place.
          </p>
          <div className="mt-8">
            {session ? (
              <Button asChild size="lg" className="bg-sunset text-accent-foreground hover:opacity-90">
                <Link to="/dashboard">Go to my trips</Link>
              </Button>
            ) : (
              <AuthButtons large />
            )}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="font-display text-3xl font-bold">Everything your trip needs to get decided</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <span className="grid size-11 place-items-center rounded-xl bg-ocean text-primary-foreground">
                <f.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        GroupStay · Planning only — no bookings or payments are made here.
      </footer>
    </div>
  );
}
