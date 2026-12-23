import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  hmacSha256Hex,
  signSessionToken,
  timingSafeEqualHex,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/crypto.ts";
import { computeDiscountPercent, formatMoney } from "../src/lib/format.ts";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "../src/lib/totp.ts";

describe("Security & Cryptography", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("EverestPass2026!");
    assert.ok(hash.startsWith("scrypt:"));
    assert.equal(verifyPassword("EverestPass2026!", hash), true);
    assert.equal(verifyPassword("WrongPassword", hash), false);
  });

  it("encrypts and decrypts license records with AES-256-GCM", () => {
    const plaintext = "OFF-VOUCHER-ABCD-1234-EFGH";
    const cipher = encryptSecret(plaintext);
    assert.notEqual(cipher, plaintext);
    assert.equal(cipher.split(":").length, 3);
    assert.equal(decryptSecret(cipher), plaintext);
  });

  it("signs and verifies session tokens and rejects tampered payloads", () => {
    const token = signSessionToken({ uid: "user-123", scope: "customer" }, 300);
    const verified = verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified.uid, "user-123");
    assert.equal(verified.scope, "customer");
    assert.equal(verifySessionToken(token + "x"), null);
  });

  it("verifies HMAC-SHA256 payment signatures safely", () => {
    const sig = hmacSha256Hex("secret_test", "order_123|pay_456");
    assert.equal(timingSafeEqualHex(sig, hmacSha256Hex("secret_test", "order_123|pay_456")), true);
    assert.equal(timingSafeEqualHex(sig, hmacSha256Hex("wrong", "order_123|pay_456")), false);
  });

  it("generates TOTP secret and builds otpauth URI", () => {
    const secret = generateTotpSecret(20);
    assert.ok(secret.length >= 26);
    const uri = buildOtpAuthUri("admin@everest.test", secret);
    assert.ok(uri.startsWith("otpauth://totp/"));
    assert.equal(verifyTotpCode(secret, "abcdef"), false);
  });
});

describe("Pricing & Formatting", () => {
  it("formats INR and USD minor units cleanly", () => {
    assert.ok(formatMoney(199900, "INR").includes("1,999"));
    assert.ok(formatMoney(2000, "USD").includes("$20"));
  });

  it("computes discount percentage only when genuine", () => {
    assert.equal(computeDiscountPercent(1950000, 2340000), 17);
    assert.equal(computeDiscountPercent(1000, 1000), null);
    assert.equal(computeDiscountPercent(1000, null), null);
    assert.equal(computeDiscountPercent(1500, 1000), null);
  });
});

describe("Crypto randomness check", () => {
  it("produces unique random order IDs", () => {
    const ids = new Set(Array.from({ length: 50 }, () => crypto.randomBytes(4).toString("hex")));
    assert.equal(ids.size, 50);
  });
});
