import { SplitSkeleton } from "@/components/skeletons/Skeletons";

/** An order's shape while it loads: its lines, and the money box beside them. */
export default function Loading() {
  return <SplitSkeleton />;
}
