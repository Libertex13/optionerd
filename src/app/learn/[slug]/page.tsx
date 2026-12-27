import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Calculator, ChevronDown, ChevronRight } from "lucide-react";
import { Lab } from "@/components/learn/Lab";
import { DecisionJournal } from "@/components/learn/DecisionJournal";
import { getLesson, lessons, paths, references } from "@/lib/learn/library";
import { getStrategyBySlug } from "@/lib/strategies/definitions";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return lessons.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = getLesson((await params).slug);
  if (!lesson) return {};
  const { title, summary: description, slug } = lesson;
  const url = `/learn/${slug}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { type: "article", title, description, url },
  };
}

export default async function LessonPage({ params }: Props) {
  const lesson = getLesson((await params).slug);
  if (!lesson) notFound();
  const topic = paths[lesson.path][0];
  const sequence = lessons.filter((item) => item.path === lesson.path);
  const position = sequence.indexOf(lesson);
  const next = lessons[lessons.indexOf(lesson) + 1] ?? lessons[0];
  const [question, answer] = lesson.check;
  const schema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: lesson.title,
    description: lesson.summary,
    articleSection: topic,
    author: { "@type": "Organization", name: "optioNerd", url: "https://optionerd.com" },
    mainEntityOfPage: `https://optionerd.com/learn/${lesson.slug}`,
  };
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 border-b py-5 font-mono text-xs text-muted-foreground">
        <Link href="/learn" className="hover:underline">Learn</Link>
        <ChevronRight size={14} />
        <Link href={`/learn#${lesson.path}`} className="hover:underline">{topic}</Link>
      </nav>
      <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-[minmax(0,44rem)_1fr] lg:gap-16">
        <article className="min-w-0">
          <div className="font-mono text-xs uppercase tracking-widest text-teal-800 dark:text-teal-300">
            {topic} · {position + 1} of {sequence.length}
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance md:text-5xl md:leading-tight">{lesson.title}</h1>
          <p className="mt-5 text-lg leading-8 text-muted-foreground">{lesson.intro}</p>
          <section className="my-8 border-l-2 border-teal-600 bg-muted/60 p-5 sm:p-6">
            <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Worked example</div>
            <h2 className="mt-2 text-xl font-bold tracking-tight">{lesson.example[0]}</h2>
            <p className="mt-3 leading-7">{lesson.example[1]}</p>
          </section>
          {lesson.lab === "journal" ? <DecisionJournal /> : lesson.lab && <Lab key={lesson.lab} id={lesson.lab} />}
          {lesson.sections.map(([heading, ...paragraphs]) => (
            <section key={heading} className="mt-9">
              <h2 className="text-2xl font-bold tracking-tight">{heading}</h2>
              {paragraphs.map((paragraph) => <p key={paragraph} className="mt-4 leading-7 sm:text-lg sm:leading-8">{paragraph}</p>)}
            </section>
          ))}
          <section className="mt-10 rounded-lg border bg-card p-5">
            <h2 className="font-mono text-xs uppercase tracking-widest text-teal-800 dark:text-teal-300">Check your thinking</h2>
            <p className="my-3 text-lg font-semibold">{question}</p>
            <details className="group border-t">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium">
                <span className="group-open:hidden">Reveal answer</span>
                <span className="hidden group-open:block">Hide answer</span>
                <ChevronDown size={16} className="group-open:rotate-180" />
              </summary>
              <p className="leading-7">{answer}</p>
            </details>
          </section>
          <nav aria-label="Next lesson" className="mt-8">
            <Link href={`/learn/${next.slug}`} className="group block border-y py-5">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Next · {paths[next.path][0]}</span>
              <span className="mt-2 flex items-center justify-between gap-6 text-lg font-semibold group-hover:underline">
                {next.title}<ArrowRight size={20} className="shrink-0" />
              </span>
            </Link>
          </nav>
          <h2 className="mt-8 text-sm font-semibold">Further reading</h2>
          <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
            {lesson.sources.map((key) => <li key={key}><a className="underline underline-offset-4" href={references[key][1]}>{references[key][0]}</a></li>)}
          </ul>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">Educational examples use hypothetical prices, 100 shares per contract and no transaction costs unless specified. Options carry significant risk. <Link className="underline" href="/disclaimer">Full disclaimer</Link></p>
        </article>
        <aside className="space-y-8 text-sm">
          <nav aria-label="In this path">
            <h2 className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">In this path</h2>
            {sequence.map((item, index) => (
              <Link key={item.slug} href={`/learn/${item.slug}`} aria-current={item === lesson ? "page" : undefined}
                className="flex items-baseline gap-3 border-l-2 px-4 py-3 leading-5 hover:bg-muted aria-[current=page]:border-teal-600 aria-[current=page]:bg-muted aria-[current=page]:font-semibold">
                <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>{item.title}
              </Link>
            ))}
          </nav>
          <nav aria-label="Calculators">
            <h2 className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">Build a trade</h2>
            {lesson.calculators.map((slug) => (
              <Link key={slug} href={`/calculator/${slug}`} className="mb-2 flex items-center gap-3 rounded-md border bg-card px-3 py-3 hover:bg-accent">
                <Calculator size={16} /> {getStrategyBySlug(slug)!.name} calculator
              </Link>
            ))}
          </nav>
          <nav aria-label="Related lessons">
            <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Related lessons</h2>
            {lesson.related.filter((slug) => getLesson(slug)?.path !== lesson.path).map((slug) => (
              <Link key={slug} href={`/learn/${slug}`} className="block border-b py-3 leading-5 hover:underline">{getLesson(slug)!.title}</Link>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}
