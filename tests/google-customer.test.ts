import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { LOCAL_SQLITE_SCHEMA } from "../src/lib/db/local-schema.ts";
import { customerDestination, googleCustomer } from "../src/lib/google-customer.ts";

const info = {sub:"example-id", email:"test@example.invalid", email_verified:true};

test("Google customers use a stable subject and must be active and verified", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(LOCAL_SQLITE_SCHEMA);
  assert.throws(() => googleCustomer(db, {...info, email_verified:false}));
  const id = googleCustomer(db, info);
  assert.ok(id);
  assert.equal(googleCustomer(db, info), id);
  db.exec("UPDATE users SET is_active=0");
  assert.throws(() => googleCustomer(db, info));
  db.close();
});

test("password accounts require an explicit matching profile link", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(LOCAL_SQLITE_SCHEMA);
  db.prepare("INSERT INTO users(id,email,password_hash,created_at,updated_at) VALUES ('existing',?,'test','now','now')").run(info.email);
  assert.equal(googleCustomer(db, info), null);
  assert.throws(() => googleCustomer(db, info, "other"));
  assert.equal(googleCustomer(db, info, "existing"), "existing");
  assert.equal(googleCustomer(db, info), "existing");
  db.close();
});

test("Google returns customers to supported store destinations", () => {
  assert.equal(customerDestination("/cart"), "/cart");
  assert.equal(customerDestination("/products/example-plan"), "/products/example-plan");
  assert.equal(customerDestination("//example.invalid"), "/account");
});
