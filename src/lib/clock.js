let currentTime = null;

export function now() {
  return currentTime === null ? new Date() : new Date(currentTime);
}

export function setTime(date) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date supplied to the clock.");
  }

  currentTime = parsedDate.getTime();
}

export function resetClock() {
  currentTime = null;
}
