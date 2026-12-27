import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, BookOpen, SlidersHorizontal } from "lucide-react";
import { Lab } from "@/components/learn/Lab";
import { lessons, paths } from "@/lib/learn/library";

const title = "Learn Options Trading With Interactive Examples";
const description = "Practice selling options, managing portfolio risk and structuring trades with free lessons, interactive calculators and worked examples.";
export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/learn" },
  openGraph: { title, description, url: "/learn" },
};

export default function LearnPage() {
  const topics = Object.entries(paths);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <section className="grid items-center gap-8 py-8 md:grid-cols-2 md:gap-10 md:py-12 lg:gap-16">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-teal-800 dark:text-teal-300">
            <BookOpen size={16} /> Trading field guide
          </div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight lg:text-6xl">Learn options</h1>
          <p className="mt-4 max-w-md text-lg leading-7 text-muted-foreground">
            Would you sell next week’s upside for $200? Move the stock price, compare the outcomes, then decide what the premium is worth to you.
          </p>
          <Link href="/learn/covered-call-upside" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-85">
            Start with covered calls <ArrowRight size={16} />
          </Link>
          <nav aria-label="Learning paths" className="mt-8 border-t">
            {topics.map(([id, [name]], index) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center gap-4 border-b text-sm font-medium transition-colors hover:bg-muted">
                <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                {name}
                <ArrowDownRight className="ml-auto text-muted-foreground" size={16} />
              </a>
            ))}
          </nav>
        </div>
        <Lab id="covered" />
      </section>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-foreground pb-4">
        <h2 className="text-2xl font-bold tracking-tight">Field guide</h2>
        <span className="font-mono text-xs text-muted-foreground">{lessons.length} lessons · {lessons.filter((lesson) => lesson.lab).length} interactive tools</span>
      </div>
      {topics.map(([id, [name, brief]], index) => (
        <section key={id} id={id} className="grid scroll-mt-3 gap-3 border-b py-7 md:grid-cols-[1fr_2fr] md:gap-10 md:py-10">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-teal-800 dark:text-teal-300">Path 0{index + 1}</span>
            <h3 className="mt-2 text-xl font-bold tracking-tight lg:text-2xl">{name}</h3>
            <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">{brief}</p>
          </div>
          <ol className="divide-y">
            {lessons.filter((lesson) => lesson.path === id).map((lesson) => (
              <li key={lesson.slug} className="py-5 first:pt-1 last:pb-0">
                <Link className="group flex items-center justify-between gap-4" href={`/learn/${lesson.slug}`}>
                  <div>
                    <h4 className="font-semibold group-hover:underline group-hover:underline-offset-4 md:text-lg">{lesson.title}</h4>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{lesson.summary}</p>
                  </div>
                  <ArrowRight size={18} className="shrink-0 text-muted-foreground group-hover:text-foreground" />
                </Link>
                {lesson.lab && (
                  <Link href={`/learn/${lesson.slug}#experiment`} className="mt-1 inline-flex min-h-9 items-center gap-2 font-mono text-xs font-medium text-teal-800 hover:underline dark:text-teal-300">
                    <SlidersHorizontal size={13} /> Try the tool
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-8 text-sm leading-6 text-muted-foreground">
        All examples are hypothetical. Standard contracts represent 100 shares here. Real trades carry risks including early assignment, execution costs and losses beyond the initial premium on short positions. <Link href="/disclaimer" className="underline">Full disclaimer</Link>
      </p>
    </div>
  );
}
