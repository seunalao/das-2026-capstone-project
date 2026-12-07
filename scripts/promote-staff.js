import "../src/database/schema.js";
import { db } from "../src/database/connection.js";

const email = process.argv[2]?.trim();

if (!email) {
  console.error("Usage: node scripts/promote-staff.js email@example.com");
  process.exitCode = 1;
} else {
  const result = db
    .prepare("UPDATE users SET role = 'staff' WHERE email = ? COLLATE NOCASE")
    .run(email);

  if (result.changes === 1) {
    console.log(`Successfully promoted ${email} to staff.`);
  } else {
    console.log(
      "No matching account found. Check the email and sign up first.",
    );
    process.exitCode = 1;
  }
}

db.close();
