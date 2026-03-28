export interface IngestOptions {
  input: string;
  output: string;
}

export function parseIngestArgs(argv: string[]): IngestOptions {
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
    input: args.get("--input") ?? "./data",
    output: args.get("--output") ?? "./.apple-health"
  };
}
