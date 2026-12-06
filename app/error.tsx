"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Coldmap page failed to render.", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12 sm:px-8">
      <section className="panel w-full bg-[#FF6B9D] p-6 sm:p-10">
        <p className="font-mono text-xs font-bold uppercase">Something went sideways</p>
        <h1 className="font-display mt-3 text-4xl">This page did not load.</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed">
          Your data has not been changed by this error. Try the page again, or head back to your
          workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="pressable border-[3px] border-black bg-[#FFD93D] px-4 py-3 font-bold shadow-[4px_4px_0_#171717]"
            onClick={() => reset()}
            type="button"
          >
            Try again
          </button>
          <a
            className="pressable border-[3px] border-black bg-white px-4 py-3 font-bold shadow-[4px_4px_0_#171717]"
            href="/dashboard"
          >
            Workspace
          </a>
        </div>
      </section>
    </main>
  );
}
