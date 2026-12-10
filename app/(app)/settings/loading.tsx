import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton body="settings" ledger={false} narrow />;
}
