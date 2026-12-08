import { LoaderCircle } from "lucide-react";
import { Suspense } from "react";
import { NotFoundView } from "@/components/NotFound";
import { adminUser, pendingRequests } from "@/lib/server/admin";
import { Dashboard } from "./Sidebar";
import { Toaster } from "./ui";

/*
 * The admin pages have their own frame (sidebar, top bar), not the site's
 * header. Only admins see it: anyone else gets the same answer as for a page
 * that doesn't exist, rendered here rather than thrown, so Next.js can still
 * check the pages without a session.
 */
async function Gate({ children }: { children: React.ReactNode }) {
  const me = await adminUser();
  if (!me) return <NotFoundView />;
  return (
    <Toaster>
      <Dashboard email={me.email} requests={await pendingRequests()}>
        {children}
      </Dashboard>
    </Toaster>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-admin-bg">
          <LoaderCircle className="h-6 w-6 animate-spin text-muted" />
        </div>
      }
    >
      <Gate>{children}</Gate>
    </Suspense>
  );
}
