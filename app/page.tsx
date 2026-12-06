import Link from "next/link";
import type { Route } from "next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const steps = [
  { number: "01", label: "Your story", color: "bg-[#FFD93D]" },
  { number: "02", label: "Right-fit founders", color: "bg-[#4D96FF]" },
  { number: "03", label: "A human hello", color: "bg-[#FF6B9D]" }
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl tracking-tight">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/matches"
            className="hidden font-mono text-sm font-bold underline decoration-2 underline-offset-4 sm:inline"
          >
            MATCHES
          </Link>
          <Link
            href={"/tracker" as Route}
            className="hidden font-mono text-sm font-bold underline decoration-2 underline-offset-4 lg:inline"
          >
            TRACKER
          </Link>
          <Link
            href="/founders"
            className="hidden font-mono text-sm font-bold underline decoration-2 underline-offset-4 sm:inline"
          >
            FOUNDERS
          </Link>
          <Link
            href="/login"
            className="hidden font-mono text-sm font-bold underline decoration-2 underline-offset-4 sm:inline"
          >
            SIGN IN
          </Link>
          <Button href="/login" variant="yellow" size="small">
            Get started <span aria-hidden="true">↗</span>
          </Button>
        </div>
      </header>

      <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
        <div className="max-w-2xl">
          <Badge className="mb-7 rotate-[-2deg] bg-[#6BCB77]">MADE FOR INDIA&apos;S NEXT BUILDERS</Badge>
          <h1 className="font-display text-6xl leading-[0.94] sm:text-7xl lg:text-[5.8rem]">
            Good people.
            <br />
            <span className="relative inline-block">
              Right founders.
              <span className="absolute -bottom-1 left-0 -z-10 h-4 w-full -rotate-1 bg-[#FFD93D]" />
            </span>
            <br />
            <span className="text-[#4D96FF]">Real conversations.</span>
          </h1>
          <p className="mt-8 max-w-xl text-lg font-medium leading-relaxed sm:text-xl">
            A thoughtful way to find startup founders who fit your story, then reach out with a
            note that sounds like you.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Button href="/login" variant="blue" size="large">
              Find your people <span aria-hidden="true">→</span>
            </Button>
            <span className="font-mono text-xs font-bold uppercase tracking-wide">
              No mass blasts. Just good matches.
            </span>
          </div>
          <div className="mt-12 flex flex-wrap gap-3">
            <Badge variant="yellow">Built for India</Badge>
            <Badge variant="pink">Your facts, your voice</Badge>
            <Badge variant="mint">You approve every email</Badge>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-lg lg:ml-auto">
          <div className="absolute -right-2 -top-8 z-10 rotate-6 rounded-full border-[3px] border-black bg-[#FF6B9D] px-4 py-2 font-mono text-xs font-bold uppercase shadow-[3px_3px_0_#171717] sm:-right-5">
            less spray, more signal
          </div>
          <Card className="rotate-[1deg] p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b-[3px] border-black pb-4">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest">YOUR NEXT INTRO</p>
                <h2 className="font-display mt-2 text-3xl">A match with meaning</h2>
              </div>
              <span className="grid size-12 shrink-0 place-items-center border-[3px] border-black bg-[#FFD93D] text-2xl">
                ✳
              </span>
            </div>
            <div className="my-5 flex items-center gap-4">
              <div className="grid size-14 shrink-0 place-items-center rounded-full border-[3px] border-black bg-[#4D96FF] font-display text-2xl">
                A
              </div>
              <div>
                <p className="font-display text-xl">A founder worth knowing</p>
                <p className="font-mono text-sm">Early-stage · Bengaluru</p>
              </div>
              <Badge className="ml-auto bg-[#6BCB77]">92% FIT</Badge>
            </div>
            <div className="space-y-3 border-t-[3px] border-black pt-5">
              <p className="font-mono text-xs font-bold uppercase tracking-widest">WHY THIS MATCH</p>
              <p className="text-sm leading-relaxed">
                Your product experience and interest in climate tech connect with the founder&apos;s
                work building for a more sustainable India.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="blue">PRODUCT</Badge>
                <Badge variant="mint">CLIMATE</Badge>
                <Badge variant="pink">BENGALURU</Badge>
              </div>
            </div>
            <div className="mt-6 border-[3px] border-black bg-[#FFFDF5] p-4">
              <div className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase">
                <span className="size-3 rounded-full border-2 border-black bg-[#6BCB77]" />
                Grounded in your story
              </div>
              <p className="text-sm leading-relaxed">
                “I noticed we both care about making climate solutions easier to use.”
              </p>
              <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-black pt-3 font-mono text-[10px] font-bold uppercase">
                <span>Source: your interests</span>
                <span>YOU REVIEW FIRST</span>
              </div>
            </div>
          </Card>
          <div className="absolute -bottom-10 -left-5 -z-10 h-24 w-28 rotate-[-8deg] border-[3px] border-black bg-[#6BCB77] sm:-left-10" />
        </div>
      </section>

      <section className="grid gap-4 border-t-[3px] border-black py-7 sm:grid-cols-3">
        {steps.map((step) => (
          <div key={step.number} className="flex items-center gap-3">
            <span
              className={`grid size-10 shrink-0 place-items-center border-[3px] border-black font-mono text-sm font-bold ${step.color}`}
            >
              {step.number}
            </span>
            <span className="font-display text-lg">{step.label}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
