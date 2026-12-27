import { expect, it } from "vitest";
import { getAllStrategySlugs } from "@/lib/strategies/definitions";
import { lessons, paths } from "@/lib/learn/library";

it("keeps the guide, labs and calculator links connected", () => {
  const slugs = lessons.map((lesson) => lesson.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
  expect(new Set(lessons.map((lesson) => lesson.path))).toEqual(new Set(Object.keys(paths)));
  expect(new Set(lessons.flatMap((lesson) => lesson.calculators))).toEqual(new Set(getAllStrategySlugs()));
  const tools = lessons.map((lesson) => lesson.lab).filter(Boolean);
  expect(new Set(tools).size).toBe(tools.length);
  for (const path of Object.keys(paths)) {
    expect(lessons.some((lesson) => lesson.path === path && lesson.lab)).toBe(true);
  }
  for (const lesson of lessons) {
    expect(lesson.slug).toMatch(/^[a-z0-9-]+$/);
    expect(lesson.related).not.toContain(lesson.slug);
    expect(lesson.related.length).toBeGreaterThan(0);
    for (const slug of lesson.related) expect(slugs).toContain(slug);
  }
});
