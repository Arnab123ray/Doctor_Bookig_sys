<?php

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Accept");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    exit;
}

function respond($status, $payload)
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

try {
    require_once __DIR__ . "/../config/db.php";

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        respond(405, [
            "success" => false,
            "message" => "Only POST requests are allowed"
        ]);
    }

    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        respond(400, [
            "success" => false,
            "message" => "Invalid JSON data"
        ]);
    }

    $appointmentId = (int)($data["id"] ?? 0);
    $userId = (int)($data["user_id"] ?? 0);
    $reason = trim($data["cancellation_reason"] ?? "");

    if ($appointmentId <= 0 || $userId <= 0) {
        respond(400, [
            "success" => false,
            "message" => "A valid appointment and user ID are required"
        ]);
    }

    if ($reason === "" || strlen($reason) > 4000) {
        respond(400, [
            "success" => false,
            "message" => "A cancellation reason of up to 4000 characters is required"
        ]);
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        SELECT
            id,
            user_id,
            status,
            TIMESTAMPDIFF(
                SECOND,
                NOW(),
                TIMESTAMP(appointment_date, appointment_time)
            ) AS seconds_until_appointment
        FROM appointments
        WHERE id = ?
        FOR UPDATE
    ");
    $stmt->execute([$appointmentId]);
    $appointment = $stmt->fetch();

    if (!$appointment || (int)$appointment["user_id"] !== $userId) {
        $pdo->rollBack();
        respond(404, [
            "success" => false,
            "message" => "Appointment not found"
        ]);
    }

    if (!in_array($appointment["status"], ["Pending", "Approved"], true)) {
        $pdo->rollBack();
        respond(409, [
            "success" => false,
            "message" => "This appointment can no longer be cancelled"
        ]);
    }

    if ((int)$appointment["seconds_until_appointment"] < 36000) {
        $pdo->rollBack();
        respond(409, [
            "success" => false,
            "message" => "Cancellation is not allowed within 10 hours of the appointment"
        ]);
    }

    $stmt = $pdo->prepare("
        UPDATE appointments
        SET
            status = 'Cancelled',
            cancellation_reason = ?,
            cancelled_by = 'User',
            cancelled_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
    ");
    $stmt->execute([$reason, $appointmentId, $userId]);

    $stmt = $pdo->prepare("
        SELECT cancelled_at
        FROM appointments
        WHERE id = ?
    ");
    $stmt->execute([$appointmentId]);
    $cancelledAt = $stmt->fetchColumn();

    $pdo->commit();

    respond(200, [
        "success" => true,
        "message" => "Appointment cancelled successfully",
        "status" => "Cancelled",
        "cancellation_reason" => $reason,
        "cancelled_by" => "User",
        "cancelled_at" => $cancelledAt
    ]);
} catch (Throwable $e) {
    error_log("Patient appointment cancellation failed: " . $e->getMessage());

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Unable to cancel appointment"
    ]);
}
