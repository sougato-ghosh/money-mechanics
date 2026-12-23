import React, { useState } from "react";
import Sidebar from "./Sidebar";

function Layout({ children }) {
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => setSidebarOpen((open) => !open);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <>
      <div
        className={`overlay ${isSidebarOpen ? "active" : ""}`}
        onClick={closeSidebar}
      />
      <button
        type="button"
        className="menu-button"
        onClick={toggleSidebar}
        aria-label="Toggle menu"
      >
        <span className="material-icons">{isSidebarOpen ? "close" : "menu"}</span>
      </button>
      <Sidebar isOpen={isSidebarOpen} toggleSidebar={closeSidebar} />
      {children}
    </>
  );
}

export default Layout;
