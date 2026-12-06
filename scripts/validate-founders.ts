import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseFoundersCsv } from "../lib/data/founders-csv";

const dataDirectory = join(process.cwd(), "data", "raw");
const csvPath = process.argv[2]
  ? join(process.cwd(), process.argv[2])
  : join(dataDirectory, readdirSync(dataDirectory).filter((file) => file.toLowerCase().endsWith(".csv")).sort()[0] ?? "");

if (!csvPath || csvPath === dataDirectory) {
  throw new Error("No CSV file found in data/raw. Pass a CSV path as an argument.");
}

const result = parseFoundersCsv(readFileSync(csvPath, "utf8"));
process.stdout.write(`${JSON.stringify({ source: csvPath, ...result.report }, null, 2)}\n`);
