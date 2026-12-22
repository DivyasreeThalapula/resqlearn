/*
 * Email adapters. Every adapter has the same shape:
 *
 *   { name, isEnabled, send({ to, from, subject, text, html }) → Promise }
 *
 * No real provider is chosen yet (decision D8). Adding one means writing an
 * adapter with this shape (e.g. for an SMTP server or an email API) and
 * selecting it with EMAIL_ADAPTER; nothing else in the app changes.
 */

export class EmailUnavailableError extends Error {
  constructor() {
    super("Email sending is not configured (EMAIL_ADAPTER=disabled)");
    this.name = "EmailUnavailableError";
  }
}

/**
 * Keeps messages in memory instead of sending them. For development and
 * tests only (refused in production by config/env.js). Messages are never
 * written to logs, because they contain one-time links.
 */
export const createMockAdapter = ({ limit = 100 } = {}) => {
  const outbox = [];
  return {
    name: "mock",
    isEnabled: true,
    async send(message) {
      outbox.push({ ...message, sentAt: new Date() });
      if (outbox.length > limit) outbox.shift();
    },
    /** Messages kept so far, oldest first (copies). */
    messages: () => outbox.map((message) => ({ ...message })),
    clear: () => {
      outbox.length = 0;
    },
  };
};

/** Sends nothing. Used in production until an email provider is chosen (D8). */
export const createDisabledAdapter = () => ({
  name: "disabled",
  isEnabled: false,
  async send() {
    throw new EmailUnavailableError();
  },
});
