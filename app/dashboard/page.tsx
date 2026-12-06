import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default async function DashboardPage() {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <nav className="flex items-center gap-3">
          <Button href={"/tracker" as Route} variant="pink" size="small">
            Outreach tracker
          </Button>
          <Button href="/matches" variant="mint" size="small">
            See my matches
          </Button>
          <Button href="/founders" variant="blue" size="small">
            Browse founders
          </Button>
          <form action="/api/auth/logout" method="post">
            <Button type="submit" variant="paper" size="small">
              Sign out
            </Button>
          </form>
        </nav>
      </header>
      <section className="py-12">
        <Badge variant="mint">YOUR WORKSPACE</Badge>
        <h1 className="font-display mt-5 text-5xl sm:text-6xl">Welcome in.</h1>
        <p className="font-mono mt-3 text-sm">{session.email}</p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <Card className="bg-[#FFD93D] p-6">
            <p className="font-mono text-xs font-bold uppercase">FIRST UP</p>
            <h2 className="font-display mt-3 text-2xl">Add your story</h2>
            <p className="mt-3 text-sm leading-relaxed">
              Add a profile or CV so every future match starts with what makes you, you.
            </p>
          </Card>
          <Card className="bg-[#4D96FF] p-6">
            <p className="font-mono text-xs font-bold uppercase">THEN</p>
            <h2 className="font-display mt-3 text-2xl">Meet your matches</h2>
            <p className="mt-3 text-sm leading-relaxed">
              Explore founders ranked by shared skills, interests, and direction.
            </p>
          </Card>
          <Card className="bg-[#FF6B9D] p-6">
            <p className="font-mono text-xs font-bold uppercase">AT YOUR PACE</p>
            <h2 className="font-display mt-3 text-2xl">Reach out thoughtfully</h2>
            <p className="mt-3 text-sm leading-relaxed">
              Review every claim, make the note yours, and track the conversation.
            </p>
          </Card>
        </div>
      </section>
    </main>
  );
}
