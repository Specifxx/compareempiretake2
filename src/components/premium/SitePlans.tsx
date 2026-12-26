"use client";

import { MemberPlans } from "@/components/plans/MemberPlans";
import { useRegion } from "@/lib/use-region";

/** /premium on this site: the shared plan page, for the visitor's own market. */
export function SitePlans({ photos }: { photos: { src: string; name: string }[] }) {
  return <MemberPlans photos={photos} region={useRegion()} views={[{ href: "/account", label: "My alerts" }]} />;
}
