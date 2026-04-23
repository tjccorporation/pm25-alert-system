import AdminSidebar from '../.././components/AdminSidebar';

export const metadata = {
  title: 'Admin Panel - PM2.5 System',
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      {/* แทรก Sidebar ที่เราสร้างไว้ */}
      <AdminSidebar />
      
      {/* พื้นที่หลักสำหรับแสดงเนื้อหา (Content) */}
      <main className="flex-1 overflow-y-auto relative w-full">
        <div className="min-h-full p-4 md:p-8 md:pt-8 pt-20"> {/* เผื่อที่ไว้ให้ปุ่ม Hamburger ในมือถือ */}
          {children}
        </div>
      </main>
    </div>
  );
}