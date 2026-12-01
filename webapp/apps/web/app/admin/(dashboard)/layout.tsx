import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { AdminSidebar } from '../../../components/admin/AdminSidebar';
import { ApiError, auth } from '../../../lib/api';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  let admin;
  try {
    const res = await auth.me();
    admin = res.admin;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect('/admin/login');
    throw err;
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg md:flex-row">
      <AdminSidebar admin={admin} />
      <main className="min-w-0 flex-1 overflow-x-clip p-4 sm:p-8">{children}</main>
    </div>
  );
}
