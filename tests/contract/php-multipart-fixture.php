<?php
// Loopback-only test fixture. Not a production API, no filesystem writes.
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'GET') { echo '{"ready":true}'; return; }
$file = $_FILES['file'] ?? null;
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$file || $file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name']) || file_get_contents($file['tmp_name']) !== 'sample-file-bytes' || $file['name'] !== 'fixture.txt' || ($_POST['title'] ?? null) !== 'سند نمونه' || ($_POST['product'] ?? null) !== 'CLC' || isset($_POST['project']) || isset($_POST['uploader']) || isset($_POST['status'])) {
  http_response_code(422);
  echo '{"message":"Fixture rejected request"}'; return;
}
echo json_encode(['data' => [
  'id' => 'php-test-id', 'title' => $_POST['title'], 'product' => $_POST['product'],
  'tags' => ['test'], 'uploader' => 'fixture-server', 'kind' => 'TXT',
  'versions' => [['v' => '1.0', 'status' => 'pending', 'date' => '2026-12-06T00:00:00Z', 'note' => 'test', 'content' => $_POST['content'], 'filename' => $file['name']]]
]], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
