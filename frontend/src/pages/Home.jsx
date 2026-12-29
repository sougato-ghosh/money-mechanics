import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createNote } from "../services/notes";
import { getLocalTodayISO, getCurrentMonthISO } from "../utils/date";
import "../styles/Home.css";

const MEAL_SECTIONS = ["Lunch", "Dinner"];
const MEAL_PRESETS = [60, 65, 70];

const Home = () => {
  const [lunchAmount, setLunchAmount] = useState("");
  const [dinnerAmount, setDinnerAmount] = useState("");
  const [transportAmount, setTransportAmount] = useState("");
  const [otherReference, setOtherReference] = useState("");
  const [otherDate, setOtherDate] = useState(getLocalTodayISO);
  const [otherAmount, setOtherAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!status) return undefined;
    const timer = setTimeout(() => setStatus(null), 3000);
    return () => clearTimeout(timer);
  }, [status]);

  const handleCreateNote = async (title, using_date, rawAmount, onSuccess) => {
    if (isSubmitting) return;

    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setStatus({ type: "error", text: "Please enter a reference title." });
      return;
    }

    const numericAmount = parseFloat(rawAmount);
    if (!Number.isFinite(numericAmount)) {
      setStatus({ type: "error", text: "Please enter a valid amount." });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    try {
      await createNote({ title: cleanedTitle, using_date, amount: numericAmount });
      onSuccess?.();
      setStatus({ type: "success", text: `Saved ${cleanedTitle} (${numericAmount.toFixed(2)}).` });
    } catch (err) {
      const message =
        err.response?.data?.detail || "Failed to save entry. Please try again.";
      setStatus({ type: "error", text: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getMealState = (meal) =>
    meal === "Lunch"
      ? [lunchAmount, setLunchAmount]
      : [dinnerAmount, setDinnerAmount];

  return (
    <div className="container">
      <header className="home-header">
        <Link to={`/insight/${getCurrentMonthISO()}`} className="btn btn-secondary">
          Insight
        </Link>
      </header>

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

      <main className="home-main-content">
        {MEAL_SECTIONS.map((meal) => {
          const [value, setValue] = getMealState(meal);
          return (
            <section key={meal}>
              <h2>{meal}</h2>
              <div className="preset-buttons">
                {MEAL_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="btn amount-btn"
                    disabled={isSubmitting}
                    onClick={() => handleCreateNote(meal, getLocalTodayISO(), amt)}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              <div className="input-group">
                <input
                  type="number"
                  step="any"
                  placeholder="Enter Amount"
                  className="input-field"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                <button
                  type="button"
                  className="btn"
                  disabled={isSubmitting}
                  onClick={() =>
                    handleCreateNote(meal, getLocalTodayISO(), value, () => setValue(""))
                  }
                >
                  Submit
                </button>
              </div>
            </section>
          );
        })}

        <section>
          <h2>Transport</h2>
          <div className="input-group">
            <input
              type="number"
              step="any"
              placeholder="Enter Amount"
              className="input-field"
              value={transportAmount}
              onChange={(e) => setTransportAmount(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={isSubmitting}
              onClick={() =>
                handleCreateNote("Transport", getLocalTodayISO(), transportAmount, () =>
                  setTransportAmount("")
                )
              }
            >
              Submit
            </button>
          </div>
        </section>

        <section>
          <h2>Others</h2>
          <div className="others-input">
            <input
              type="text"
              placeholder="Enter Reference"
              className="input-field"
              value={otherReference}
              onChange={(e) => setOtherReference(e.target.value)}
            />
            <input
              type="date"
              className="input-field"
              value={otherDate}
              onChange={(e) => setOtherDate(e.target.value)}
            />
          </div>
          <div className="input-group">
            <input
              type="number"
              step="any"
              placeholder="Enter Amount"
              className="input-field"
              value={otherAmount}
              onChange={(e) => setOtherAmount(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={isSubmitting}
              onClick={() =>
                handleCreateNote(otherReference, otherDate, otherAmount, () => {
                  setOtherReference("");
                  setOtherDate(getLocalTodayISO());
                  setOtherAmount("");
                })
              }
            >
              Submit
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Home;
