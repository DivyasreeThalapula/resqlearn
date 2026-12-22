import config from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { createDisabledAdapter, createMockAdapter } from "./email.adapters.js";

/*
 * The app sends email only through this module, never through a provider
 * directly. The adapter comes from EMAIL_ADAPTER (see email.adapters.js).
 * Logs name the template and a masked address only: never the body, which
 * holds one-time links.
 */

let adapter = config.email.adapter === "mock" ? createMockAdapter() : createDisabledAdapter();

/** e.g. "as***@example.com": enough to trace a message without exposing the address. */
export const maskEmail = (email = "") => {
  const [local, domain] = String(email).split("@");
  if (!domain) return "***";
  return `${local.slice(0, 2)}***@${domain}`;
};

export const isEmailEnabled = () => adapter.isEnabled;

/** For tests: replace the adapter (returns the previous one). */
export const setEmailAdapter = (next) => {
  const previous = adapter;
  adapter = next;
  return previous;
};

/** The mock adapter's outbox, for tests and local development; [] for other adapters. */
export const sentEmails = () => adapter.messages?.() ?? [];
export const clearSentEmails = () => adapter.clear?.();

/**
 * Sends one message. Resolves to true when sent, false when email is not
 * available (the disabled adapter) or sending failed; it never throws, so a
 * mail problem can't break the request that triggered it.
 */
export const sendEmail = async ({ to, subject, text, html, template }) => {
  try {
    await adapter.send({ to, from: config.email.from, subject, text, html });
    logger.info({ email: { template, to: maskEmail(to), adapter: adapter.name } }, "Email sent");
    return true;
  } catch (error) {
    const level = adapter.isEnabled ? "error" : "warn";
    logger[level]({ email: { template, to: maskEmail(to), adapter: adapter.name }, err: { message: error.message } }, "Email not sent");
    return false;
  }
};
