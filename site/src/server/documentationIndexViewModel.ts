import type { DocumentationSectionGroup } from "./documentationSource";
import { escapeHtml } from "./documentationSourceSupport";
import { createDocumentationReaderSections, type DocumentationViewModel } from "./documentationViewModel";

// Bookmarks from the original index point to the corresponding topic in the directory.
const topicAnchors: Record<string, string> = {
  "/docs/getting-started": "getting-started-title",
  "/docs/zenith-contract": "foundations-title",
  "/docs/reference/server-data-api": "server-title",
  "/docs/guides/deployment-targets": "delivery-title",
  "/docs/getting-started/project-structure": "project-structure",
  "/docs/getting-started/first-page": "zen-files",
  "/docs/reactivity/reactivity-model": "reactivity",
  "/docs/routing/pages-layouts-and-dynamic-routes": "routing",
  "/docs/contracts/routing": "routing-contract",
  "/docs/reference/script-server": "server",
  "/docs/guides/styling-and-public-assets": "tailwind",
};

function directoryEntry(path: string, title: string) {
  const link = `<a href="${escapeHtml(path)}">${escapeHtml(title)}</a>`;
  const id = topicAnchors[path];
  return id ? `<li><h3 id="${escapeHtml(id)}" class="scroll-mt-28">${link}</h3></li>` : `<li>${link}</li>`;
}

export function createDocumentationIndexView(groups: DocumentationSectionGroup[]): DocumentationViewModel | null {
  const firstGroup = groups.find((group) => group.entries.length);
  if (!firstGroup) return null;
  const firstArticle = firstGroup.entries[0];
  const sections = createDocumentationReaderSections(groups, firstGroup.section.slug, "/docs");
  const headings = sections.map(({ slug, title }) => ({ id: slug, text: title, level: 2 }));
  const htmlRendered = sections.map(({ slug, title, description, entries }) => {
    const links = entries.map((entry) => directoryEntry(entry.path, entry.title));
    return `<h2 id="${escapeHtml(slug)}" class="scroll-mt-28">${escapeHtml(title)}</h2>`
      + `<p>${escapeHtml(description)}</p><ul data-docs-directory="">${links.join("")}</ul>`;
  }).join("");

  return {
    path: "/docs",
    title: "Start Here",
    description: "Start with Zenith, learn the .zen component model, and follow the canonical routing, reactivity, DOM, and deployment contracts.",
    sectionTitle: "Docs",
    sectionSlug: "",
    sectionDescription: "",
    htmlRendered,
    editUrl: "",
    breadcrumbs: [{ label: "Docs", path: "/docs", current: true }],
    sections,
    headings,
    tags: [],
    previous: null,
    next: { path: firstArticle.path, title: firstArticle.title, excerpt: firstArticle.excerpt },
  };
}
