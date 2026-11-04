import { useEffect, useState } from "react";
import {
  useNavigate,
  useParams,
  Link
} from "react-router-dom";
import API from "../api";

function BookAppointment() {
  const { id } = useParams();
  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    availability_id: "",
    reason: ""
  });

  useEffect(() => {
    let active = true;

    const loadDoctorAndSlots = async () => {
      try {
        const response = await fetch(
          `${API}/doctors/get.php?id=${id}`
        );
        const data = await response.json();

        if (!data.success || !data.doctors?.length) {
          if (active) {
            setError("Doctor not found.");
          }
          return;
        }

        if (!active) return;

        setDoctor(data.doctors[0]);
        setLoadingSlots(true);

        const slotsResponse = await fetch(
          `${API}/doctors/availability.php?doctor_id=${id}`
        );
        const slotsData = await slotsResponse.json();

        if (!slotsData.success) {
          throw new Error(
            slotsData.message || "Unable to load appointment times."
          );
        }

        if (active) {
          setAvailableSlots(
            (slotsData.slots || []).filter(
              (slot) => !slot.booked
            )
          );
        }
      } catch (error) {
        console.error("Doctor booking details error:", error);
        if (active) {
          setError(error.message || "Unable to load doctor.");
        }
      } finally {
        if (active) {
          setLoading(false);
          setLoadingSlots(false);
        }
      }
    };

    loadDoctorAndSlots();

    return () => {
      active = false;
    };
  }, [id]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });

    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!user) {
      navigate("/login");
      return;
    }

    if (!form.availability_id) {
      setError(
        "Please select an available appointment time."
      );
      return;
    }

    setBooking(true);
    setError("");
    setSuccess("");

    try {

      const response = await fetch(
        `${API}/appointments/book.php`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            user_id: user.id,
            doctor_id: doctor.id,
            availability_id: Number(form.availability_id),
            reason: form.reason
          })
        }
      );

      const data = await response.json();

      if (data.success) {

        setSuccess(data.message);

        setTimeout(() => {
          navigate("/appointments");
        }, 1200);

      } else {
        setError(data.message);
      }

    } catch (error) {

      console.error(error);

      setError(
        "Cannot connect to PHP server."
      );

    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="loading page-content">
        Loading doctor...
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="empty-state page-content">
        <h2>Doctor not found</h2>
        <Link to="/doctors">
          Back to Doctors
        </Link>
      </div>
    );
  }

  return (
    <main className="page-content">

      <div className="booking-layout">

        <div className="booking-doctor">

          <div className="large-doctor-icon">
            👨‍⚕️
          </div>

          <h2>{doctor.name}</h2>

          <p className="specialization">
            {doctor.specialization}
          </p>

          <p>
            <strong>
              Experience:
            </strong>{" "}
            {doctor.experience} years
          </p>

          <p>
            <strong>
              Consultation Fee:
            </strong>{" "}
            ₹{doctor.fee}
          </p>

          <span className="status-badge approved">
            {doctor.status}
          </span>

        </div>

        <div className="booking-form-card">

          <h1>Book Appointment</h1>

          <p>Select one of the available appointment times.</p>

          {error && (
            <div className="error-message">
              ⚠️ {error}
            </div>
          )}

          {success && (
            <div className="success-message">
              ✓ {success}
            </div>
          )}

          <form onSubmit={handleSubmit}>

            <div className="form-group">
              <label htmlFor="availability_id">
                Available appointment time
              </label>
              <select
                id="availability_id"
                name="availability_id"
                value={form.availability_id}
                onChange={handleChange}
                disabled={loadingSlots || availableSlots.length === 0}
                required
              >
                <option value="">
                  {loadingSlots
                    ? "Loading available times..."
                    : availableSlots.length
                    ? "Choose a date and time"
                    : "No available times"}
                </option>
                {availableSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {new Date(
                      `${slot.appointment_date}T${slot.appointment_time}:00+05:30`
                    ).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    })}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">

              <label>
                Reason for Visit
              </label>

              <textarea
                name="reason"
                value={form.reason}
                onChange={handleChange}
                placeholder="Describe your reason for consultation..."
                rows="5"
              />

            </div>

            <button
              type="submit"
              className="book-btn full-btn"
              disabled={
                booking ||
                loadingSlots ||
                availableSlots.length === 0
              }
            >
              {booking
                ? "Booking..."
                : "Confirm Appointment"}
            </button>

          </form>

        </div>

      </div>

    </main>
  );
}

export default BookAppointment;