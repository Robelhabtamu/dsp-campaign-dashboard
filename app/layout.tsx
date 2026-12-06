import type { Metadata } from "next";
import { Suspense } from "react";
import { AudioLines } from "lucide-react";
import DashboardNavigation from "@/components/DashboardNavigation";
import WorkspaceNavigation from "@/components/WorkspaceNavigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "DSP Campaign Analytics",
  description: "Campaign performance, budget scenarios and auction analysis",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body>
        <a className="skip-link" href="#workspace-content">Skip to content</a>
        <div className="workspace">
          <aside className="workspace-sidebar">
            <div className="workspace-brand">
              <span className="workspace-mark"><AudioLines size={18} aria-hidden="true" /></span>
              <span>DSP Campaign Analyst</span>
            </div>
            <Suspense fallback={<DashboardNavigation />}>
              <WorkspaceNavigation />
            </Suspense>
            <div className="workspace-dataset">
              <strong>iPinYou historical dataset</strong>
              <span>June 6–12, 2013</span>
            </div>
          </aside>
          <div id="workspace-content" className="workspace-body" tabIndex={-1}>
            {children}
            <footer className="workspace-footer">
              Bid and paid prices use raw dataset units. Recorded costs use scaled units.
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
