"use strict";

function parseCookies(req) {
  const out = {};
  for (const part of String(req?.headers?.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const name = part.slice(0, i).trim();
    if (!name) continue;
    const raw = part.slice(i + 1).trim();
    try {
      out[name] = decodeURIComponent(raw);
    } catch {
      // Ignore malformed cookie values rather than letting one bad cookie
      // crash authentication handling for the entire request.
    }
  }
  return out;
}

function originOkay(req, env = process.env) {
  const origin = req?.headers?.origin;
  const requestHost = req?.headers?.host;
  if (!origin || !requestHost || origin === "null") return false;
  try {
    const parsed = new URL(origin);
    if (parsed.host !== requestHost || parsed.username || parsed.password) return false;
    const production = env.NODE_ENV === "production";
    const forwardedProtocol = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    if (production) return parsed.protocol === "https:" && forwardedProtocol === "https:";
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

module.exports = { parseCookies, originOkay };
