import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { createTempProject, npmInstall, runCli, scaffoldZenithProject } from './project.js';
import { assertSuccess, getFreePort, runCommandSync, startProcess, waitForHttp } from './process.js';
import { diffHashPairs, hashTree } from './fs.js';

function createPrng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state;
  };
}

function nextInt(next, maxExclusive) {
  if (maxExclusive <= 1) return 0;
  return next() % maxExclusive;
}

function componentTagName(id) {
  return `Comp${id}`;
}

function renderComponentTree(next, depth, maxDepth, maxBreadth, idRef, componentFiles) {
  const id = idRef.value++;
  const tag = componentTagName(id);
  const childTags = [];

  if (depth < maxDepth) {
    const shouldBranch = depth < 2 || nextInt(next, 100) < 65;
    if (shouldBranch) {
      const childCount = 1 + nextInt(next, maxBreadth);
      for (let i = 0; i < childCount; i += 1) {
        childTags.push(renderComponentTree(next, depth + 1, maxDepth, maxBreadth, idRef, componentFiles));
      }
    }
  }

  const importLines = childTags.map((childTag) => `import ${childTag} from './${childTag}.zen'`);
  const childMarkup = childTags.map((childTag) => `<${childTag} />`).join('\n');

  componentFiles[`${tag}.zen`] = [
    '<script lang="ts">',
    ...importLines,
    'const count = signal(0)',
    'function inc() { count.set(count.get() + 1) }',
    '</script>',
    '<section>',
    '  <button on:click={inc}>{count}</button>',
    childMarkup,
    '</section>'
  ].filter((line) => line.length > 0).join('\n');

  return tag;
}

function generateFixture(seed, options = {}) {
  const maxDepth = options.maxDepth ?? 6;
  const maxBreadth = options.maxBreadth ?? 4;
  const next = createPrng(seed);
  const idRef = { value: 0 };
  const componentFiles = {};

  const indexRootTag = renderComponentTree(next, 0, maxDepth, maxBreadth, idRef, componentFiles);
  const aboutRootTag = renderComponentTree(next, 0, Math.max(2, maxDepth - 2), maxBreadth, idRef, componentFiles);

  const usersId = 1 + nextInt(next, 99);
  const router = nextInt(next, 2) === 0;
  const pages = {
    'index.zen': `<script lang="ts">
import ${indexRootTag} from '../components/${indexRootTag}.zen'
</script>
<main><h1>Stress ${seed}</h1><a id="about-link" href="/about">About</a><a id="user-link" href="/users/${usersId}">User</a><${indexRootTag} /></main>`,
    'about.zen': `<script lang="ts">
import ${aboutRootTag} from '../components/${aboutRootTag}.zen'
</script>
<main><h1>About ${seed}</h1><a id="home-link" href="/">Home</a><${aboutRootTag} /></main>`,
    'users/[id].zen': '<main><h1 id="user-page">User {params.id}</h1></main>'
  };

  return { router, pages, componentFiles, usersId };
}

async function writeFixturePages(root, fixture) {
  const pagesDir = path.join(root, 'pages');
  const componentsDir = path.join(root, 'components');
  await fs.rm(pagesDir, { recursive: true, force: true });
  await fs.rm(componentsDir, { recursive: true, force: true });
  await fs.mkdir(path.join(pagesDir, 'users'), { recursive: true });

  await fs.writeFile(path.join(root, 'zenith.config.js'), `export default {\n  router: ${fixture.router ? 'true' : 'false'}\n};\n`, 'utf8');

  for (const [rel, content] of Object.entries(fixture.pages)) {
    const abs = path.join(pagesDir, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, 'utf8');
  }

  for (const [rel, content] of Object.entries(fixture.componentFiles)) {
    const abs = path.join(componentsDir, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, 'utf8');
  }
}

async function verifyPlaywrightNavigation(root, expectedUserPath) {
  const port = await getFreePort();
  const preview = startProcess('npm', ['run', 'preview', '--silent', '--', String(port)], { cwd: root });
  const browser = await chromium.launch({ headless: true });

  try {
    await waitForHttp(`http://localhost:${port}/`, { expectStatuses: [200], timeoutMs: 45000 });
    const page = await browser.newPage();
    await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
    await page.click('#about-link', { timeout: 3000 });
    await page.waitForTimeout(250);
    await page.click('#home-link', { timeout: 3000 });
    await page.waitForTimeout(250);
    await page.click('#user-link', { timeout: 3000 });
    await page.waitForTimeout(250);

    const pathname = await page.evaluate(() => window.location.pathname);
    if (pathname !== expectedUserPath) {
      throw new Error(`expected pathname ${expectedUserPath}, got ${pathname}`);
    }
  } finally {
    await browser.close();
    await preview.stop();
  }
}

export async function runStressHarness(options = {}) {
  const fixtureCount = options.fixtureCount ?? 100;
  const firstSeed = options.firstSeed ?? 1;
  const maxDepth = options.maxDepth ?? 6;
  const maxBreadth = options.maxBreadth ?? 4;
  const playwrightSamples = options.playwrightSamples ?? 5;

  const root = await createTempProject('zenith-phase15');
  await scaffoldZenithProject(root, {
    router: true,
    pages: { 'index.zen': '<main><h1>Seed</h1></main>' }
  });

  assertSuccess(npmInstall(root), 'npm install');

  const relocated = await createTempProject('zenith-phase15-relocated');
  await scaffoldZenithProject(relocated, {
    router: true,
    pages: { 'index.zen': '<main><h1>Seed</h1></main>' }
  });
  assertSuccess(npmInstall(relocated), 'npm install relocated fixture');
  const fixtureSummaries = [];
  const navigationSeeds = [];

  for (let i = 0; i < fixtureCount; i += 1) {
    const seed = firstSeed + i;
    const fixture = generateFixture(seed, { maxDepth, maxBreadth });
    await writeFixturePages(root, fixture);

    const buildA = runCli(root, ['build']);
    assertSuccess(buildA, `zenith build fixture#${seed} passA`);
    const hashA = await hashTree(path.join(root, 'dist'));

    await writeFixturePages(relocated, fixture);
    const buildB = runCli(relocated, ['build']);
    assertSuccess(buildB, `zenith build fixture#${seed} passB`);
    const hashB = await hashTree(path.join(relocated, 'dist'));

    const diffs = diffHashPairs(hashA, hashB);
    if (diffs.length > 0) {
      throw new Error(`determinism drift fixture#${seed}: ${JSON.stringify(diffs.slice(0, 5))}`);
    }

    if (fixture.router && navigationSeeds.length < playwrightSamples) {
      await verifyPlaywrightNavigation(root, `/users/${fixture.usersId}`);
      navigationSeeds.push(seed);
    }

    fixtureSummaries.push({
      seed,
      router: fixture.router,
      files: hashA.length,
      sha256: Object.fromEntries(hashA)
    });
  }

  const hasBun = runCommandSync('bun', ['--version']).status === 0;
  if (hasBun) {
    const fixture = generateFixture(9001, { maxDepth, maxBreadth });
    await writeFixturePages(root, fixture);

    const npmBuild = runCli(root, ['build']);
    assertSuccess(npmBuild, 'npm build (pm parity)');
    const npmHashes = await hashTree(path.join(root, 'dist'));

    await fs.rm(path.join(root, 'node_modules'), { recursive: true, force: true });
    await fs.rm(path.join(root, 'dist'), { recursive: true, force: true });
    await fs.rm(path.join(root, 'package-lock.json'), { force: true });
    await fs.rm(path.join(root, 'bun.lockb'), { force: true });

    const bunInstall = runCommandSync('bun', ['install'], { cwd: root });
    assertSuccess(bunInstall, 'bun install (pm parity)');
    const bunBuild = runCommandSync('bun', ['run', 'build'], { cwd: root });
    assertSuccess(bunBuild, 'bun build (pm parity)');
    const bunHashes = await hashTree(path.join(root, 'dist'));

    const diffs = diffHashPairs(npmHashes, bunHashes);
    if (diffs.length > 0) {
      throw new Error(`npm/bun drift in stress harness: ${JSON.stringify(diffs.slice(0, 5))}`);
    }
  }

  await Promise.all([root, relocated].map((dir) => fs.rm(dir, { recursive: true, force: true })));
  return {
    fixtureCount,
    maxDepth,
    maxBreadth,
    navigationSeeds,
    fixtures: fixtureSummaries
  };
}
