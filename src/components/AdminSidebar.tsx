"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export default function AdminSidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

// รายการเมนูในหน้า Admin (อัปเดตให้ตรงกับโฟลเดอร์จริง)
  const menuItems = [
    { name: 'กลับหน้าหลัก (เว็บไซต์)', path: '/', icon: '🏠' },
    { name: 'แผนที่ PM2.5', path: '/admin/map', icon: '🗺️' },
    { name: 'จัดการเรื่องร้องเรียน', path: '/admin/tasks', icon: '📋' },
    { name: 'ตั้งค่าระบบ', path: '/admin/settings', icon: '⚙️' },
  ];

  return (
    <>
      {/* ปุ่ม Hamburger สำหรับมือถือ */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-md text-gray-600 focus:outline-none"
      >
        <span className="text-2xl">{isOpen ? '❌' : '☰'}</span>
      </button>

      {/* ฉากหลังสีดำตอนเปิดเมนูในมือถือ */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* ตัว Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 w-72 bg-white border-r border-gray-200 shadow-xl md:shadow-none transform transition-transform duration-300 ease-in-out flex flex-col
        ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        
        {/* Header ของ Sidebar */}
        <div className="p-6 md:p-8 flex items-center gap-3 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-lg">
            <span className="text-white text-xl">🛡️</span>
          </div>
          <div>
            <h2 className="text-xl font-black text-gray-800 tracking-tight">Admin Panel</h2>
            <p className="text-xs font-bold text-gray-400 uppercase">System Control</p>
          </div>
        </div>

        {/* เมนู */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = pathname === item.path;
            
            return (
              <Link 
                key={item.path} 
                href={item.path}
                onClick={() => setIsOpen(false)} // ปิดเมนูเมื่อกด (สำหรับมือถือ)
                className={`
                  flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold text-sm transition-all duration-200
                  ${isActive 
                    ? 'bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 shadow-sm border border-blue-100' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
              >
                <span className={`text-xl ${isActive ? 'scale-110 drop-shadow-sm' : 'grayscale opacity-70'}`}>
                  {item.icon}
                </span>
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Footer ของ Sidebar */}
        <div className="p-6 border-t border-gray-100">
          <div className="bg-gray-50 rounded-2xl p-4 flex items-center gap-3 border border-gray-200">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-xl flex-shrink-0">
              👨‍💻
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-gray-800 truncate">Administrator</p>
              <p className="text-xs text-green-600 font-bold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Online
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}