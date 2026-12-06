import { LoginForm } from "@/components/auth/login-form";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-12">
      <header className="border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl tracking-tight">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
      </header>
      <section className="grid flex-1 items-center gap-12 py-14 lg:grid-cols-2">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em]">YOUR NEXT CHAPTER</p>
          <h1 className="font-display mt-5 max-w-xl text-5xl leading-[0.98] sm:text-7xl">
            Start with a good introduction.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed">
            Sign in with your email. We&apos;ll send a private sign-in link so your profile and
            outreach stay yours.
          </p>
        </div>
        <div className="w-full max-w-lg lg:ml-auto">
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
