import { checkInTicket } from "../api.js";
import { isLoggedIn } from "../session.js";
const jsQR = window.jsQR;

const checkinForm = document.querySelector("#checkin-form");
const eventIdInput = document.querySelector("#event-id");
const qrTokenInput = document.querySelector("#qr-token");
const checkinButton = document.querySelector("#checkin-button");
const resultContainer = document.querySelector("#checkin-result");

const video = document.querySelector("#scanner-video");
const startScannerButton = document.querySelector("#start-scanner");
const stopScannerButton = document.querySelector("#stop-scanner");

const canvas = document.createElement("canvas");
const context = canvas.getContext("2d", { willReadFrequently: true });

let cameraStream = null;
let animationFrameId = null;
let scanning = false;
let submitting = false;

if (!isLoggedIn()) {
  window.location.href = "login.html?redirect=checkin.html";
}

function showResult(message, success = false) {
  resultContainer.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = success ? "Check-in Successful" : "Check-in Result";

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  resultContainer.append(heading, paragraph);
  resultContainer.dataset.status = success ? "success" : "error";
}

function stopScanner() {
  scanning = false;

  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;
  video.hidden = true;

  startScannerButton.hidden = false;
  stopScannerButton.hidden = true;
}

async function submitCheckIn() {
  const eventId = eventIdInput.value.trim();
  const qrToken = qrTokenInput.value.trim();

  if (!eventId || !qrToken) {
    showResult("Please provide both the event ID and QR token.");
    return;
  }

  checkinButton.disabled = true;
  checkinButton.textContent = "Verifying ticket...";

  try {
    const result = await checkInTicket(eventId, qrToken);

    showResult(
      `Ticket successfully checked in at ${result.checkedInAt || "the current time"}.`,
      true,
    );

    qrTokenInput.value = "";
  } catch (error) {
    showResult(error.message);
  } finally {
    checkinButton.disabled = false;
    checkinButton.textContent = "Verify and Check In";
  }
}

checkinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitCheckIn();
});

async function scanFrame() {
  if (!scanning || submitting) return;

  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);

    const code = jsQR(imageData.data, imageData.width, imageData.height);

    if (code && code.data) {
      submitting = true;
      qrTokenInput.value = code.data;

      stopScanner();
      await submitCheckIn();

      submitting = false;
      return;
    }
  }

  if (scanning) {
    animationFrameId = requestAnimationFrame(scanFrame);
  }
}

async function startScanner() {
  if (!isLoggedIn()) {
    window.location.href = "login.html?redirect=checkin.html";
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    showResult(
      "Camera access is unavailable. Please enter the token manually.",
    );
    return;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });

    video.srcObject = cameraStream;
    video.hidden = false;

    await video.play();

    scanning = true;
    startScannerButton.hidden = true;
    stopScannerButton.hidden = false;

    scanFrame();
  } catch (error) {
    stopScanner();

    showResult(
      `Could not start the camera: ${error.message}. You can enter the token manually.`,
    );
  }
}

startScannerButton.addEventListener("click", startScanner);
stopScannerButton.addEventListener("click", stopScanner);

window.addEventListener("pagehide", stopScanner);
