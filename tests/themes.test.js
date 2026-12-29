import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TEMPLATES, THEMES } from '../src/pdf/templates';

test('every theme has a real layout, its own look and both previews', () => {
  const all = Object.entries(THEMES); expect(all.length).toBeGreaterThanOrEqual(15);
  for (const [k, t] of all) { expect(TEMPLATES).toHaveProperty(t.template); expect(t.accent).toMatch(/^#[0-9a-f]{6}$/); expect(existsSync(`public/previews/${k}.webp`), k).toBe(true); expect(existsSync(`public/previews/small/${k}.webp`), k).toBe(true); }
  expect(new Set(all.map(([, t]) => t.template + t.accent)).size).toBe(all.length);
});
