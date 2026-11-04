import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const AppDialogContext = createContext(null);

export function AppDialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const showAlert = useCallback((message, variant = "info") => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    setDialog({
      mode: "alert",
      message: String(message),
      variant,
    });
  }, []);

  const showConfirm = useCallback((message) => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    setDialog({
      mode: "confirm",
      message: String(message),
      variant: "warning",
    });

    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const closeDialog = useCallback((confirmed = false) => {
    setDialog(null);

    if (resolverRef.current) {
      resolverRef.current(confirmed);
      resolverRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeDialog(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dialog, closeDialog]);

  const dialogTitle = {
    error: "Something went wrong",
    success: "Success",
    warning: "Please confirm",
    info: "CarePlus",
  }[dialog?.variant] || "CarePlus";

  return (
    <AppDialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {dialog && (
        <div
          className="app-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDialog(false);
            }
          }}
        >
          <section
            className={`app-dialog app-dialog-${dialog.variant}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="app-dialog-title"
            aria-describedby="app-dialog-message"
          >
            <div className="app-dialog-accent" aria-hidden="true" />
            <div className="app-dialog-content">
              <span className="app-dialog-brand">CAREPLUS</span>
              <h2 id="app-dialog-title">{dialogTitle}</h2>
              <p id="app-dialog-message">{dialog.message}</p>
              <div className="app-dialog-actions">
                {dialog.mode === "confirm" && (
                  <button
                    type="button"
                    className="app-dialog-secondary"
                    onClick={() => closeDialog(false)}
                    autoFocus
                  >
                    Go back
                  </button>
                )}
                <button
                  type="button"
                  className="app-dialog-primary"
                  onClick={() =>
                    closeDialog(dialog.mode === "confirm")
                  }
                  autoFocus={dialog.mode === "alert"}
                >
                  {dialog.mode === "confirm" ? "Yes, continue" : "Got it"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </AppDialogContext.Provider>
  );
}

export function useAppDialog() {
  const context = useContext(AppDialogContext);

  if (!context) {
    throw new Error("useAppDialog must be used within AppDialogProvider.");
  }

  return context;
}
