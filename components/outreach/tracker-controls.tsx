"use client";

import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const statusSchema = z.enum(["DRAFTED", "SENT", "REPLIED", "FOLLOW_UP_DUE", "CLOSED"]);
const emailFinderSchema = z.object({
  domain: z.string().nullable(),
  mxStatus: z.enum(["present", "missing", "unknown", "not_checked"]),
  confidenceLabel: z.literal("unverified"),
  sourceNote: z.string(),
  candidates: z.array(z.object({
    email: z.string().email(),
    pattern: z.string(),
    confidence: z.literal("LOW"),
    verified: z.literal(false)
  }))
});
const followUpSchema = z.object({
  outreach: z.object({ followUpAt: z.string().nullable() }),
  followUp: z.object({
    text: z.string(),
    sourceIds: z.array(z.string()),
    sourceNote: z.string()
  })
});

const statusLabels = {
  DRAFTED: "Drafted",
  SENT: "Sent · manual",
  REPLIED: "Replied",
  FOLLOW_UP_DUE: "Follow-up due",
  CLOSED: "Closed"
} as const;

export type TrackerItem = {
  id: string;
  status: z.infer<typeof statusSchema>;
  sentAt: string | null;
  followUpAt: string | null;
  followUpDraft: string | null;
  followUpSourceIds: string[];
  followUpDraftedAt: string | null;
  notes: string | null;
  founder: {
    id: string;
    name: string;
    email: string | null;
    startupName: string;
    website: string | null;
    draftId: string | null;
    draftSubject: string | null;
  };
};

type Props = {
  items: TrackerItem[];
};

function localDateTimeValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function TrackerControls({ items }: Props) {
  const [records, setRecords] = useState(items);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [finder, setFinder] = useState<Record<string, z.infer<typeof emailFinderSchema>>>({});
  const [followUps, setFollowUps] = useState<Record<string, z.infer<typeof followUpSchema>["followUp"]>>({});

  async function updateRecord(id: string, values: { status?: TrackerItem["status"]; notes?: string | null; followUpAt?: string | null }) {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/outreach/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setError(parsed.success ? parsed.data.error : "Could not update this conversation.");
        return;
      }
      const result = z.object({
        outreach: z.object({
          status: statusSchema,
          sentAt: z.string().nullable(),
          followUpAt: z.string().nullable(),
          notes: z.string().nullable()
        })
      }).safeParse(payload);
      if (!result.success) {
        setError("The tracker returned an unexpected response.");
        return;
      }
      setRecords((current) => current.map((item) =>
        item.id === id ? { ...item, ...result.data.outreach } : item
      ));
      setNotice("Conversation updated.");
    } catch {
      setError("Could not reach the tracker. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  async function checkEmailPatterns(item: TrackerItem) {
    setBusyId(item.id);
    setError("");
    try {
      const response = await fetch("/api/email-finder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ founderId: item.founder.id })
      });
      const payload: unknown = await response.json();
      const result = emailFinderSchema.safeParse(payload);
      if (!response.ok || !result.success) {
        setError(response.ok ? "Email check returned an unexpected response." : "Could not check the email pattern.");
        return;
      }
      setFinder((current) => ({ ...current, [item.id]: result.data }));
    } catch {
      setError("Could not reach the email-check service. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  async function generateFollowUp(item: TrackerItem) {
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/outreach/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ founderId: item.founder.id })
      });
      const payload: unknown = await response.json();
      const result = followUpSchema.safeParse(payload);
      if (!response.ok || !result.success) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setError(parsed.success ? parsed.data.error : "Could not draft a follow-up.");
        return;
      }
      setFollowUps((current) => ({ ...current, [item.id]: result.data.followUp }));
      setRecords((current) => current.map((record) =>
        record.id === item.id
          ? {
              ...record,
              followUpDraft: result.data.followUp.text,
              followUpSourceIds: result.data.followUp.sourceIds,
              followUpDraftedAt: new Date().toISOString(),
              followUpAt: result.data.outreach.followUpAt ?? record.followUpAt
            }
          : record
      ));
      setNotice("Follow-up draft generated and saved. Review it before using it.");
    } catch {
      setError("Could not reach the follow-up service. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  async function saveFollowUp(item: TrackerItem, text: string) {
    setBusyId(item.id);
    setError("");
    try {
      const response = await fetch(`/api/outreach/${item.id}/follow-up`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setError(parsed.success ? parsed.data.error : "Could not save your follow-up edits.");
        return;
      }
      setRecords((current) => current.map((record) =>
        record.id === item.id ? { ...record, followUpDraft: text } : record
      ));
      setNotice("Follow-up edits saved.");
    } catch {
      setError("Could not save your follow-up edits.");
    } finally {
      setBusyId("");
    }
  }

  async function saveNotes(item: TrackerItem, notes: string) {
    await updateRecord(item.id, { notes });
  }

  return (
    <div className="space-y-5">
      {error && <p className="border-[3px] border-black bg-[#FF6B9D] p-4 text-sm font-bold" role="alert">{error}</p>}
      {notice && <p className="border-[3px] border-black bg-[#6BCB77] p-4 text-sm font-bold" role="status">{notice}</p>}

      {records.map((item) => {
        const email = finder[item.id];
        const followUp = followUps[item.id];
        return (
          <Card className="p-5 sm:p-6" key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">{item.founder.name}</h2>
                <p className="mt-1 text-sm font-bold">{item.founder.startupName}</p>
                {item.founder.draftSubject && (
                  <p className="font-mono mt-2 text-xs">Draft: {item.founder.draftSubject}</p>
                )}
              </div>
              <Badge variant={item.status === "REPLIED" ? "mint" : item.status === "FOLLOW_UP_DUE" ? "pink" : "yellow"}>
                {statusLabels[item.status]}
              </Badge>
            </div>

            <div className="mt-5 grid gap-4 border-t-[3px] border-black pt-5 md:grid-cols-2">
              <label className="space-y-2">
                <span className="block font-mono text-xs font-bold uppercase">Conversation status</span>
                <select
                  className="min-h-11 w-full border-[3px] border-black bg-white px-3"
                  disabled={busyId === item.id}
                  onChange={(event) => {
                    const status = statusSchema.safeParse(event.currentTarget.value);
                    if (status.success) void updateRecord(item.id, { status: status.data });
                  }}
                  value={item.status}
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-2">
                <span className="block font-mono text-xs font-bold uppercase">Suggested follow-up date</span>
                <input
                  className="min-h-11 w-full border-[3px] border-black bg-white px-3"
                  disabled={busyId === item.id}
                  onBlur={(event) => {
                    const value = event.currentTarget.value;
                    void updateRecord(item.id, { followUpAt: value ? new Date(value).toISOString() : null });
                  }}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setRecords((current) => current.map((record) =>
                      record.id === item.id
                        ? { ...record, followUpAt: value ? new Date(value).toISOString() : null }
                        : record
                    ));
                  }}
                  type="datetime-local"
                  value={localDateTimeValue(item.followUpAt)}
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] font-bold uppercase">
              <span>{item.sentAt ? `Marked sent ${new Date(item.sentAt).toLocaleDateString()}` : "Not marked sent"}</span>
              <span>
                {item.followUpAt
                  ? `Follow-up ${new Date(item.followUpAt).toLocaleDateString()}`
                  : "No follow-up date"}
              </span>
              {item.founder.draftId && (
                <Link className="underline underline-offset-4" href={`/founders/${item.founder.id}/email`}>
                  Open email draft
                </Link>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-3 border-t-2 border-dashed border-black pt-4">
              <Button
                disabled={busyId === item.id}
                onClick={() => void checkEmailPatterns(item)}
                size="small"
                variant="paper"
              >
                {busyId === item.id ? "Checking..." : "Check email confidence"}
              </Button>
              {(item.status === "SENT" || item.status === "FOLLOW_UP_DUE") && (
                <Button
                  disabled={busyId === item.id}
                  onClick={() => void generateFollowUp(item)}
                  size="small"
                  variant="blue"
                >
                  {busyId === item.id ? "Drafting..." : "Draft follow-up"}
                </Button>
              )}
              {item.status === "DRAFTED" && (
                <p className="self-center font-mono text-[10px] font-bold uppercase">
                  Mark as sent only after sending outside Coldmap.
                </p>
              )}
            </div>

            {email && (
              <div className="mt-4 border-[3px] border-black bg-[#FFD93D] p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg">Email pattern check</h3>
                  <Badge variant="pink">UNVERIFIED</Badge>
                  <Badge variant="paper">LOW CONFIDENCE</Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed">{email.sourceNote}</p>
                <p className="mt-2 font-mono text-xs font-bold uppercase">
                  Domain: {email.domain ?? "not available"} · MX: {email.mxStatus.replace("_", " ")}
                </p>
                {email.candidates.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {email.candidates.map((candidate) => (
                      <li className="flex flex-wrap items-center gap-2 text-sm" key={candidate.email}>
                        <code className="break-all">{candidate.email}</code>
                        <Badge>{candidate.pattern}</Badge>
                        <span className="font-mono text-[10px] font-bold uppercase">Guess only · not mailbox-verified</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 border-t-2 border-black pt-3 font-mono text-[10px] font-bold uppercase">
                  SMTP checks are intentionally not performed. Guesses cannot be used to send from Coldmap.
                </p>
              </div>
            )}

            {followUp && (
              <p className="mt-4 border-2 border-black bg-[#6BCB77] p-3 font-mono text-xs">
                {followUp.sourceNote}
              </p>
            )}
            {item.followUpDraft && (
              <div className="mt-4 border-[3px] border-black bg-[#FFFDF5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg">Saved follow-up draft</h3>
                  {item.followUpDraftedAt && (
                    <span className="font-mono text-[10px] font-bold uppercase">
                      Drafted {new Date(item.followUpDraftedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <textarea
                  className="mt-3 min-h-36 w-full border-[3px] border-black bg-white p-3 text-sm leading-relaxed"
                  maxLength={3000}
                  onChange={(event) =>
                    setRecords((current) => current.map((record) =>
                      record.id === item.id ? { ...record, followUpDraft: event.currentTarget.value } : record
                    ))
                  }
                  value={item.followUpDraft}
                />
                {item.followUpSourceIds.length > 0 && (
                  <p className="mt-3 break-all font-mono text-[10px] font-bold uppercase">
                    Source fact IDs: {item.followUpSourceIds.join(", ")}
                  </p>
                )}
                <Button
                  className="mt-3"
                  disabled={busyId === item.id}
                  onClick={() => void saveFollowUp(item, item.followUpDraft ?? "")}
                  size="small"
                  variant="mint"
                >
                  Save follow-up edits
                </Button>
                <p className="mt-3 font-mono text-[10px] font-bold uppercase">
                  Draft only. Coldmap will not send this email.
                </p>
              </div>
            )}

            <div className="mt-4">
              <label className="block space-y-2">
                <span className="font-mono text-xs font-bold uppercase">Private notes</span>
                <textarea
                  className="min-h-20 w-full border-[3px] border-black bg-white p-3 text-sm"
                  defaultValue={item.notes ?? ""}
                  maxLength={2000}
                  onBlur={(event) => {
                    const notes = event.currentTarget.value;
                    if (notes !== (item.notes ?? "")) void saveNotes(item, notes);
                  }}
                  placeholder="Add context for yourself"
                />
              </label>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
