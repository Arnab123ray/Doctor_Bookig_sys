<?php

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Accept");
header("Access-Control-Allow-Credentials: true");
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

    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $doctorId = (int)($_GET["doctor_id"] ?? 0);

        if ($doctorId <= 0) {
            respond(400, [
                "success" => false,
                "message" => "A valid doctor ID is required"
            ]);
        }

        $includeBooked = ($_GET["include_booked"] ?? "") === "1";
        $sql = "
            SELECT
                s.id,
                s.doctor_id,
                s.slot_date AS appointment_date,
                TIME_FORMAT(s.slot_time, '%H:%i') AS appointment_time,
                CASE WHEN a.id IS NULL THEN 0 ELSE 1 END AS booked
            FROM doctor_slots s
            LEFT JOIN appointments a
                ON a.slot_id = s.id
                AND a.status IN ('Pending', 'Approved')
            WHERE s.doctor_id = ?
                AND s.slot_date >= CURRENT_DATE
                AND s.status <> 'Unavailable'
        ";

        if (!$includeBooked) {
            $sql .= "
                AND s.status = 'Available'
                AND a.id IS NULL
            ";
        }

        $sql .= " ORDER BY s.slot_date, s.slot_time";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$doctorId]);
        $slots = $stmt->fetchAll();

        foreach ($slots as &$slot) {
            $slot["booked"] = (bool)$slot["booked"];
        }
        unset($slot);

        respond(200, [
            "success" => true,
            "slots" => $slots
        ]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        respond(405, [
            "success" => false,
            "message" => "Only GET and POST requests are allowed"
        ]);
    }

    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        respond(400, [
            "success" => false,
            "message" => "Invalid JSON data"
        ]);
    }

    $action = trim($data["action"] ?? "");
    $doctorId = (int)($data["doctor_id"] ?? 0);

    if ($doctorId <= 0) {
        respond(400, [
            "success" => false,
            "message" => "A valid doctor ID is required"
        ]);
    }

    $doctorStmt = $pdo->prepare("
        SELECT id
        FROM doctors
        WHERE id = ?
        LIMIT 1
    ");
    $doctorStmt->execute([$doctorId]);

    if (!$doctorStmt->fetch()) {
        respond(404, [
            "success" => false,
            "message" => "Doctor not found"
        ]);
    }

    if ($action === "add" || $action === "update") {
        $date = trim($data["appointment_date"] ?? "");
        $time = trim($data["appointment_time"] ?? "");
        $dateParts = explode("-", $date);
        $timeParts = explode(":", $time);

        if (
            count($dateParts) !== 3 ||
            !checkdate((int)$dateParts[1], (int)$dateParts[2], (int)$dateParts[0]) ||
            !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) ||
            count($timeParts) < 2 ||
            !preg_match('/^\d{2}:\d{2}$/', implode(":", array_slice($timeParts, 0, 2))) ||
            (int)$timeParts[0] > 23 ||
            (int)$timeParts[1] > 59
        ) {
            respond(400, [
                "success" => false,
                "message" => "A valid appointment date and time are required"
            ]);
        }

        $today = $pdo->query("SELECT CURRENT_DATE")->fetchColumn();

        if ($date < $today) {
            respond(400, [
                "success" => false,
                "message" => "Appointment times cannot be scheduled in the past"
            ]);
        }

        $time = substr($time, 0, 5);

        if ($action === "add") {
            $stmt = $pdo->prepare("
                INSERT INTO doctor_slots (doctor_id, slot_date, slot_time)
                VALUES (?, ?, ?)
            ");
            $stmt->execute([$doctorId, $date, $time]);

            respond(201, [
                "success" => true,
                "message" => "Appointment time added",
                "id" => (int)$pdo->lastInsertId()
            ]);
        }

        $id = (int)($data["id"] ?? 0);

        if ($id <= 0) {
            respond(400, [
                "success" => false,
                "message" => "A valid appointment time ID is required"
            ]);
        }

        $stmt = $pdo->prepare("
            SELECT s.id
            FROM doctor_slots s
            WHERE s.id = ?
                AND s.doctor_id = ?
                AND s.status = 'Available'
                AND NOT EXISTS (
                    SELECT 1
                    FROM appointments a
                    WHERE a.slot_id = s.id
                        AND a.status IN ('Pending', 'Approved')
                )
            LIMIT 1
        ");
        $stmt->execute([$id, $doctorId]);

        if (!$stmt->fetch()) {
            respond(409, [
                "success" => false,
                "message" => "Appointment time was not found or is already booked"
            ]);
        }

        $stmt = $pdo->prepare("
            UPDATE doctor_slots
            SET slot_date = ?, slot_time = ?
            WHERE id = ? AND doctor_id = ?
        ");
        $stmt->execute([$date, $time, $id, $doctorId]);

        respond(200, [
            "success" => true,
            "message" => "Appointment time updated"
        ]);
    }

    if ($action === "delete") {
        $id = (int)($data["id"] ?? 0);

        if ($id <= 0) {
            respond(400, [
                "success" => false,
                "message" => "A valid appointment time ID is required"
            ]);
        }

        $stmt = $pdo->prepare("
            SELECT s.id
            FROM doctor_slots s
            WHERE s.id = ?
                AND s.doctor_id = ?
                AND s.status = 'Available'
                AND NOT EXISTS (
                    SELECT 1
                    FROM appointments a
                    WHERE a.slot_id = s.id
                        AND a.status IN ('Pending', 'Approved')
                )
            LIMIT 1
        ");
        $stmt->execute([$id, $doctorId]);

        if (!$stmt->fetch()) {
            respond(409, [
                "success" => false,
                "message" => "Appointment time was not found or is already booked"
            ]);
        }

        $stmt = $pdo->prepare("
            DELETE FROM doctor_slots
            WHERE id = ? AND doctor_id = ?
        ");
        $stmt->execute([$id, $doctorId]);

        respond(200, [
            "success" => true,
            "message" => "Appointment time removed"
        ]);
    }

    respond(400, [
        "success" => false,
        "message" => "Invalid action"
    ]);
} catch (PDOException $e) {
    if ($e->getCode() === "23000") {
        respond(409, [
            "success" => false,
            "message" => "This appointment time already exists"
        ]);
    }

    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Database error"
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
