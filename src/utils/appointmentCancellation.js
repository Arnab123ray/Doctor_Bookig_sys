export function getAppointmentCancellationError(
  date,
  time,
  now = Date.now()
) {
  const appointmentDateTime = new Date(
    `${date}T${time}+05:30`
  );

  if (Number.isNaN(appointmentDateTime.getTime())) {
    return "Appointment date and time are invalid.";
  }

  const hoursRemaining =
    (appointmentDateTime.getTime() - now) /
    (1000 * 60 * 60);

  if (hoursRemaining < 10) {
    return "Cancellation is not allowed within 10 hours of your appointment.";
  }

  return null;
}
