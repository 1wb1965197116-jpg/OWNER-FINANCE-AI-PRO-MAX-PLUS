"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCookies, originOkay } = require("../request-security");

test("malformed cookie encoding is ignored without throwing", () => {
  const cookies = parseCookies({ headers: { cookie: "theme=dark; ofpm_session=%E0%A4%A; safe=abc%20def" } });
  assert.equal(cookies.theme, "dark");
  assert.equal(cookies.ofpm_session, undefined);
  assert.equal(cookies.safe, "abc def");
});

test("production origin checks require same-host HTTPS and HTTPS proxy transport", () => {
  const env = { NODE_ENV: "production" };
  assert.equal(originOkay({ headers: { origin: "https://app.example.com", host: "app.example.com", "x-forwarded-proto": "https" } }, env), true);
  assert.equal(originOkay({ headers: { origin: "http://app.example.com", host: "app.example.com", "x-forwarded-proto": "https" } }, env), false);
  assert.equal(originOkay({ headers: { origin: "https://evil.example", host: "app.example.com", "x-forwarded-proto": "https" } }, env), false);
  assert.equal(originOkay({ headers: { origin: "https://app.example.com", host: "app.example.com", "x-forwarded-proto": "http" } }, env), false);
});

test("development permits same-host HTTP or HTTPS but rejects null and malformed origins", () => {
  const env = { NODE_ENV: "development" };
  assert.equal(originOkay({ headers: { origin: "http://localhost:3000", host: "localhost:3000" } }, env), true);
  assert.equal(originOkay({ headers: { origin: "https://localhost:3000", host: "localhost:3000" } }, env), true);
  assert.equal(originOkay({ headers: { origin: "null", host: "localhost:3000" } }, env), false);
  assert.equal(originOkay({ headers: { origin: "not a url", host: "localhost:3000" } }, env), false);
});
