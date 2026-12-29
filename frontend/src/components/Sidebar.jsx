import React from "react";
import { Link } from "react-router-dom";
import { getCurrentMonthISO } from "../utils/date";
import "./Sidebar.css";

const Sidebar = ({ isOpen, toggleSidebar }) => {
  const currentMonth = getCurrentMonthISO();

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
            <Link
              to={`/insight/${currentMonth}`}
              className="sidebar-link"
              onClick={toggleSidebar}
            >
              Monthly Details
            </Link>
          </li>
          <li>
            <Link to="/insight" className="sidebar-link" onClick={toggleSidebar}>
              Monthly Overview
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
