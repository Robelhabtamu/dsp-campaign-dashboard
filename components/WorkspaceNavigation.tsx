"use client";

import { usePathname, useSearchParams } from "next/navigation";
import DashboardNavigation from "./DashboardNavigation";

export default function WorkspaceNavigation() {
  const route = usePathname();
  const search = useSearchParams();
  const context = new URLSearchParams();
  for (const key of ["campaign", "from", "to"]) {
    const values = search.getAll(key);
    if (values.length === 1 && values[0]) context.set(key, values[0]);
  }
  return <DashboardNavigation route={route} query={context.toString()} />;
}
