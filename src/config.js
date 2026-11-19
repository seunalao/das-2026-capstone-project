const authSecret = process.env.AUTH_SECRET;

if (!authSecret || authSecret.length < 32) {
  throw new Error(
    "AUTH_SECRET must be set and contain at least 32 characters.",
  );
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  authSecret,
};
