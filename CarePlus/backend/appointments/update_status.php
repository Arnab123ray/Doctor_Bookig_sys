<?php

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Accept");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    exit;
}

try {

    require_once __DIR__ . "/../config/db.php";

    $data = json_decode(
        file_get_contents("php://input"),
        true
    );

    if (!is_array($data)) {
        http_response_code(400);
        echo json_encode([
            "success" => false,
            "message" => "Invalid JSON data"
        ]);
        exit;
    }

    $id =
        (int)($data["id"] ?? 0);

    $status =
        trim($data["status"] ?? "");

    $cancellationReason =
        trim($data["cancellation_reason"] ?? "");

    $allowedStatuses = [
        "Pending",
        "Approved",
        "Cancelled",
        "Completed"
    ];

    if ($id <= 0) {

        echo json_encode([
            "success" => false,
            "message" =>
                "Invalid appointment ID"
        ]);

        exit;
    }

    if (!in_array(
        $status,
        $allowedStatuses,
        true
    )) {

        echo json_encode([
            "success" => false,
            "message" =>
                "Invalid appointment status"
        ]);

        exit;
    }

    if ($status === "Cancelled" && $cancellationReason === "") {
        http_response_code(400);
        echo json_encode([
            "success" => false,
            "message" => "A cancellation reason is required"
        ]);
        exit;
    }

    $appointmentCheck = $pdo->prepare("
        SELECT id
        FROM appointments
        WHERE id = ?
        LIMIT 1
    ");
    $appointmentCheck->execute([$id]);

    if (!$appointmentCheck->fetch()) {
        http_response_code(404);
        echo json_encode([
            "success" => false,
            "message" => "Appointment not found"
        ]);
        exit;
    }

    if ($status === "Cancelled") {
        $stmt = $pdo->prepare("
            UPDATE appointments
            SET
                status = ?,
                cancellation_reason = ?,
                cancelled_by = 'Admin',
                cancelled_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ");

        $stmt->execute([
            $status,
            $cancellationReason,
            $id
        ]);

        echo json_encode([
            "success" => true,
            "message" => "Appointment status updated",
            "status" => $status,
            "cancellation_reason" => $cancellationReason,
            "cancelled_by" => "Admin",
            "cancelled_at" => date("Y-m-d H:i:s")
        ]);
        exit;
    }

    $stmt = $pdo->prepare("
        UPDATE appointments
        SET status = ?
        WHERE id = ?
    ");

    $stmt->execute([$status, $id]);

    echo json_encode([
        "success" => true,
        "message" =>
            "Appointment status updated",
        "status" => $status
    ]);

} catch (Throwable $e) {

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}