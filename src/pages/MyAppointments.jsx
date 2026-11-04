import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { getAppointmentCancellationError } from "../utils/appointmentCancellation";
import CancellationReasonDialog from "../components/CancellationReasonDialog";
import { useAppDialog } from "../components/AppDialog";

function MyAppointments() {
  const navigate = useNavigate();
  const { showAlert, showConfirm } = useAppDialog();

  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const [appointments, setAppointments] =
    useState([]);

  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [selectedCancelledIds, setSelectedCancelledIds] = useState([]);
  const [deletingAppointments, setDeletingAppointments] = useState(false);
  const [appointmentToCancel, setAppointmentToCancel] = useState(null);

  useEffect(() => {

    if (!user) {
      navigate("/login");
      return;
    }

    fetch(
      `${API}/appointments/get.php?user_id=${user.id}`
    )
      .then((response) => response.json())
      .then((data) => {

        if (data.success) {
          setAppointments(
            data.appointments || []
          );
        }

      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        setLoading(false);
      });

  }, []);

  const getStatusClass = (status) => {
    return status.toLowerCase();
  };

  const requestAppointmentCancellation = (appointment) => {
    const cancellationError = getAppointmentCancellationError(
      appointment.appointment_date,
      appointment.appointment_time
    );

    if (cancellationError) {
      showAlert(cancellationError, "warning");
      return;
    }

    setAppointmentToCancel(appointment);
  };

  const cancelAppointment = async (appointment, reason) => {
    setAppointmentToCancel(null);
    const storedUser = localStorage.getItem("user");

    if (!storedUser) {
      showAlert("Please log in again.", "warning");
      return;
    }

    const user = JSON.parse(storedUser);

    setCancellingId(appointment.id);

    try {
      const response = await fetch(
        `${API}/appointments/user_cancel.php`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: appointment.id,
            user_id: user.id,
            cancellation_reason: reason,
          }),
        }
      );

      const data = await response.json();

      if (!data.success) {
        showAlert(data.message, "error");
        return;
      }

      setAppointments((previous) =>
        previous.map((item) =>
          Number(item.id) === Number(appointment.id)
            ? {
                ...item,
                status: "Cancelled",
                cancellation_reason:
                  data.cancellation_reason || reason,
                cancelled_by:
                  data.cancelled_by || `Patient #${user.id}`,
                cancelled_at: data.cancelled_at || null,
              }
            : item
        )
      );

      showAlert("Appointment cancelled successfully.", "success");
    } catch (error) {
      console.error(error);
      showAlert("Cannot connect to PHP server.", "error");
    } finally {
      setCancellingId(null);
    }
  };

  const toggleCancelledAppointment = (appointmentId) => {
    setSelectedCancelledIds((selectedIds) =>
      selectedIds.includes(appointmentId)
        ? selectedIds.filter((id) => id !== appointmentId)
        : [...selectedIds, appointmentId]
    );
  };

  const deleteSelectedAppointments = async () => {
    if (selectedCancelledIds.length === 0 || deletingAppointments) return;

    const confirmed = await showConfirm(
      `Permanently delete ${selectedCancelledIds.length} selected cancelled appointment${selectedCancelledIds.length === 1 ? "" : "s"}? This cannot be undone.`
    );

    if (!confirmed) return;

    const storedUser = localStorage.getItem("user");

    if (!storedUser) {
      showAlert("Please log in again.", "warning");
      return;
    }

    let currentUser;
    try {
      currentUser = JSON.parse(storedUser);
    } catch (error) {
      console.error("Unable to read stored user:", error);
      showAlert("Please log in again.", "warning");
      return;
    }

    setDeletingAppointments(true);

    try {
      const response = await fetch(
        `${API}/appointments/user_delete_cancelled.php`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: currentUser.id,
            ids: selectedCancelledIds,
          }),
        }
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        showAlert(data.message || "Unable to delete appointments.", "error");
        return;
      }

      const deletedIds = data.deleted_ids.map(Number);
      setAppointments((previous) =>
        previous.filter((item) => !deletedIds.includes(Number(item.id)))
      );
      setSelectedCancelledIds([]);
      showAlert("Selected cancelled appointments were deleted.", "success");
    } catch (error) {
      console.error("Appointment deletion error:", error);
      showAlert("Cannot connect to PHP server.", "error");
    } finally {
      setDeletingAppointments(false);
    }
  };

  return (
    <main className="page-content">

      <CancellationReasonDialog
        open={Boolean(appointmentToCancel)}
        title="Cancel appointment?"
        onCancel={() => setAppointmentToCancel(null)}
        onSubmit={(reason) =>
          cancelAppointment(appointmentToCancel, reason)
        }
      />

      <div className="page-heading">

        <span>MY APPOINTMENTS</span>

        <h1>Your Appointments</h1>

        <p>
          View and track your appointment status.
        </p>

      </div>

      {loading ? (

        <div className="loading">
          Loading appointments...
        </div>

      ) : appointments.length === 0 ? (

        <div className="empty-state">

          <div>📅</div>

          <h3>No appointments yet</h3>

          <p>
            You haven't booked an appointment.
          </p>

          <Link
            to="/doctors"
            className="book-btn"
          >
            Find a Doctor
          </Link>

        </div>

      ) : (

        <div className="appointments-grid">

          {appointments.map((appointment) => (

            <div
              className={`appointment-card${
                selectedCancelledIds.includes(Number(appointment.id))
                  ? " appointment-card-selected"
                  : ""
              }`}
              key={appointment.id}
            >
              <div className="appointment-icon">
                👨‍⚕️
              </div>

              <div className="appointment-card-content">
                <div className="appointment-top">
                  <h3>{appointment.doctor_name}</h3>
                  <span
                    className={`status-badge ${getStatusClass(
                      appointment.status
                    )}`}
                  >
                    {appointment.status}
                  </span>
                  {appointment.status === "Cancelled" && (
                    <label className="appointment-select">
                      <input
                        type="checkbox"
                        checked={selectedCancelledIds.includes(
                          Number(appointment.id)
                        )}
                        onChange={() =>
                          toggleCancelledAppointment(
                            Number(appointment.id)
                          )
                        }
                        aria-label={`Select cancelled appointment with ${appointment.doctor_name}`}
                      />
                      <span>Select</span>
                    </label>
                  )}
                </div>

                <p className="specialization">
                  {appointment.specialization}
                </p>

                <div className="appointment-details">
                  <p>
                    <strong>Date</strong>
                    <span>📅 {appointment.appointment_date}</span>
                  </p>

                  <p>
                    <strong>Time</strong>
                    <span>🕐 {appointment.appointment_time}</span>
                  </p>

                  <p>
                    <strong>Fee</strong>
                    <span>💰 ₹{appointment.fee}</span>
                  </p>

                  <p>
                    <strong>Visit reason</strong>
                    <span>
                      📝 {appointment.reason || "No reason provided"}
                    </span>
                  </p>
                </div>

                {appointment.status === "Cancelled" && (
                  <div className="user-cancellation-message">
                    <strong>Cancellation reason:</strong>
                    <p>
                      {appointment.cancellation_reason ||
                        "No reason provided"}
                    </p>
                  </div>
                )}
              </div>

              {["Pending", "Approved"].includes(appointment.status) && (
              <button
                type="button"
                className="user-cancel-btn appointment-card-action"
                disabled={cancellingId === appointment.id}
                onClick={() =>
                  requestAppointmentCancellation(appointment)
                }
              >
                {cancellingId === appointment.id
                  ? "Cancelling..."
                  : "Cancel Appointment"}
              </button>
              )}

            </div>

          ))}

        </div>

      )}

      {!loading &&
        appointments.some((appointment) => appointment.status === "Cancelled") && (
          <div className="appointment-delete-bar">
            <span>
              {selectedCancelledIds.length
                ? `${selectedCancelledIds.length} cancelled appointment${selectedCancelledIds.length === 1 ? "" : "s"} selected`
                : "Select cancelled appointments to delete"}
            </span>
            <button
              type="button"
              className="appointment-delete-btn"
              disabled={
                selectedCancelledIds.length === 0 || deletingAppointments
              }
              onClick={deleteSelectedAppointments}
            >
              {deletingAppointments
                ? "Deleting..."
                : `Delete Selected${selectedCancelledIds.length ? ` (${selectedCancelledIds.length})` : ""}`}
            </button>
          </div>
        )}

    </main>
  );
}

export default MyAppointments;