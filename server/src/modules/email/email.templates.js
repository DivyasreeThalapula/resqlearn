/*
 * Message texts. Links put the token in the URL fragment (#token=…): browsers
 * never send the fragment to a server, so it can't end up in access logs or
 * Referer headers.
 */

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const layout = (paragraphs, link, linkText) => ({
  text: [...paragraphs, "", `${linkText}: ${link}`].join("\n"),
  html: [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    `<p><a href="${escapeHtml(link)}">${escapeHtml(linkText)}</a></p>`,
  ].join("\n"),
});

export const verificationEmail = ({ name, link, hours }) => ({
  subject: "Confirm your email address for ResQLearn",
  ...layout(
    [
      `Hello ${name},`,
      "Please confirm that this is your email address, so you can reset your password if you ever forget it.",
      `This link works once and expires in ${hours} hours.`,
      "If you didn't create a ResQLearn account, you can ignore this email.",
    ],
    link,
    "Confirm my email address"
  ),
});

export const passwordResetEmail = ({ name, link, minutes }) => ({
  subject: "Reset your ResQLearn password",
  ...layout(
    [
      `Hello ${name},`,
      "Someone asked to reset the password for your ResQLearn account.",
      `This link works once and expires in ${minutes} minutes. Resetting signs you out on every device.`,
      "If it wasn't you, ignore this email: your password stays the same.",
    ],
    link,
    "Choose a new password"
  ),
});
