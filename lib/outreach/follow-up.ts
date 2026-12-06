import type { SourceFact } from "@/lib/email/contracts";

export type FollowUpDraft = {
  text: string;
  sourceIds: string[];
  sourceNote: string;
};

export function createFollowUpDraft(
  founderName: string,
  startupName: string,
  sources: SourceFact[]
): FollowUpDraft {
  const founderSource = sources.find((source) => source.label === "Founder name");
  const startupSource = sources.find((source) => source.label === "Startup name");
  const sourceIds = [founderSource?.id, startupSource?.id].filter(
    (id): id is string => id !== undefined
  );
  const greeting = founderName.trim() ? `Hi ${founderName.trim()},` : "Hi,";
  const startupMention = startupName.trim()
    ? `I'm following up on my earlier note about ${startupName.trim()}.`
    : "I'm following up on my earlier note.";

  return {
    text: `${greeting}\n\n${startupMention} If a short conversation makes sense, I'd be glad to work around your schedule. No worries if now isn't a good time.\n\nBest,`,
    sourceIds,
    sourceNote:
      sourceIds.length === 2
        ? `Founder and startup names are from ${founderSource?.source} and ${startupSource?.source}.`
        : "Founder or startup source details are incomplete; review before using this draft."
  };
}
