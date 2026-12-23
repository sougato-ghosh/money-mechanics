import React from "react";
import { formatDisplayDate } from "../utils/date";
import "../styles/Note.css";

function Note({ note, onDelete, deleteActive, isDeleting }) {
  const formattedDate = formatDisplayDate(note.using_date || note.created_at);
  const parsedAmount = parseFloat(note.amount);
  const amount = Number.isFinite(parsedAmount) ? parsedAmount.toFixed(2) : "0.00";

  return (
    <div className="note-item-row">
      <span className="note-title" title={note.title}>
        {note.title}
      </span>
      <span className="note-date">{formattedDate}</span>
      <span className="note-amount">{amount}</span>
      <button
        type="button"
        className="delete-button"
        onClick={() => onDelete(note)}
        disabled={!deleteActive || isDeleting}
      >
        {isDeleting ? "..." : "Delete"}
      </button>
    </div>
  );
}

export default Note;
