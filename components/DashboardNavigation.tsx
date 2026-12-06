import Link from "next/link";
import { Activity, BookOpen, ChartNoAxesCombined, Gauge, LayoutDashboard, MessageSquare } from "lucide-react";
import { href, type Filters as Selection } from "@/lib/metrics";

const routes = [
  { path: "/", label: "Overview", icon: LayoutDashboard },
  { path: "/auction", label: "Auction Analysis", shortLabel: "Auction", icon: ChartNoAxesCombined },
  { path: "/pacing", label: "Budget & pacing", shortLabel: "Pacing", icon: Gauge },
  { path: "/changes", label: "What Changed", shortLabel: "Changes", icon: Activity },
  { path: "/ask", label: "Ask the Data", icon: MessageSquare },
  { path: "/data-health", label: "Data health", icon: Activity },
  { path: "/definitions", label: "Metric definitions", shortLabel: "Definitions", icon: BookOpen },
] as const;

export default function DashboardNavigation({
  route,
  value,
  query,
}: {
  route?: string;
  value?: Selection;
  query?: string;
}) {
  return (
    <nav aria-label="Dashboard navigation" className="workspace-navigation">
      {routes.map(({ path, label, icon: Icon, ...item }) => (
        <Link
          key={path}
          aria-current={route === path ? "page" : undefined}
          href={path === "/definitions" ? path : query ? `${path}?${query}` : value ? href(path, value) : path}
          aria-label={label}
        >
          <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
          <span className="workspace-nav-label">{label}</span>
          <span className="workspace-nav-short" aria-hidden="true">{"shortLabel" in item ? item.shortLabel : label}</span>
        </Link>
      ))}
    </nav>
  );
}
