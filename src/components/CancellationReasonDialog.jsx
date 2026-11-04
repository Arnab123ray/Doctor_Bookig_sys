import { useEffect, useRef, useState } from "react";

function CancellationReasonDialog({
  open,
  title,
  onCancel,
  onSubmit,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    setReason("");
    setError("");
    inputRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      setError("Please enter a cancellation reason.");
      inputRef.current?.focus();
      return;
    }

    onSubmit(trimmedReason);
  };

  return (
    <div
      className="cancellation-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="cancellation-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancellation-dialog-title"
        aria-describedby="cancellation-dialog-description"
      >
        <div className="cancellation-dialog-icon" aria-hidden="true">
          !
        </div>
        <h2 id="cancellation-dialog-title">{title}</h2>
        <p id="cancellation-dialog-description">
          Please tell us why this appointment is being cancelled.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="cancellation-reason">
            Cancellation reason
          </label>
          <textarea
            ref={inputRef}
            id="cancellation-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError("");
            }}
            placeholder="Enter the reason..."
            rows={4}
            maxLength={1000}
            required
          />
          {error && (
            <p className="cancellation-dialog-error" role="alert">
              {error}
            </p>
          )}
          <div className="cancellation-dialog-actions">
            <button
              type="button"
              className="cancellation-dialog-cancel"
              onClick={onCancel}
            >
              Keep appointment
            </button>
            <button
              type="submit"
              className="cancellation-dialog-submit"
            >
              Cancel appointment
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default CancellationReasonDialog;
