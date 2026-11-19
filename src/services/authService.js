import { DomainError } from "../domain/errors.js";
import { validateEmail, validatePassword } from "../domain/validation.js";

import { hashPassword, verifyPassword } from "./passwordService.js";

import { createAuthToken } from "./tokenService.js";

export function createAuthService(repository, secret) {
  // Register a new attendee
  async function signup({ name, email, password }) {
    if (typeof name !== "string" || !name.trim()) {
      throw new DomainError("INVALID_NAME", "Full name is required.");
    }

    const normalisedEmail = validateEmail(email);
    validatePassword(password);

    if (repository.findUserByEmail(normalisedEmail)) {
      throw new DomainError(
        "EMAIL_EXISTS",
        "An account with this email already exists.",
      );
    }

    const { passwordHash, passwordSalt } = await hashPassword(password);

    let user;

    try {
      user = repository.createUser({
        name: name.trim(),
        email: normalisedEmail,
        passwordHash,
        passwordSalt,
        role: "attendee",
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        throw new DomainError(
          "EMAIL_EXISTS",
          "An account with this email already exists.",
        );
      }

      throw error;
    }

    const token = createAuthToken(user, secret);

    return { user, token };
  }

  // Log in an existing user
  async function login({ email, password }) {
    const normalisedEmail = validateEmail(email);

    if (typeof password !== "string") {
      throw new DomainError(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    }

    const user = repository.findUserByEmail(normalisedEmail);

    if (!user) {
      throw new DomainError(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    }

    const validPassword = await verifyPassword(
      password,
      user.password_hash,
      user.password_salt,
    );

    if (!validPassword) {
      throw new DomainError(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const token = createAuthToken(safeUser, secret);

    return {
      user: safeUser,
      token,
    };
  }

  return {
    signup,
    login,
  };
}
