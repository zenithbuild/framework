import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { DocumentationDetail } from "../../src/server/documentationSource";

export async function writeMarkdownEndpoints(root: string, docs: DocumentationDetail[], origin: string, previous: string[]) {
  const paths = new Set<string>();
  const index = ["# Zenith documentation", ""];
  const full = ["# Zenith documentation", ""];
  for (const doc of [...docs].sort((a, b) => a.path.localeCompare(b.path))) {
    const file = doc.path.slice(1) + ".md";
    const link = new URL("/" + file, origin).href;
    const raw = doc.markdownRaw.trim();
    const body = /^#\s/m.test(raw) ? raw : "# " + doc.title + "\n\n" + raw;
    paths.add(file);
    await replace(join(root, file), body + "\n");
    index.push(`- [${doc.title}](${link}) — ${doc.description}`);
    full.push(body, "");
  }
  for (const route of previous) {
    const file = route.slice(1) + ".md";
    if (/^docs\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.md$/.test(file) && !paths.has(file)) {
      await unlink(join(root, file)).catch((error) => { if (error.code !== "ENOENT") throw error; });
    }
  }
  await Promise.all([
    replace(join(root, "llms.txt"), index.join("\n") + "\n"),
    replace(join(root, "llms-full.txt"), full.join("\n")),
  ]);
}

async function replace(file: string, body: string) {
  await mkdir(dirname(file), { recursive: true });
  const staging = file + "." + process.pid + ".tmp";
  await writeFile(staging, body);
  await rename(staging, file);
}
