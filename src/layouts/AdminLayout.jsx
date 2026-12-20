import AdminAppLayout from "../admin/layouts/AdminAppLayout";

export default function AdminLayout({ children, title, subtitle, headerActions }) {
  return (
    <AdminAppLayout title={title} subtitle={subtitle} headerActions={headerActions}>
      {children}
    </AdminAppLayout>
  );
}
