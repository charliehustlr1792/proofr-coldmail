import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12 sm:px-8">
      <section className="panel w-full bg-[#4D96FF] p-6 sm:p-10">
        <p className="font-mono text-xs font-bold uppercase">404 · wrong turn</p>
        <h1 className="font-display mt-3 text-5xl">This page is missing.</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed">
          It may have moved, or the link may be out of date. Head back to the founder directory.
        </p>
        <Link
          className="pressable mt-6 inline-block border-[3px] border-black bg-[#FFD93D] px-4 py-3 font-bold shadow-[4px_4px_0_#171717]"
          href="/founders"
        >
          Browse founders
        </Link>
      </section>
    </main>
  );
}
