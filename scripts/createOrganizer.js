import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { createSqliteRepository } from "../src/repositories/sqliteRepository.js";
import { hashPassword } from "../src/services/passwordService.js";

const terminal = createInterface({ input: stdin, output: stdout });

async function main() {
  try {
    const name = await terminal.question("Organizer name: ");
    const email = await terminal.question("Organizer email: ");
    const password = await terminal.question("Temporary password: ");

    if (password.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    const repository = createSqliteRepository();

    const existingUser = repository.findUserByEmail(email);

    if (existingUser) {
      throw new Error("A user with this email already exists.");
    }

    const { passwordHash, passwordSalt } = await hashPassword(password);

    const organizer = repository.createUser({
      name,
      email,
      passwordHash,
      passwordSalt,
      role: "organizer",
    });

    console.log("\nOrganizer account created successfully!");
    console.log(organizer);
  } catch (error) {
    console.error("\nError:", error.message);
    process.exitCode = 1;
  } finally {
    terminal.close();
  }
}

main();
