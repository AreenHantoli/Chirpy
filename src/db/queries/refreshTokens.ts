import { eq } from "drizzle-orm";
import { db } from "../index.js";
import { refreshTokens } from "../schema.js";

export async function createRefreshToken(
  token: string,
  userId: string,
  expiresAt: Date,
) {
  const [refreshToken] = await db
    .insert(refreshTokens)
    .values({
      token,
      userId,
      expiresAt,
    })
    .returning();

  return refreshToken;
}

export async function getUserFromRefreshToken(token: string) {
  const result = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, token));

  if (result.length === 0) {
    return null;
  }

  const refreshToken = result[0];

  if (
    refreshToken.revokedAt !== null ||
    refreshToken.expiresAt <= new Date()
  ) {
    return null;
  }

  return refreshToken.userId;
}

export async function revokeRefreshToken(token: string) {
  const [refreshToken] = await db
    .update(refreshTokens)
    .set({
      revokedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(refreshTokens.token, token))
    .returning();

  return refreshToken;
}
