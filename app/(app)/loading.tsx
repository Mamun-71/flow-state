import { PageSkeleton } from "@/components/page-skeleton";

/** Study > Today (and the fallback for any page without its own). */
export default function Loading() {
  return <PageSkeleton body="today" />;
}
