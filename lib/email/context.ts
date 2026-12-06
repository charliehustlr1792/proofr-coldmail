import { prisma } from "@/lib/prisma";
import type { SourceFact } from "@/lib/email/contracts";

export async function getEmailContext(userId: string, founderId: string) {
  const [user, founder] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        facts: {
          where: { category: { in: ["EDUCATION", "COMPANY", "SKILL", "INTEREST", "PROJECT"] } },
          orderBy: { createdAt: "asc" },
          take: 40
        }
      }
    }),
    prisma.founder.findUnique({
      where: { id: founderId },
      include: { startup: true }
    })
  ]);

  if (!user || !founder) {
    return null;
  }

  function sourceFact(id: string, label: string, content: string, source: string): SourceFact {
    return { id, label: label.slice(0, 160), content: content.slice(0, 2000), source: source.slice(0, 160) };
  }

  const userSources: SourceFact[] = [
    ...(user.profile?.name
      ? [sourceFact(`profile:${user.profile.id}:name`, "Your name", user.profile.name, "Your profile")]
      : []),
    ...(user.profile?.headline
      ? [sourceFact(`profile:${user.profile.id}:headline`, "Your headline", user.profile.headline, "Your profile")]
      : []),
    ...(user.profile?.city
      ? [sourceFact(`profile:${user.profile.id}:city`, "Your city", user.profile.city, "Your profile")]
      : []),
    ...user.facts.map((fact) => ({
      id: `user:${fact.id}`,
      label: fact.category.toLocaleLowerCase("en-US"),
      content: fact.content.slice(0, 2000),
      source: (fact.source || "Your profile facts").slice(0, 160)
    }))
  ];

  const founderSources: SourceFact[] = [
    sourceFact(`founder:${founder.id}:name`, "Founder name", founder.name, "Founder CSV"),
    ...(founder.role
      ? [sourceFact(`founder:${founder.id}:role`, "Founder role", founder.role, "Founder CSV")]
      : []),
    sourceFact(`founder:${founder.id}:startup`, "Startup name", founder.startup.name, "Founder CSV"),
    ...(founder.startup.batch
      ? [sourceFact(`founder:${founder.id}:batch`, "YC batch", founder.startup.batch, "Founder CSV")]
      : []),
    ...(founder.startup.status
      ? [sourceFact(`founder:${founder.id}:status`, "Startup status", founder.startup.status, "Founder CSV")]
      : []),
    ...(founder.startup.sector
      ? [sourceFact(`founder:${founder.id}:sector`, "Startup sector", founder.startup.sector, "Founder CSV")]
      : []),
    ...(founder.startup.stage && founder.startup.stage !== founder.startup.batch
      ? [sourceFact(`founder:${founder.id}:stage`, "Startup stage", founder.startup.stage, "Founder CSV")]
      : []),
    ...(founder.startup.city
      ? [sourceFact(`founder:${founder.id}:city`, "Startup city", founder.startup.city, "Founder CSV")]
      : []),
    ...(founder.startup.description
      ? [sourceFact(`founder:${founder.id}:description`, "Startup description", founder.startup.description, "Founder CSV")]
      : []),
    ...(founder.bio
      ? [sourceFact(`founder:${founder.id}:bio`, "Founder bio", founder.bio, "Founder CSV")]
      : [])
  ];

  return {
    user,
    founder,
    sources: [...userSources, ...founderSources]
  };
}
