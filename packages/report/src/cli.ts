import { parseReportArgs } from "./args";
import { generateHealthReport } from "./index";

async function main(): Promise<void> {
  const options = parseReportArgs(process.argv.slice(2));
  const outputPath = await generateHealthReport(options);
  process.stdout.write(`Report written to ${outputPath}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(1);
});

