import type { Metadata } from "next";
import { SearchView } from "@/components/search-view";
import { search } from "@/lib/search";
import { cleanQuery } from "@/lib/search-rules";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q: param } = await searchParams;
  const raw = typeof param === "string" ? param : "";
  const q = cleanQuery(raw);
  const groups = q ? await search(q) : null;
  return <SearchView key={q} q={q} raw={raw} groups={groups} />;
}
