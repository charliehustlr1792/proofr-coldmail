"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  emailClaimSchema,
  isGenericEmailLine,
  isGenericSubjectLine,
  sourceFactSchema,
  subjectVariantSchema,
  toneSchema,
  type EmailClaim,
  type SourceFact,
  type SubjectVariant,
  type Tone
} from "@/lib/email/contracts";
import { lintEmail } from "@/lib/email/linter";
import { z } from "zod";

const responseSchema = z.object({
  draft: z.object({
    id: z.string(),
    subjectVariants: z.array(subjectVariantSchema).length(3),
    selectedSubjectIndex: z.number().int().min(0).max(2),
    claims: z.array(emailClaimSchema).min(1).max(20),
    tone: toneSchema
  }),
  sources: z.array(sourceFactSchema),
  provider: z.enum(["groq", "huggingface", "template"]),
  fallbackReason: z.string().optional()
});

type Props = {
  founderId: string;
  sources: SourceFact[];
  testSendEnabled: boolean;
  userEmail: string;
};

type ComposerDraft = {
  id: string;
  subjectVariants: SubjectVariant[];
  selectedSubjectIndex: number;
  claims: EmailClaim[];
  tone: Tone;
};

const toneLabels: Record<Tone, string> = {
  warm: "Warm",
  balanced: "Balanced",
  direct: "Direct"
};

function markChanged(text: string, originalText: string, confirmed: boolean) {
  return {
    text,
    confirmed: text.trim() === originalText.trim() ? confirmed : false
  };
}

export function EmailComposer({ founderId, sources, testSendEnabled, userEmail }: Props) {
  const [draft, setDraft] = useState<ComposerDraft | null>(null);
  const [selectedTone, setSelectedTone] = useState<Tone>("balanced");
  const [provider, setProvider] = useState<"groq" | "huggingface" | "template" | null>(null);
  const [busy, setBusy] = useState<"generate" | "save" | "send" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const knownSourceIds = useMemo(() => new Set(sources.map((source) => source.id)), [sources]);
  const selectedSubject = draft?.subjectVariants[draft.selectedSubjectIndex];
  const lint = draft && selectedSubject
    ? lintEmail(selectedSubject.text, draft.claims, draft.subjectVariants, knownSourceIds)
    : null;
  const unconfirmedClaims = draft?.claims.filter(
    (claim) =>
      claim.personalized &&
      (!claim.confirmed ||
        claim.sourceIds.length === 0 ||
        claim.sourceIds.some((sourceId) => !knownSourceIds.has(sourceId)))
  ).length ?? 0;
  const subjectNeedsConfirmation = Boolean(
    selectedSubject?.personalized &&
    (!selectedSubject.confirmed ||
      selectedSubject.sourceIds.length === 0 ||
      selectedSubject.sourceIds.some((sourceId) => !knownSourceIds.has(sourceId)))
  );

  async function generate() {
    setBusy("generate");
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/drafts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          founderId,
          tone: draft?.tone ?? selectedTone,
          ...(draft ? { draftId: draft.id } : {})
        })
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = z.object({ error: z.string() }).safeParse(payload);
        setError(message.success ? message.data.error : "Could not generate an email.");
        return;
      }
      const result = responseSchema.safeParse(payload);
      if (!result.success) {
        setError("The email service returned an unexpected response. Please try again.");
        return;
      }
      setDraft(result.data.draft);
      setSelectedTone(result.data.draft.tone);
      setProvider(result.data.provider);
      setNotice(
        result.data.fallbackReason ??
          `Draft created using ${result.data.provider}.`
      );
    } catch {
      setError("Could not reach the email service. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const saveDraft = useCallback(async function saveDraft() {
    if (!draft) return false;
    setBusy("save");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tone: draft.tone,
          selectedSubjectIndex: draft.selectedSubjectIndex,
          subjectVariants: draft.subjectVariants,
          claims: draft.claims
        })
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = z.object({ error: z.string() }).safeParse(payload);
        setError(message.success ? message.data.error : "Could not save this draft.");
        return false;
      }
      setNotice("Draft saved.");
      return true;
    } catch {
      setError("Could not save this draft. Please try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }, [draft]);

  useEffect(() => {
    if (!draft || busy !== null) return;

    function handleReviewShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase("en-US") === "s") {
        event.preventDefault();
        void saveDraft();
        return;
      }

      if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        setDraft((current) => {
          if (!current) return current;
          const direction = event.key === "ArrowRight" ? 1 : -1;
          return {
            ...current,
            selectedSubjectIndex:
              (current.selectedSubjectIndex + direction + current.subjectVariants.length) %
              current.subjectVariants.length
          };
        });
      }

      if (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        const fields = Array.from(
          document.querySelectorAll<HTMLTextAreaElement>("[data-review-claim]")
        );
        const currentIndex = fields.findIndex((field) => field === document.activeElement);
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const nextIndex = currentIndex < 0
          ? 0
          : Math.max(0, Math.min(fields.length - 1, currentIndex + direction));
        fields[nextIndex]?.focus();
      }
    }

    window.addEventListener("keydown", handleReviewShortcut);
    return () => window.removeEventListener("keydown", handleReviewShortcut);
  }, [busy, draft, saveDraft]);

  async function sendTest() {
    if (!draft || unconfirmedClaims > 0 || subjectNeedsConfirmation) {
      setError("Confirm every personalized line and the selected subject before sending a test.");
      return;
    }
    if (!(await saveDraft())) return;

    setBusy("send");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/drafts/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: draft.id })
      });
      const payload: unknown = await response.json();
      const result = z.object({ error: z.string().optional(), message: z.string().optional() }).safeParse(payload);
      if (!response.ok) {
        setError(result.success ? result.data.error ?? "Test email could not be sent." : "Test email could not be sent.");
      } else {
        setNotice(result.success ? result.data.message ?? `Test email sent to ${userEmail}.` : `Test email sent to ${userEmail}.`);
      }
    } catch {
      setError("Could not reach the test-send service. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function updateClaim(index: number, patch: Partial<EmailClaim>) {
    setDraft((current) => {
      if (!current) return current;
      const claims = current.claims.map((claim, itemIndex) => {
        if (itemIndex !== index) return claim;
        const nextText = patch.text ?? claim.text;
        const edited = nextText.trim() !== claim.originalText.trim();
        return {
          ...claim,
          ...patch,
          personalized: patch.personalized ?? (claim.personalized || edited),
          confirmed: edited && patch.confirmed !== true
            ? false
            : patch.confirmed ?? claim.confirmed
        };
      });
      return { ...current, claims };
    });
  }

  function updateSubject(text: string) {
    setDraft((current) => {
      if (!current) return current;
      const subjectVariants = current.subjectVariants.map((variant, index) =>
        index === current.selectedSubjectIndex
          ? {
              ...variant,
              ...markChanged(text, variant.originalText, variant.confirmed)
            }
          : variant
      );
      return { ...current, subjectVariants };
    });
  }

  return (
    <div className="space-y-6">
      {!draft ? (
        <Card className="p-6">
          <h2 className="font-display text-2xl">Start with the facts.</h2>
          <p className="mt-2 text-sm leading-relaxed">
            The generator uses only the source facts shown below. Every personalized sentence must
            point back to one or more of them.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <label className="flex min-w-64 flex-1 items-center gap-3">
              <span className="font-mono text-xs font-bold uppercase">Tone</span>
              <input
                aria-label="Email tone"
                className="w-full accent-[#4D96FF]"
                max="2"
                min="0"
                onChange={(event) => setSelectedTone((["warm", "balanced", "direct"] as Tone[])[Number(event.currentTarget.value)])}
                type="range"
                value={(["warm", "balanced", "direct"] as Tone[]).indexOf(selectedTone)}
              />
              <span className="font-mono text-xs font-bold">{toneLabels[selectedTone].toUpperCase()}</span>
            </label>
            <Button disabled={busy !== null} onClick={() => void generate()} variant="yellow">
              {busy === "generate" ? "Writing..." : "Generate draft"}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">Your email, your call.</h2>
                <p className="font-mono mt-1 text-xs uppercase">
                  Draft {draft.id.slice(0, 8)} · {provider ? `Generated with ${provider}` : "Saved draft"}
                </p>
              </div>
              <Button
                disabled={busy !== null}
                onClick={() => void generate()}
                size="small"
                variant="paper"
              >
                Regenerate
              </Button>
            </div>

            <label className="mt-6 block space-y-2">
              <span className="font-mono text-xs font-bold uppercase">Tone</span>
              <div className="flex items-center gap-4">
                <span className="font-mono text-[10px] font-bold uppercase">Warm</span>
                <input
                  aria-label="Email tone"
                  className="w-full accent-[#4D96FF]"
                  max="2"
                  min="0"
                  onChange={(event) => {
                    const tone: Tone[] = ["warm", "balanced", "direct"];
                    setDraft({ ...draft, tone: tone[Number(event.currentTarget.value)] });
                  }}
                  type="range"
                  value={(["warm", "balanced", "direct"] as Tone[]).indexOf(draft.tone)}
                />
                <span className="font-mono text-[10px] font-bold uppercase">Direct</span>
                <Badge variant="yellow">{toneLabels[draft.tone]}</Badge>
              </div>
            </label>

            <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(10rem,0.45fr)_minmax(0,1fr)]">
              <label className="space-y-2">
                <span className="font-mono text-xs font-bold uppercase">Subject variant</span>
                <select
                  className="min-h-12 w-full border-[3px] border-black bg-white px-3"
                  onChange={(event) =>
                    setDraft({ ...draft, selectedSubjectIndex: Number(event.currentTarget.value) })
                  }
                  value={draft.selectedSubjectIndex}
                >
                  {draft.subjectVariants.map((variant, index) => (
                    <option key={`${variant.originalText}-${index}`} value={index}>
                      {index + 1}. {variant.originalText}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-2">
                <span className="font-mono text-xs font-bold uppercase">Edit selected subject</span>
                <input
                  className="min-h-12 w-full border-[3px] border-black bg-white px-3"
                  maxLength={160}
                  onChange={(event) => updateSubject(event.currentTarget.value)}
                  value={selectedSubject?.text ?? ""}
                />
              </label>
            </div>

            {selectedSubject?.personalized && (
              <div className={`mt-4 border-[3px] p-3 ${selectedSubject.confirmed ? "border-black bg-[#6BCB77]" : "border-black bg-[#FF6B9D]"}`}>
                <p className="font-mono text-xs font-bold uppercase">
                  {selectedSubject.confirmed ? "Subject checked" : "Subject needs a source check"}
                </p>
                <SourceList ids={selectedSubject.sourceIds} sources={sources} />
                <label className="mt-3 flex items-start gap-2 text-sm font-bold">
                  <input
                    checked={selectedSubject.confirmed}
                    className="mt-1 size-4 accent-[#171717]"
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        subjectVariants: draft.subjectVariants.map((variant, index) =>
                          index === draft.selectedSubjectIndex
                            ? { ...variant, confirmed: event.currentTarget.checked }
                            : variant
                        )
                      })
                    }
                    type="checkbox"
                  />
                  I checked this subject against the cited source.
                </label>
                {isGenericSubjectLine(selectedSubject.text) && (
                  <button
                    className="mt-3 font-mono text-[10px] font-bold uppercase underline"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        subjectVariants: draft.subjectVariants.map((variant, index) =>
                          index === draft.selectedSubjectIndex
                            ? { ...variant, personalized: false, sourceIds: [], confirmed: true }
                            : variant
                        )
                      })
                    }
                    type="button"
                  >
                    Mark as a general subject
                  </button>
                )}
              </div>
            )}

            <div className="mt-6 space-y-4">
              {draft.claims.map((claim, index) => {
                const invalidSources = claim.sourceIds.filter((sourceId) => !knownSourceIds.has(sourceId));
                const needsReview = claim.personalized && (!claim.confirmed || invalidSources.length > 0);
                return (
                  <div
                    className={`border-[3px] p-4 ${needsReview ? "border-black bg-[#FF6B9D]/45" : claim.personalized ? "border-black bg-[#6BCB77]/35" : "border-black bg-white"}`}
                    key={claim.id}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={needsReview ? "pink" : claim.personalized ? "mint" : "paper"}>
                        {needsReview ? "CLAIM NEEDS REVIEW" : claim.personalized ? "SOURCE-MAPPED" : "GENERAL LINE"}
                      </Badge>
                      <button
                        className="font-mono text-[10px] font-bold uppercase underline"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            claims: draft.claims.filter((_, claimIndex) => claimIndex !== index)
                          })
                        }
                        type="button"
                      >
                        Remove line
                      </button>
                    </div>
                    <textarea
                      aria-label={`Email sentence ${index + 1}`}
                      data-review-claim
                      className="min-h-24 w-full border-[3px] border-black bg-white p-3 text-sm leading-relaxed"
                      maxLength={1000}
                      onChange={(event) => updateClaim(index, { text: event.currentTarget.value })}
                      value={claim.text}
                    />
                    {claim.personalized && (
                      <fieldset className="mt-3 border-t-2 border-dashed border-black pt-3">
                        <legend className="font-mono text-[10px] font-bold uppercase">
                          Link the source facts for this line
                        </legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {sources.map((source) => (
                            <label className="flex items-start gap-2 border-2 border-black bg-white p-2 text-xs" key={source.id}>
                              <input
                                checked={claim.sourceIds.includes(source.id)}
                                className="mt-0.5 size-4 accent-[#171717]"
                                onChange={(event) =>
                                  updateClaim(index, {
                                    sourceIds: event.currentTarget.checked
                                      ? [...new Set([...claim.sourceIds, source.id])]
                                      : claim.sourceIds.filter((sourceId) => sourceId !== source.id),
                                    confirmed: false
                                  })
                                }
                                type="checkbox"
                              />
                              <span>
                                <span className="font-mono font-bold uppercase">{source.label}</span>
                                <span className="block">{source.content}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                        <SourceList ids={claim.sourceIds} sources={sources} />
                        <label className="mt-3 flex items-start gap-2 text-sm font-bold">
                          <input
                            checked={claim.confirmed}
                            className="mt-1 size-4 accent-[#171717]"
                            disabled={claim.sourceIds.length === 0 || claim.sourceIds.some((sourceId) => !knownSourceIds.has(sourceId))}
                            onChange={(event) => updateClaim(index, { confirmed: event.currentTarget.checked })}
                            type="checkbox"
                          />
                          I checked this sentence against the cited source.
                        </label>
                        {isGenericEmailLine(claim.text) && (
                          <button
                            className="mt-3 font-mono text-[10px] font-bold uppercase underline"
                            onClick={() =>
                              updateClaim(index, {
                                personalized: false,
                                sourceIds: [],
                                confirmed: true
                              })
                            }
                            type="button"
                          >
                            Mark as a general line
                          </button>
                        )}
                      </fieldset>
                    )}
                    {invalidSources.length > 0 && (
                      <p className="mt-2 font-mono text-xs font-bold text-red-900">
                        This line references a source that is no longer available.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                disabled={busy !== null || draft.claims.length >= 20}
                onClick={() =>
                  setDraft({
                    ...draft,
                    claims: [
                      ...draft.claims,
                      {
                        id: crypto.randomUUID(),
                        text: "",
                        originalText: "",
                        sourceIds: [],
                        personalized: true,
                        confirmed: false
                      }
                    ]
                  })
                }
                size="small"
                variant="paper"
              >
                Add source-checked line
              </Button>
              <Button
                disabled={busy !== null || draft.claims.length >= 20}
                onClick={() =>
                  setDraft({
                    ...draft,
                    claims: [
                      ...draft.claims,
                      {
                        id: crypto.randomUUID(),
                        text: "Would you be open to a short conversation about your experience?",
                        originalText: "Would you be open to a short conversation about your experience?",
                        sourceIds: [],
                        personalized: false,
                        confirmed: true
                      }
                    ]
                  })
                }
                size="small"
                variant="mint"
              >
                Add a low-pressure ask
              </Button>
              <Button disabled={busy !== null} onClick={() => void saveDraft()} size="small" variant="blue">
                {busy === "save" ? "Saving..." : "Save edits"}
              </Button>
            </div>
            <p className="mt-4 font-mono text-[10px] font-bold uppercase">
              Keyboard review: Ctrl / ⌘ S saves · Alt + ← / → changes subject · Alt + ↑ / ↓ moves
              between lines
            </p>
          </Card>

          {lint && (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl">Cold-email check</h2>
                <Badge variant={lint.findings.length === 0 ? "mint" : "yellow"}>
                  {lint.personalizationScore}% SOURCE MAPPED
                </Badge>
              </div>
              <div className="mt-4 grid gap-3 font-mono text-xs sm:grid-cols-3">
                <p>{lint.wordCount} WORDS</p>
                <p>{lint.spamWords.length} SPAM FLAGS</p>
                <p>{lint.hasClearAsk ? "CLEAR ASK FOUND" : "NO CLEAR ASK"}</p>
              </div>
              {lint.findings.length > 0 && (
                <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
                  {lint.findings.map((finding) => <li key={finding}>{finding}</li>)}
                </ul>
              )}
              {lint.findings.length === 0 && (
                <p className="mt-3 text-sm">No common spam or generic-phrase flags found.</p>
              )}
            </Card>
          )}

          <Card className="bg-[#FFD93D] p-5">
            <h2 className="font-display text-xl">Test-send safety check</h2>
            <p className="mt-2 text-sm leading-relaxed">
              Test sends can only go to your signed-in address: <strong>{userEmail}</strong>. The
              server ignores any recipient supplied by the browser.
            </p>
            <Button
              className="mt-4"
              disabled={
                busy !== null ||
                !testSendEnabled ||
                unconfirmedClaims > 0 ||
                subjectNeedsConfirmation ||
                !draft
              }
              onClick={() => void sendTest()}
              variant="blue"
            >
              {busy === "send" ? "Sending to you..." : "Send test to myself"}
            </Button>
            {!testSendEnabled && (
              <p className="mt-3 font-mono text-xs font-bold">
                Configure RESEND_API_KEY and EMAIL_FROM to enable test sends.
              </p>
            )}
            {(unconfirmedClaims > 0 || subjectNeedsConfirmation) && (
              <p className="mt-3 font-mono text-xs font-bold">
                Confirm all personalized lines and the selected subject before test-sending.
              </p>
            )}
          </Card>
        </>
      )}

      {error && (
        <p className="border-[3px] border-black bg-[#FF6B9D] p-4 text-sm font-bold" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="border-[3px] border-black bg-[#6BCB77] p-4 text-sm font-bold" role="status">
          {notice}
        </p>
      )}

      {sources.length > 0 && (
        <Card className="p-5">
          <h2 className="font-display text-xl">Available source facts</h2>
          <p className="mt-1 text-sm">
            These are the only facts the draft can cite. Details absent from the source remain unknown.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {sources.map((source) => (
              <div className="border-2 border-black bg-white p-3" key={source.id}>
                <p className="font-mono text-[10px] font-bold uppercase">
                  {source.label} · {source.source}
                </p>
                <p className="mt-1 break-words text-sm">{source.content}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function SourceList({ ids, sources }: { ids: string[]; sources: SourceFact[] }) {
  const mapped = ids
    .map((id) => sources.find((source) => source.id === id))
    .filter((source): source is SourceFact => source !== undefined);

  if (mapped.length === 0) {
    return (
      <p className="mt-2 font-mono text-xs font-bold text-red-900">
        No valid source linked. This personalized line cannot be test-sent.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-1">
      {mapped.map((source) => (
        <li className="font-mono text-[10px]" key={source.id}>
          SOURCE · {source.label}: {source.content}
        </li>
      ))}
    </ul>
  );
}
