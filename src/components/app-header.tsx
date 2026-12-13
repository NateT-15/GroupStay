import { Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable-client";
import { Button } from "@/components/ui/button";
import { Compass, LogOut, UserRound } from "lucide-react";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
      <span className="grid size-9 place-items-center rounded-xl bg-sunset text-accent-foreground shadow-soft">
        <Compass className="size-5" />
      </span>
      GroupStay
    </Link>
  );
}

export function AppHeader() {
  const { data: session } = lovable.auth.useSession();
  const router = useRouter();
  const user = session?.user;
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        {user ? (
          <nav className="flex items-center gap-1 sm:gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard">My trips</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/profile">
                <UserRound className="size-4" />
                <span className="hidden max-w-32 truncate sm:inline">{user.name ?? user.email}</span>
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const { error } = await lovable.auth.signOut({ callbackURL: "/" });
                if (error) toast.error("Could not sign out");
                else await router.invalidate();
              }}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </nav>
        ) : (
          <AuthButtons />
        )}
      </div>
    </header>
  );
}

export function AuthButtons({ callbackURL = "/dashboard", large = false }: { callbackURL?: string; large?: boolean }) {
  const router = useRouter();
  const opts = { callbackURL, errorCallbackURL: "/", locale: "en" };
  const run = async (p: Promise<{ error?: unknown }>) => {
    const { error } = await p;
    if (error) toast.error("Sign-in did not complete. Please try again.");
    else await router.invalidate();
  };
  return (
    <div className="flex items-center gap-2">
      <Button variant={large ? "secondary" : "ghost"} size={large ? "lg" : "sm"} onClick={() => run(lovable.auth.signIn(opts))}>
        Log in
      </Button>
      <Button size={large ? "lg" : "sm"} className="bg-sunset text-accent-foreground hover:opacity-90" onClick={() => run(lovable.auth.signUp(opts))}>
        Sign up free
      </Button>
    </div>
  );
}
