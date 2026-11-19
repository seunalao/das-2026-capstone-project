import { DomainError } from "../domain/errors.js";
import { verifyAuthToken } from "../services/tokenService.js";

export function authenticateRequest(req, secret) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new DomainError("UNAUTHORIZED", "Authentication is required.");
  }

  const token = authorization.slice(7);
  const payload = verifyAuthToken(token, secret);

  if (!payload) {
    throw new DomainError(
      "UNAUTHORIZED",
      "Invalid or expired authentication token.",
    );
  }

  return {
    id: payload.sub,
    role: payload.role,
  };
}

export function requireRole(user, allowedRoles) {
  if (!allowedRoles.includes(user.role)) {
    throw new DomainError(
      "FORBIDDEN",
      "You do not have permission to perform this action.",
    );
  }

  return user;
}
