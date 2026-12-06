import "dotenv/config";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../lib/prisma";
import { parseFoundersCsv } from "../lib/data/founders-csv";

const dataDirectory = join(process.cwd(), "data", "raw");
const csvFile = readdirSync(dataDirectory)
  .filter((file) => file.toLowerCase().endsWith(".csv"))
  .sort()[0];

if (!csvFile) {
  throw new Error("No CSV file found in data/raw.");
}

const sourcePath = join("data", "raw", csvFile);
const { founders, report } = parseFoundersCsv(readFileSync(join(dataDirectory, csvFile), "utf8"));
const startupBySlug = new Map(
  founders.map((founder) => [
    founder.companySlug,
    {
      name: founder.company,
      slug: founder.companySlug,
      batch: founder.batch,
      stage: founder.batch,
      status: founder.companyStatus,
      website: founder.website
    }
  ])
);

const startups = Array.from(startupBySlug.values());

for (let index = 0; index < startups.length; index += 500) {
  await prisma.startup.createMany({
    data: startups.slice(index, index + 500),
    skipDuplicates: true
  });
}

const storedStartups = await prisma.startup.findMany({
  where: { slug: { in: startups.map((startup) => startup.slug) } },
  select: { id: true, slug: true }
});
const startupIds = new Map(storedStartups.map((startup) => [startup.slug, startup.id]));
const founderRows = founders.map((founder) => {
  const startupId = startupIds.get(founder.companySlug);
  if (!startupId) {
    throw new Error(`Could not resolve startup ${founder.company}.`);
  }

  return {
    sourceId: founder.sourceId,
    startupId,
    name: founder.name,
    email: founder.email,
    role: founder.role,
    linkedinUrl: founder.linkedinUrl,
    twitterUrl: founder.twitterUrl
  };
});

for (let index = 0; index < founderRows.length; index += 500) {
  await prisma.founder.createMany({
    data: founderRows.slice(index, index + 500),
    skipDuplicates: true
  });
}

const importedFounders = await prisma.founder.count({
  where: { sourceId: { in: founderRows.map((founder) => founder.sourceId) } }
});
const importedStartups = await prisma.startup.count({
  where: { slug: { in: startups.map((startup) => startup.slug) } }
});

await prisma.dataImportReport.upsert({
  where: { source: sourcePath },
  update: {
    scannedRows: report.scannedRows,
    importedFounders,
    importedStartups,
    duplicateFounderRows: report.duplicateFounderRows,
    duplicateEmailRows: report.duplicateEmailRows,
    invalidRows: report.invalidRows,
    invalidEmails: report.invalidEmails,
    invalidUrls: report.invalidUrls,
    missingFields: report.missingFields
  },
  create: {
    source: sourcePath,
    scannedRows: report.scannedRows,
    importedFounders,
    importedStartups,
    duplicateFounderRows: report.duplicateFounderRows,
    duplicateEmailRows: report.duplicateEmailRows,
    invalidRows: report.invalidRows,
    invalidEmails: report.invalidEmails,
    invalidUrls: report.invalidUrls,
    missingFields: report.missingFields
  }
});

process.stdout.write(
  `${JSON.stringify({ source: sourcePath, ...report, importedFounders, importedStartups }, null, 2)}\n`
);

await prisma.$disconnect();
