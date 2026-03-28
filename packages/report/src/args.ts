export interface ReportOptions {
  dataDir: string;
  configPath: string;
}

export function parseReportArgs(argv: string[]): ReportOptions {
  const args = new Map<string, string>();

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token?.startsWith("--")) {
      continue;
    }

    const value = argv[index + 1];
    if (value && !value.startsWith("--")) {
      args.set(token, value);
    }
  }

  return {
    dataDir: args.get("--data") ?? "./.apple-health/generated",
    configPath: args.get("--config") ?? "./llm.config.json"
  };
}
