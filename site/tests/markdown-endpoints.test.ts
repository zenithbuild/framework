import { expect, test } from "bun:test";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { writeMarkdownEndpoints } from "../scripts/lib/markdown-endpoints";
import { discoverLocalDocumentationEntries } from "../src/server/localDocumentationSource";

test("public Markdown and LLM indexes use the published source and remove retired entries", async () => {
  const root = await mkdtemp(join(tmpdir(), "zenith-markdown-"));
  try {
    const docs = await discoverLocalDocumentationEntries();
    const guide = docs.find((doc) => doc.path === "/docs/getting-started")!;
    const origin = "https://example.test";
    await writeMarkdownEndpoints(root, docs, origin, []);
    const index = await readFile(join(root, "llms.txt"), "utf8");
    const full = await readFile(join(root, "llms-full.txt"), "utf8");
    for (const doc of docs) {
      expect(index).toContain(origin + doc.path + ".md");
      expect(full).toContain(doc.markdownRaw.trim());
    }
    const file = join(root, "docs/getting-started.md");
    expect(await readFile(file, "utf8")).toContain(guide.markdownRaw.trim());
    await writeMarkdownEndpoints(root, docs.filter((doc) => doc !== guide), origin, [guide.path]);
    await expect(access(file)).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
