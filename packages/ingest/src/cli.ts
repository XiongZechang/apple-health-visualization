import { parseIngestArgs } from "./args";
import { ingestAppleHealth } from "./index";

async function main(): Promise<void> {
  const options = parseIngestArgs(process.argv.slice(2));
  await ingestAppleHealth(options);
  process.stdout.write(`Artifacts generated in ${options.output}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(1);
});

