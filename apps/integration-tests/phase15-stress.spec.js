// PHASE 15 — Stress and mutation hardening.
// Generates many deterministic component fixtures and enforces build stability.

import { writeFile } from 'node:fs/promises';
import { describe, test, expect, jest } from '@jest/globals';
import { runStressHarness } from './helpers/stress-harness.js';

jest.setTimeout(1200000);

describe('Phase 15: stress harness', () => {
  test('100 generated fixtures compile, hydrate, and remain deterministic', async () => {
    const summary = await runStressHarness({
      fixtureCount: 100,
      maxDepth: 6,
      maxBreadth: 4,
      playwrightSamples: 5
    });

    if (process.env.ZENITH_QUALIFICATION_HASHES) {
      await writeFile(process.env.ZENITH_QUALIFICATION_HASHES, JSON.stringify(summary, null, 2) + '\n');
    }
    expect(summary.fixtureCount).toBe(100);
    expect(summary.fixtures.length).toBe(100);
    expect(summary.maxDepth).toBe(6);
    expect(summary.maxBreadth).toBe(4);
    const firstRoutedSeeds = summary.fixtures
      .filter((fixture) => fixture.router)
      .slice(0, 5)
      .map((fixture) => fixture.seed);
    expect(summary.navigationSeeds).toHaveLength(5);
    expect(summary.navigationSeeds).toEqual(firstRoutedSeeds);

    for (let i = 0; i < summary.fixtures.length; i += 1) {
      expect(summary.fixtures[i].files).toBeGreaterThan(0);
    }
  });
});
