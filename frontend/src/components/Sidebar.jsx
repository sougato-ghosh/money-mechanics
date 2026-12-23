import React from "react";
import { Link } from "react-router-dom";
import "./Sidebar.css";

const Sidebar = ({ isOpen, toggleSidebar }) => {
  return (
    <div className={`sidebar ${isOpen ? "open" : ""}`}>
      <div className="sidebar-header">
        <h2>USER</h2>
      </div>
      <button type="button" onClick={toggleSidebar} className="close-btn" aria-label="Close menu">
        &times;
      </button>
      <nav className="sidebar-nav">
        <ul>
          <li>
            <Link to="/" className="sidebar-link" onClick={toggleSidebar}>
              Home
            </Link>
          </li>
          <li>
            <Link to="/insight" className="sidebar-link" onClick={toggleSidebar}>
              Insight
            </Link>
          </li>
          <li>
            <Link to="/download-data" className="sidebar-link" onClick={toggleSidebar}>
              Download data
            </Link>
          </li>
          <li>
            <Link to="/logout" className="sidebar-link" onClick={toggleSidebar}>
              Logout
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;
