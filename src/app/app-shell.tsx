import type { ReactNode } from "react";
import Link from "next/link";
import { BRAND } from "@/brand";
import { Nav, Sidebar } from "@/components/nav";
import { PipelineSync } from "@/lib/pipeline-sync";
import { WorkbenchProvider } from "@/lib/store";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <WorkbenchProvider>
      <PipelineSync label="Visitor" />
      <Nav />
      {BRAND.demo && (
        <p className="no-print border-b border-line bg-panel-2/60 px-4 py-2 text-center text-xs text-muted">
          {BRAND.demo.banner}{" "}
          <Link href="/about" className="font-medium text-accent hover:underline">
            About this demo →
          </Link>
        </p>
      )}
      <div className="mx-auto flex w-full max-w-[1400px] flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 py-10 lg:px-8">{children}</main>
      </div>
      <footer className="no-print border-t border-line px-4 py-6 text-center text-xs text-muted">
        {BRAND.demo?.disclaimer ?? "Internal strategy tool. Figures come from public materials and editable assumptions, not verified M&V."}
      </footer>
    </WorkbenchProvider>
  );
}
