import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { listBuilds, toPublic } from "@/lib/meta";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!adminEnabled()) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Admin is turned off</h1>
        <p className="mt-2 text-muted">
          Set the <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-sm">ADMIN_PASSWORD</code>{" "}
          environment variable to enable it.
        </p>
      </div>
    );
  }

  if (!(await isAdmin())) return <AdminLogin />;

  const builds = await listBuilds();
  return <AdminDashboard builds={builds.map(toPublic)} />;
}
