<?php
// rn3adam.uniquebaby.de – Session-Anfragen für Mix & Mastering -> direkt an Adam.
// Versand über support@ (SMTP, siehe _mailx.php), Antworten gehen per Reply-To an den Kunden.
require __DIR__ . '/_lib.php';
require __DIR__ . '/_mailx.php';
const ADAM_TO = 'rn3adam@gmail.com';
cors();
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail('POST erwartet.', 405);
if (!origin_ok($_SERVER['HTTP_ORIGIN'] ?? '')) fail('Nicht erlaubt.', 403);
$in = body_json(40000);
if (!empty($in['website'])) out(['ok' => true]); // Honeypot: Bots sehen "Erfolg"
if (!rate('rn3adam|' . ip(), 5, 600)) fail('Zu viele Anfragen, bitte später erneut versuchen.', 429);
$line = fn($v, int $n) => trim(preg_replace('/\s+/u', ' ', clip($v, $n)));
$email = $line($in['email'] ?? '', 160);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Bitte eine gültige E-Mail-Adresse angeben.');
$name = $line($in['name'] ?? '', 100);
$services = $line($in['services'] ?? '', 120);
$msg = clip($in['message'] ?? '', 6000);
if ($name === '' || $services === '' || mb_strlen($msg) < 10) fail('Es fehlen Angaben.');
$text = "Neue Session-Anfrage über rn3adam.uniquebaby.de\n\n" . $msg
  . "\n\nEinfach auf diese Mail antworten, dann landet die Antwort direkt bei " . $name . ' (' . $email . ').';
[$ok, $err] = mail_send(['account' => 'support', 'to' => ADAM_TO, 'subject' => 'Session-Anfrage: ' . $name . ' (' . $services . ')',
  'text' => $text, 'fromName' => 'rn3adam Sessions', 'replyTo' => $email, 'sig' => false]);
gc_rate();
if (!$ok) fail('Versand fehlgeschlagen.', 502);
out(['ok' => true]);
