import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import Note from "../components/Note";
import LoadingIndicator from "../components/LoadingIndicator";
import {
  fetchNotes,
  fetchMonthlySummary,
  fetchMonthlyHistory,
  bulkDeleteNotes,
} from "../services/notes";
import {
  getCurrentMonthISO,
  formatMonthLabel,
  deriveCategory,
} from "../utils/date";
import "../styles/Insight.css";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function MonthDetail() {
  const { month } = useParams();
  const navigate = useNavigate();
  const currentMonth = useMemo(() => getCurrentMonthISO(), []);

  const selectedMonth = MONTH_PATTERN.test(month || "") ? month : currentMonth;

  const [availableMonths, setAvailableMonths] = useState([]);
  const [notes, setNotes] = useState([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Gmail-style multi-select state
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [status, setStatus] = useState(null);

  const monthCacheRef = useRef({});
  const selectAllRef = useRef(null);

  // Fetch list of months with recorded data once for the dropdown
  useEffect(() => {
    let isMounted = true;
    fetchMonthlyHistory({ all: true })
      .then((data) => {
        if (!isMounted) return;
        const months = (data.months ?? []).map((item) => item.month);
        setAvailableMonths(months);
      })
      .catch(() => {
        // Dropdown still works with currentMonth + selectedMonth
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const monthOptions = useMemo(() => {
    const set = new Set([currentMonth, selectedMonth, ...availableMonths]);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [currentMonth, selectedMonth, availableMonths]);

  const loadMonth = useCallback(async (monthStr) => {
    const cached = monthCacheRef.current[monthStr];
    if (cached) {
      setNotes(cached.notes);
      setTotalAmount(cached.total);
      setCategories(cached.categories);
      setPage(cached.page);
      setHasNextPage(cached.hasNextPage);
      setLoading(false);
      return;
    }

    setLoading(true);
    setStatus(null);
    try {
      const [notesData, summaryData] = await Promise.all([
        fetchNotes({ month: monthStr, page: 1 }),
        fetchMonthlySummary(monthStr),
      ]);
      const entry = {
        notes: notesData.results ?? notesData,
        total: parseFloat(summaryData.total || 0),
        categories: summaryData.categories ?? [],
        page: 1,
        hasNextPage: Boolean(notesData.next),
      };
      monthCacheRef.current[monthStr] = entry;
      setNotes(entry.notes);
      setTotalAmount(entry.total);
      setCategories(entry.categories);
      setPage(entry.page);
      setHasNextPage(entry.hasNextPage);
    } catch (err) {
      const code = err.response?.status;
      const detail = err.response?.data?.detail || err.message;
      setStatus({
        type: "error",
        text: `Failed to load month details${code ? ` (${code})` : ""}${
          detail ? `: ${detail}` : "."
        }`,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  // Reset selection & load data whenever selectedMonth changes
  useEffect(() => {
    setSelectedIds(new Set());
    setConfirmingDelete(false);
    loadMonth(selectedMonth);
  }, [selectedMonth, loadMonth]);

  const selectedCount = selectedIds.size;
  const allSelected = notes.length > 0 && selectedCount === notes.length;
  const someSelected = selectedCount > 0 && selectedCount < notes.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const toggleSelectOne = (id) => {
    setConfirmingDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    setConfirmingDelete(false);
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(notes.map((n) => n.id)));
    }
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setConfirmingDelete(false);
  };

  const handleLoadMore = async () => {
    if (loadingMore || !hasNextPage) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const data = await fetchNotes({ month: selectedMonth, page: nextPage });
      const appended = [...notes, ...(data.results ?? [])];
      const nextHasMore = Boolean(data.next);
      setNotes(appended);
      setHasNextPage(nextHasMore);
      setPage(nextPage);
      if (monthCacheRef.current[selectedMonth]) {
        monthCacheRef.current[selectedMonth] = {
          ...monthCacheRef.current[selectedMonth],
          notes: appended,
          page: nextPage,
          hasNextPage: nextHasMore,
        };
      }
    } catch {
      setStatus({ type: "error", text: "Failed to load more entries." });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || isDeleting) return;

    setIsDeleting(true);
    setStatus(null);
    try {
      await bulkDeleteNotes(ids);

      const deletedSet = new Set(ids);
      const removedNotes = notes.filter((n) => deletedSet.has(n.id));
      const nextNotes = notes.filter((n) => !deletedSet.has(n.id));

      // Accumulate amount & category deltas from removed rows
      let removedSum = 0;
      const categoryDeltas = {};
      for (const note of removedNotes) {
        const amt = parseFloat(note.amount);
        const validAmt = Number.isFinite(amt) ? amt : 0;
        removedSum += validAmt;
        const cat = deriveCategory(note.title);
        if (!categoryDeltas[cat]) {
          categoryDeltas[cat] = { count: 0, amount: 0 };
        }
        categoryDeltas[cat].count += 1;
        categoryDeltas[cat].amount += validAmt;
      }

      const nextTotal = totalAmount - removedSum;
      const nextCategories = categories
        .map((cat) => {
          const delta = categoryDeltas[cat.category];
          if (!delta) return cat;
          const updatedCount = cat.count - delta.count;
          const updatedTotal = parseFloat(cat.total) - delta.amount;
          return {
            ...cat,
            count: updatedCount,
            total: updatedTotal.toFixed(2),
          };
        })
        .filter((cat) => cat.count > 0);

      setNotes(nextNotes);
      setTotalAmount(nextTotal);
      setCategories(nextCategories);
      setSelectedIds(new Set());
      setConfirmingDelete(false);

      if (monthCacheRef.current[selectedMonth]) {
        monthCacheRef.current[selectedMonth] = {
          ...monthCacheRef.current[selectedMonth],
          notes: nextNotes,
          total: nextTotal,
          categories: nextCategories,
        };
      }

      setStatus({
        type: "success",
        text: `Deleted ${ids.length} ${ids.length === 1 ? "entry" : "entries"}.`,
      });
    } catch {
      setStatus({ type: "error", text: "Failed to delete selected entries." });
    } finally {
      setIsDeleting(false);
    }
  };

  const maxCategoryAbs = useMemo(() => {
    const maxVal = categories.reduce(
      (max, item) => Math.max(max, Math.abs(parseFloat(item.total || 0))),
      0
    );
    return maxVal || 1;
  }, [categories]);

  const goToMonth = (nextMonth) => {
    navigate(`/insight/${nextMonth}`);
  };

  return (
    <div className="insight-container">
      <header className="insight-header">
        <Link to="/insight" className="btn btn-secondary">
          &larr; Monthly Overview
        </Link>
        <Link to="/" className="btn btn-secondary">
          Home
        </Link>
      </header>

      <h1>Monthly Details</h1>

      {status && (
        <div
          className={`status-message ${
            status.type === "error" ? "status-error" : "status-success"
          }`}
          role="status"
        >
          {status.text}
        </div>
      )}

      <div className="insight-summary">
        <div className="month-controls">
          <select
            className="range-select"
            aria-label="Select month"
            value={selectedMonth}
            onChange={(e) => goToMonth(e.target.value)}
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
          <div>
            <h2>Total: {totalAmount.toFixed(2)}</h2>
            {selectedMonth !== currentMonth && (
              <button
                type="button"
                className="link-button"
                onClick={() => goToMonth(currentMonth)}
              >
                Back to current month
              </button>
            )}
          </div>
        </div>
      </div>

      {!loading && categories.length > 0 && (
        <section className="insight-card">
          <div className="card-header">
            <h2>Category Breakdown</h2>
          </div>
          <div className="bar-list">
            {categories.map((cat) => {
              const val = parseFloat(cat.total || 0);
              const pct = Math.min(100, (Math.abs(val) / maxCategoryAbs) * 100);
              return (
                <div key={cat.category} className="bar-row">
                  <span className="bar-label">{cat.category}</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill bar-fill-category ${
                        val < 0 ? "bar-fill-negative" : ""
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="bar-meta">
                    {val.toFixed(2)} <small>({cat.count})</small>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="notes-list-container">
        {selectedCount > 0 ? (
          <div className="selection-toolbar" role="toolbar" aria-label="Selection actions">
            <div className="selection-toolbar-left">
              <label className="note-checkbox-cell">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  className="note-checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all entries"
                />
              </label>
              <span className="selection-count">{selectedCount} selected</span>
              <button
                type="button"
                className="toolbar-clear-btn"
                onClick={clearSelection}
                disabled={isDeleting}
              >
                Clear
              </button>
            </div>

            <div className="selection-toolbar-right">
              {confirmingDelete ? (
                <div className="confirm-delete-group">
                  <span className="confirm-delete-text">
                    Delete {selectedCount}?
                  </span>
                  <button
                    type="button"
                    className="btn-confirm-delete"
                    onClick={handleBulkDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? "Deleting..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    className="btn-cancel-delete"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={isDeleting}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="icon-delete-btn"
                  onClick={() => setConfirmingDelete(true)}
                  aria-label={`Delete ${selectedCount} selected entries`}
                  title="Delete selected"
                >
                  <span className="material-icons">delete</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="notes-header">
            <label className="note-checkbox-cell">
              <input
                ref={selectAllRef}
                type="checkbox"
                className="note-checkbox"
                checked={allSelected}
                disabled={notes.length === 0}
                onChange={toggleSelectAll}
                aria-label="Select all entries"
              />
            </label>
            <span>Title</span>
            <span>Date</span>
            <span className="col-right">Amount</span>
          </div>
        )}

        <div className="notes-body">
          {loading ? (
            <LoadingIndicator />
          ) : notes.length === 0 ? (
            <p className="empty-state">
              No entries recorded for {formatMonthLabel(selectedMonth)}.
            </p>
          ) : (
            notes.map((note) => (
              <Note
                key={note.id}
                note={note}
                selected={selectedIds.has(note.id)}
                onToggleSelect={toggleSelectOne}
              />
            ))
          )}
        </div>
        {hasNextPage && (
          <div className="load-more-container">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading..." : "Load more"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default MonthDetail;
