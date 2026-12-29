import React from "react";
import { formatDisplayDate } from "../utils/date";
import "../styles/Note.css";

function Note({ note, selected, onToggleSelect }) {
  const formattedDate = formatDisplayDate(note.using_date || note.created_at);
  const parsedAmount = parseFloat(note.amount);
  const amount = Number.isFinite(parsedAmount) ? parsedAmount.toFixed(2) : "0.00";

  return (
    <div className={`note-item-row ${selected ? "note-item-selected" : ""}`}>
      <label className="note-checkbox-cell">
        <input
          type="checkbox"
          className="note-checkbox"
          checked={selected}
          onChange={() => onToggleSelect(note.id)}
          aria-label={`Select ${note.title}`}
        />
      </label>
      <span className="note-title" title={note.title}>
        {note.title}
      </span>
      <span className="note-date">{formattedDate}</span>
      <span className="note-amount">{amount}</span>
    </div>
  );
}

export default Note;
