"use client";

import { MemberPlans } from "@/components/plans/MemberPlans";
import { useRegion } from "@/lib/use-region";

/** /premium on this site: the shared plan page, for the visitor's own market. */
export function SitePlans() {
  return <MemberPlans region={useRegion()} views={[{ href: "/account", label: "My alerts" }]} />;
}
