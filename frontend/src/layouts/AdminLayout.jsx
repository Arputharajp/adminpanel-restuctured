import React, { useState } from "react";
import { Outlet } from "react-router-dom";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import Breadcrumbs from "../components/Breadcrumbs";
import CommandPalette from "../components/CommandPalette";
import { useTheme } from "../hooks";

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [dark, setDark] = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Toggle sidebar only when the hamburger button is clicked.
  const handleMenu = () => {
    setSidebarOpen((current) => !current);
  };

  const handleOpenSearch = (initialQuery = "") => {
    setSearchQuery(typeof initialQuery === "string" ? initialQuery : "");
    setSearchOpen(true);
  };

  // Global keyboard shortcut: Ctrl+K / Cmd+K opens the search bar
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased dark:bg-slate-950 dark:text-slate-100 font-sans">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div
        className={`min-h-screen transition-[margin] duration-300 ${
          sidebarOpen ? "ml-0 md:ml-64" : "ml-0"
        }`}
      >
        <Header 
          dark={dark}
          onTheme={() => setDark((prev) => !prev)}
          onMenu={handleMenu}
          onSearch={handleOpenSearch}
        />

        <main className="p-2 sm:p-3 md:p-4">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>

      {searchOpen && (
        <CommandPalette
          initialQuery={searchQuery}
          onClose={() => {
            setSearchOpen(false);
            setSearchQuery("");
          }}
        />
      )}
    </div>
  );
}
