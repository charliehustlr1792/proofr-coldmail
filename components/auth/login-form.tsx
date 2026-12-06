"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type LoginResponse = {
  error?: string;
  magicLink?: string;
  message?: string;
};

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [magicLink, setMagicLink] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setMagicLink("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const result = (await response.json()) as LoginResponse;

      if (!response.ok) {
        setError(result.error ?? "We couldn't start sign-in. Please try again.");
      } else if (result.magicLink) {
        setMagicLink(result.magicLink);
      } else {
        setMessage(result.message ?? "Check your inbox for your sign-in link.");
      }
    } catch {
      setError("We couldn't reach the sign-in service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="font-display text-3xl">Your email, please.</h2>
      <p className="mt-2 text-sm leading-relaxed">
        No password to remember. Your private sign-in link expires in 15 minutes.
      </p>
      <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
        <Input
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Button type="submit" variant="yellow" size="large" disabled={isSubmitting}>
          {isSubmitting ? "Sending your link..." : "Send sign-in link"}
        </Button>
      </form>
      {error && (
        <p className="mt-5 border-[3px] border-black bg-[#FF6B9D] p-3 text-sm font-bold" role="status">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-5 border-[3px] border-black bg-[#6BCB77] p-3 text-sm font-bold" role="status">
          {message}
        </p>
      )}
      {magicLink && (
        <div className="mt-5 border-[3px] border-black bg-[#6BCB77] p-4" role="status">
          <p className="font-mono text-xs font-bold uppercase">Local development sign-in</p>
          <a
            className="mt-2 block break-all text-sm font-bold underline underline-offset-4"
            href={magicLink}
          >
            Open your sign-in link
          </a>
        </div>
      )}
    </Card>
  );
}
