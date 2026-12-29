import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import LoadingIndicator from "../components/LoadingIndicator";
import { fetchMonthlyHistory } from "../services/notes";
import { getCurrentMonthISO, formatMonthLabel } from "../utils/date";
import "../styles/Insight.css";

function Insight() {
  const navigate = useNavigate();
  const currentMonth = useMemo(() => getCurrentMonthISO(), []);

  const [historyRange, setHistoryRange] = useState("12m"); // "12m" | "all" | "year:YYYY"
  const [historyMonths, setHistoryMonths] = useState([]);
  const [availableYears, setAvailableYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (range) => {
    setLoading(true);
    setError("");
    try {
      let query = { months: 12 };
      if (range === "all") {
        query = { all: true };
      } else if (range.startsWith("year:")) {
        query = { year: range.slice(5) };
      }
      const data = await fetchMonthlyHistory(query);
      setHistoryMonths(data.months ?? []);
      setAvailableYears(data.available_years ?? []);
    } catch (err) {
      const code = err.response?.status;
      const detail = err.response?.data?.detail || err.message;
      setError(
        `Failed to load monthly overview${code ? ` (${code})` : ""}${
          detail ? `: ${detail}` : "."
        }`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(historyRange);
  }, [historyRange, loadHistory]);

  const maxHistoryAbs = useMemo(() => {
    const maxVal = historyMonths.reduce(
      (max, item) => Math.max(max, Math.abs(parseFloat(item.total || 0))),
      0
    );
    return maxVal || 1;
  }, [historyMonths]);

  return (
    <div className="insight-container">
      <header className="insight-header">
        <Link to={`/insight/${currentMonth}`} className="btn btn-secondary">
          Monthly Details
        </Link>
        <Link to="/" className="btn btn-secondary">
          Home
        </Link>
      </header>

      <h1>Monthly Overview</h1>

      {error && (
        <div className="status-message status-error" role="status">
          {error}
        </div>
      )}

      <section className="insight-card">
        <div className="card-header">
          <h2>Months</h2>
          <select
            className="range-select"
            aria-label="Overview time range"
            value={historyRange}
            onChange={(e) => setHistoryRange(e.target.value)}
          >
            <option value="12m">Last 12 months</option>
            <option value="all">All time</option>
            {availableYears.map((yr) => (
              <option key={yr} value={`year:${yr}`}>
                Year {yr}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingIndicator />
        ) : historyMonths.length === 0 ? (
          <p className="empty-state">No historical data recorded yet.</p>
        ) : (
          <div className="bar-list">
            {historyMonths.map((item) => {
              const val = parseFloat(item.total || 0);
              const pct = Math.min(100, (Math.abs(val) / maxHistoryAbs) * 100);
              const isCurrent = item.month === currentMonth;
              return (
                <button
                  key={item.month}
                  type="button"
                  className={`bar-row bar-row-clickable ${
                    isCurrent ? "bar-row-active" : ""
                  }`}
                  onClick={() => navigate(`/insight/${item.month}`)}
                >
                  <span className="bar-label">{formatMonthLabel(item.month)}</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${val < 0 ? "bar-fill-negative" : ""}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="bar-meta">
                    {val.toFixed(2)} <small>({item.count})</small>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default Insight;
