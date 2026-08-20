import { describe, it, expect } from "vitest";
import { makeJWT, validateJWT } from "./auth.js";

describe("JWT", () => {
  it("should create and validate a JWT", () => {
    const userID = "123e4567-e89b-12d3-a456-426614174000";
    const secret = "my-secret";
    
    const token = makeJWT(userID, 3600, secret);
    const result = validateJWT(token, secret);

    expect(result).toBe(userID);
  });
 it("should reject an expired JWT", () => {
  const userID = "123e4567-e89b-12d3-a456-426614174000";
  const secret = "my-secret";

  const token = makeJWT(userID, -1, secret);

  expect(() => validateJWT(token, secret)).toThrow();
});
it("should reject a JWT signed with the wrong secret", () => {
  const userID = "123e4567-e89b-12d3-a456-426614174000";
  const secret = "my-secret";

  const token = makeJWT(userID, 3600, secret);

  expect(() => validateJWT(token, "wrong-secret")).toThrow();
});
});
