import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import Note from "../components/Note";
import LoadingIndicator from "../components/LoadingIndicator";
import { fetchNotes, fetchMonthlySummary, deleteNote } from "../services/notes";
import { getCurrentMonthISO } from "../utils/date";
import "../styles/Insight.css";

function Insight() {
  const [notes, setNotes] = useState([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteActive, setDeleteActive] = useState(false);
  const [status, setStatus] = useState(null);

  const currentMonth = getCurrentMonthISO();

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const [notesData, summaryData] = await Promise.all([
        fetchNotes({ month: currentMonth, page: 1 }),
        fetchMonthlySummary(currentMonth),
      ]);
      setNotes(notesData.results ?? notesData);
      setHasNextPage(Boolean(notesData.next));
      setPage(1);
      setTotalAmount(parseFloat(summaryData.total || 0));
    } catch {
      setStatus({ type: "error", text: "Failed to load monthly insight." });
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasNextPage) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const data = await fetchNotes({ month: currentMonth, page: nextPage });
      setNotes((prev) => [...prev, ...(data.results ?? [])]);
      setHasNextPage(Boolean(data.next));
      setPage(nextPage);
    } catch {
      setStatus({ type: "error", text: "Failed to load more entries." });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDeleteNote = async (note) => {
    setDeletingId(note.id);
    setStatus(null);
    try {
      await deleteNote(note.id);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      const amount = parseFloat(note.amount);
      if (Number.isFinite(amount)) {
        setTotalAmount((prev) => prev - amount);
      }
      setStatus({ type: "success", text: `Deleted "${note.title}".` });
    } catch {
      setStatus({ type: "error", text: "Failed to delete entry." });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="insight-container">
      <header className="insight-header">
        <Link to="/" className="btn btn-secondary">
          Home
        </Link>
      </header>

      <h1>Monthly Insight</h1>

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
        <h2>Total for {currentMonth}: {totalAmount.toFixed(2)}</h2>
        <button
          type="button"
          onClick={() => setDeleteActive((active) => !active)}
          className="btn-activate-delete"
        >
          {deleteActive ? "Deactivate Delete" : "Activate Delete"}
        </button>
      </div>

      <div className="notes-list-container">
        <div className="notes-header">
          <span>Title</span>
          <span>Date</span>
          <span className="col-right">Amount</span>
          <span className="col-center">Action</span>
        </div>
        <div className="notes-body">
          {loading ? (
            <LoadingIndicator />
          ) : notes.length === 0 ? (
            <p className="empty-state">No entries recorded for this month yet.</p>
          ) : (
            notes.map((note) => (
              <Note
                key={note.id}
                note={note}
                onDelete={handleDeleteNote}
                deleteActive={deleteActive}
                isDeleting={deletingId === note.id}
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

export default Insight;
