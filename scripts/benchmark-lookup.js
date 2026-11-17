import { performance } from "node:perf_hooks";

const totalBookings = 20000;
const repetitions = 1000;

// Generate sample bookings
const bookings = [];

for (let i = 0; i < totalBookings; i++) {
  bookings.push({
    id: `booking-${i}`,
    attendeeId: `attendee-${i}`,
  });
}

// Create a Map for fast lookup
const bookingMap = new Map();

for (const booking of bookings) {
  bookingMap.set(booking.id, booking);
}

// Search for the last booking
const targetId = `booking-${totalBookings - 1}`;

let result;

// Benchmark Map lookup
const mapStart = performance.now();

for (let i = 0; i < repetitions; i++) {
  result = bookingMap.get(targetId);
}

const mapEnd = performance.now();

// Benchmark Array.find lookup
const arrayStart = performance.now();

for (let i = 0; i < repetitions; i++) {
  result = bookings.find((booking) => booking.id === targetId);
}

const arrayEnd = performance.now();

console.log("\n=== LOOKUP BENCHMARK ===");
console.log(`Total bookings: ${totalBookings}`);
console.log(`Search repetitions: ${repetitions}`);
console.log(`Map lookup: ${(mapEnd - mapStart).toFixed(3)} ms`);
console.log(`Array.find: ${(arrayEnd - arrayStart).toFixed(3)} ms`);
console.log("\n=== BENCHMARK COMPLETED ===\n");
