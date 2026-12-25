import type { Metadata } from "next";
import Link from "next/link";
import { ListCard } from "@/components/list/ListCard";
import { categoryPhoto, ListHead } from "@/components/list/ListHead";
import { activeCategories } from "@/lib/catalog";
import { DEPARTMENTS } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";

export const metadata: Metadata = {
  title: "All categories",
  description: "Everything Compare Empire compares: phones, tablets, smartwatches, laptops, PC parts, TVs, audio, gaming, cameras and more across Australian stores.",
  alternates: { canonical: "/categories" },
};

export default function CategoriesPage() {
  const live = activeCategories();
  return (
    <div className="container-x pt-6 sm:pt-10">
      <ListHead photos={live.slice(0, 3).flatMap((c) => categoryPhoto(c.id as CategoryId, "au") ?? [])}>
        <h1 className="page-title">All categories</h1>
        <p className="page-lede">Every category we compare, checked at every store we cover each morning.</p>
      </ListHead>
      {DEPARTMENTS.map((d) => {
        const cats = live.filter((c) => c.department === d.id);
        if (!cats.length) return null;
        return (
          <section key={d.id} id={`dept-${d.id}`} className="mt-10 scroll-mt-24">
            <h2 className="text-xl font-bold tracking-tight">{d.name}</h2>
            <div className="line-up">
              {cats.map((c) => <ListCard key={c.id} id={c.id} c={c} href={c.href} region="au" />)}
            </div>
          </section>
        );
      })}
      <p className="mt-10 text-sm text-ink-mute">
        Missing something? <Link prefetch={false} href="/about#feedback" className="text-brand hover:underline">Tell us</Link> — we add the most-requested next.
      </p>
    </div>
  );
}
