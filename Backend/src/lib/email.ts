import { Resend } from "resend";
import type { ListingStatus } from "@prisma/client";
import { publicSiteOrigin } from "./publicOrigin";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_EMAIL = process.env.FROM_EMAIL || "no-reply@theboatbrokers.co.uk";
const CLIENT_ORIGIN = publicSiteOrigin();

type StatusEmailInfo = { label: string; badgeBg: string; badgeText: string; message: string };

// Shared HTML shell every transactional email is built from — same header,
// card, footer as the listing-status email, so a booking confirmation looks
// like it came from the same company instead of a plain-text afterthought.
function renderEmailShell(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  pill?: { label: string; bg: string; text: string };
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  const { eyebrow, heading, bodyHtml, pill, ctaLabel, ctaUrl } = params;

  return `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f4f6f8; font-family: Georgia, 'Times New Roman', serif;">
    <div style="max-width:560px; margin:0 auto; padding:32px 16px;">
      <div style="border-radius:16px; overflow:hidden; border:1px solid #e5e4e7; background-color:#ffffff;">
        <div style="background-color:#073040; padding:28px 32px; text-align:center;">
          <span style="display:inline-block; color:#ffffff; font-size:12px; letter-spacing:3px; text-transform:uppercase; border-top:1px solid rgba(255,255,255,0.35); border-bottom:1px solid rgba(255,255,255,0.35); padding:4px 0; margin-bottom:6px;">The</span>
          <div style="color:#1cc0ff; font-size:26px; font-weight:bold; letter-spacing:1px; line-height:1.1;">BOAT</div>
          <div style="color:#1cc0ff; font-size:26px; font-weight:bold; letter-spacing:1px; line-height:1.1;">BROKERS</div>
        </div>

        <div style="padding:36px 32px; font-family: Georgia, 'Times New Roman', serif; color:#1a1a1a;">
          <span style="display:inline-block; background-color:#e3f7fe; color:#14b2ef; font-size:11px; font-weight:bold; letter-spacing:1px; text-transform:uppercase; border-radius:999px; padding:6px 14px; margin-bottom:16px; font-family: Arial, sans-serif;">
            ${escapeHtml(eyebrow)}
          </span>

          <h1 style="font-size:22px; margin:0 0 16px; color:#0a4359;">${heading}</h1>

          ${
            pill
              ? `<div style="text-align:center; margin:0 0 20px;">
            <span style="display:inline-block; background-color:${pill.bg}; color:${pill.text}; font-size:13px; font-weight:bold; letter-spacing:0.5px; text-transform:uppercase; border-radius:999px; padding:8px 20px; font-family: Arial, sans-serif;">
              ${escapeHtml(pill.label)}
            </span>
          </div>`
              : ""
          }

          ${bodyHtml}

          ${
            ctaLabel && ctaUrl
              ? `<div style="text-align:center; margin-bottom:8px;">
            <a href="${ctaUrl}" style="display:inline-block; background-color:#0a4359; color:#ffffff; text-decoration:none; font-weight:bold; font-size:14px; border-radius:8px; padding:14px 32px; font-family: Arial, sans-serif;">
              ${escapeHtml(ctaLabel)}
            </a>
          </div>`
              : ""
          }
        </div>

        <div style="padding:20px 32px; background-color:#f8fafc; border-top:1px solid #e5e4e7; text-align:center;">
          <p style="font-size:12px; color:#94a3b8; margin:0; font-family: Arial, sans-serif;">
            The Boat Brokers &middot; Noel Creary and the team are here if you have any questions.
          </p>
        </div>
      </div>
    </div>
  </body>
</html>
`;
}

const SOLD_STATUS_INFO: StatusEmailInfo = {
  label: "Sold",
  badgeBg: "#dcfce7",
  badgeText: "#15803d",
  message: "Great news — your boat has sold! Our team will be in touch shortly to arrange the next steps.",
};

const STATUS_COPY: Record<ListingStatus, StatusEmailInfo> = {
  PENDING: {
    label: "Pending Review",
    badgeBg: "#fef3c7",
    badgeText: "#92400e",
    message:
      "Our team is reviewing your listing now. We'll let you know as soon as it goes live for buyers to see.",
  },
  APPROVED: {
    label: "Live & Approved",
    badgeBg: "#dcfce7",
    badgeText: "#15803d",
    message: "Your listing has been approved and is now live for buyers to see.",
  },
  REJECTED: {
    label: "Rejected",
    badgeBg: "#fee2e2",
    badgeText: "#b91c1c",
    message: "Our team has reviewed your listing and it has been rejected. Please review the comments.",
  },
};

function renderStatusEmail(params: { sellerName: string; boatName: string; statusInfo: StatusEmailInfo }) {
  const { sellerName, boatName, statusInfo } = params;
  const firstName = sellerName.trim().split(/\s+/)[0] || sellerName;
  const dashboardUrl = `${CLIENT_ORIGIN}/seller-portal/dashboard`;

  const html = renderEmailShell({
    eyebrow: "Listing Update",
    heading: `Thanks for listing your boat, ${escapeHtml(firstName)}!`,
    pill: { label: statusInfo.label, bg: statusInfo.badgeBg, text: statusInfo.badgeText },
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            We've received your submission for <strong>${escapeHtml(boatName)}</strong>. Here's where it stands right now:
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            ${statusInfo.message}
          </p>`,
    ctaLabel: "View My Dashboard",
    ctaUrl: dashboardUrl,
  });

  const text = `Thanks for listing your boat, ${firstName}!

We've received your submission for ${boatName}. Current status: ${statusInfo.label}.

${statusInfo.message}

View your dashboard: ${dashboardUrl}

- The Boat Brokers`;

  return {
    subject: `Your listing "${boatName}" is ${statusInfo.label}`,
    html,
    text,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendStatusEmail(
  params: { to: string; sellerName: string; boatName: string; statusInfo: StatusEmailInfo },
  logLabel: string,
) {
  const { to, sellerName, boatName, statusInfo } = params;
  const { subject, html, text } = renderStatusEmail({ sellerName, boatName, statusInfo });

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject,
      html,
      text,
    });
    if (response.error) {
      console.error(`Resend API Error sending ${logLabel} email:`, response.error);
    }
  } catch (err) {
    console.error(`Exception sending ${logLabel} email:`, err);
  }
}

export async function sendListingSubmittedEmail(params: {
  to: string;
  sellerName: string;
  boatName: string;
  status: ListingStatus;
}) {
  const { status, ...rest } = params;
  await sendStatusEmail({ ...rest, statusInfo: STATUS_COPY[status] }, "listing-submitted");
}

// Sent when an admin marks a boat as Sold on the admin Boats page — separate
// from listing status (PENDING/APPROVED/REJECTED), which tracks moderation,
// not the sale itself.
export async function sendBoatSoldEmail(params: { to: string; sellerName: string; boatName: string }) {
  await sendStatusEmail({ ...params, statusInfo: SOLD_STATUS_INFO }, "boat-sold");
}

// Boats have no stored slug column — the frontend derives the URL slug from
// the boat name at render time (see Frontend-Website/src/data/boats.ts), so
// this mirrors that same logic to link to the right page.
function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Internal notification to the site admin (contact form, valuation request,
// new listing). Same shell as the customer emails; details render as a
// label/value table plus an optional message block. Unlike the customer
// emails this returns the Resend response so form controllers can still
// surface a 502 when delivery fails.
export async function sendAdminEmail(params: {
  subject: string;
  eyebrow: string;
  heading: string;
  details: { label: string; value: string; href?: string }[];
  message?: string;
  replyTo?: string;
  replyLabel?: string;
}) {
  const { subject, eyebrow, heading, details, message, replyTo, replyLabel } = params;
  const toEmail = process.env.CONTACT_EMAIL;
  if (!toEmail) throw new Error("CONTACT_EMAIL is not set");

  const rows = details
    .map(({ label, value, href }) => {
      const shown = href
        ? `<a href="${escapeHtml(href)}" style="color:#14b2ef; text-decoration:none;">${escapeHtml(value)}</a>`
        : escapeHtml(value);
      return `<tr>
              <td style="padding:10px 0; width:110px; font-size:12px; font-weight:bold; letter-spacing:0.5px; text-transform:uppercase; color:#94a3b8; border-bottom:1px solid #e5e4e7; vertical-align:top;">${escapeHtml(label)}</td>
              <td style="padding:10px 0; font-size:15px; color:#1a1a1a; border-bottom:1px solid #e5e4e7;">${shown}</td>
            </tr>`;
    })
    .join("");

  const messageHtml = message
    ? `<div style="margin:24px 0 28px; padding:16px 20px; background-color:#f8fcff; border-left:4px solid #1cc0ff; border-radius:8px;">
            <div style="font-size:12px; font-weight:bold; letter-spacing:0.5px; text-transform:uppercase; color:#94a3b8; margin-bottom:8px; font-family: Arial, sans-serif;">Message</div>
            <div style="font-size:15px; line-height:24px; color:#374151; white-space:pre-wrap; font-family: Arial, sans-serif;">${escapeHtml(message)}</div>
          </div>`
    : `<div style="height:28px;"></div>`;

  const html = renderEmailShell({
    eyebrow,
    heading: escapeHtml(heading),
    bodyHtml: `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse; font-family: Arial, sans-serif; margin-top:8px;">
            ${rows}
          </table>
          ${messageHtml}`,
    ctaLabel: replyTo ? (replyLabel ?? "Reply") : undefined,
    ctaUrl: replyTo ? `mailto:${encodeURI(replyTo)}` : undefined,
  });

  const text = `${heading}

${details.map((d) => `${d.label}: ${d.value}`).join("\n")}${message ? `\n\nMessage:\n${message}` : ""}`;

  return resend.emails.send({
    from: `Boat Brokers Website <${FROM_EMAIL}>`,
    to: toEmail,
    replyTo,
    subject,
    html,
    text,
  });
}

export async function sendBookingConfirmedEmail(params: {
  to: string;
  buyerFirstName: string;
  boatName: string;
  boatId: number;
  when: string;
}) {
  const { to, buyerFirstName, boatName, boatId, when } = params;
  const slug = slugify(boatName) || String(boatId);
  const boatUrl = `${CLIENT_ORIGIN}/boats/${slug}`;

  const html = renderEmailShell({
    eyebrow: "Viewing Confirmed",
    heading: `You're all set, ${escapeHtml(buyerFirstName)}!`,
    pill: { label: "Viewing Confirmed", bg: "#dcfce7", text: "#15803d" },
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            Your viewing for <strong>${escapeHtml(boatName)}</strong> has been confirmed for <strong>${escapeHtml(when)}</strong>.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            We look forward to seeing you!
          </p>`,
    ctaLabel: "View Listing",
    ctaUrl: boatUrl,
  });

  const text = `You're all set, ${buyerFirstName}!

Your viewing for ${boatName} has been confirmed for ${when}.

We look forward to seeing you!

- The Boat Brokers`;

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: `Your viewing for ${boatName} is confirmed`,
      html,
      text,
    });
    if (response.error) {
      console.error("Resend API Error sending booking-confirmed email:", response.error);
    }
  } catch (err) {
    console.error("Exception sending booking-confirmed email:", err);
  }
}

// Simple welcome after seller signup. Fire-and-forget safe: failures are
// logged, never thrown, so signup still succeeds if email delivery is down.
// When `password` is provided (admin/public create), include it so the seller
// can sign in without a separate handoff.
export async function sendSellerWelcomeEmail(params: {
  to: string
  sellerName: string
  password?: string
}) {
  const { to, sellerName, password } = params;
  const firstName = sellerName.trim().split(/\s+/)[0] || sellerName;
  const dashboardUrl = `${CLIENT_ORIGIN}/seller-portal/dashboard`;
  const loginUrl = `${CLIENT_ORIGIN}/seller-portal/login`;
  const passwordBlockHtml = password
    ? `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 12px; font-family: Arial, sans-serif;">
            Sign in with this email address and the password below:
          </p>
          <p style="font-size:15px; line-height:24px; color:#111827; margin:0 0 20px; font-family: Consolas, Monaco, monospace; background:#f3f4f6; padding:12px 16px; border-radius:8px;">
            ${escapeHtml(password)}
          </p>
          <p style="font-size:13px; line-height:20px; color:#6b7280; margin:0 0 28px; font-family: Arial, sans-serif;">
            For your security, change this password after you first sign in.
          </p>`
    : `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            You can now list your boat and track its progress from your dashboard.
          </p>`;
  const passwordBlockText = password
    ? `Sign in with this email address and the password below:

${password}

For your security, change this password after you first sign in.

Login: ${loginUrl}
`
    : `You can now list your boat and track its progress from your dashboard.
`;

  const html = renderEmailShell({
    eyebrow: "Welcome",
    heading: `Welcome aboard, ${escapeHtml(firstName)}!`,
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            Your seller account with The Boat Brokers has been created.
          </p>
          ${passwordBlockHtml}`,
    ctaLabel: password ? "Sign in to seller portal" : "Go to My Dashboard",
    ctaUrl: password ? loginUrl : dashboardUrl,
  });

  const text = `Welcome aboard, ${firstName}!

Your seller account with The Boat Brokers has been created.

${passwordBlockText}
${password ? loginUrl : dashboardUrl}

- The Boat Brokers`;

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Welcome to The Boat Brokers",
      html,
      text,
    });
    if (response.error) console.error("Resend API Error sending seller-welcome email:", response.error);
  } catch (err) {
    console.error("Exception sending seller-welcome email:", err);
  }
}

// Acknowledgement only — no action required. Used after self-serve or admin password changes.
export async function sendSellerPasswordChangedEmail(params: {
  to: string
  sellerName: string
  changedBy: "you" | "an administrator"
}) {
  const { to, sellerName, changedBy } = params
  const firstName = sellerName.trim().split(/\s+/)[0] || sellerName
  const loginUrl = `${CLIENT_ORIGIN}/seller-portal/login`

  const html = renderEmailShell({
    eyebrow: "Security Notice",
    heading: `Your password was changed, ${escapeHtml(firstName)}`,
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            This is a quick acknowledgement that the password for your The Boat Brokers seller account was just changed by ${changedBy === "you" ? "you" : "an administrator"}.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            If you expected this, you can ignore this email. If you didn&rsquo;t, please contact us right away so we can secure your account.
          </p>`,
    ctaLabel: "Go to seller sign in",
    ctaUrl: loginUrl,
  })

  const text = `Your password was changed, ${firstName}

This is a quick acknowledgement that the password for your The Boat Brokers seller account was just changed by ${changedBy === "you" ? "you" : "an administrator"}.

If you expected this, you can ignore this email. If you didn't, please contact us right away.

${loginUrl}

- The Boat Brokers`

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Your seller password was changed",
      html,
      text,
    })
    if (response.error) console.error("Resend API Error sending seller-password-changed email:", response.error)
  } catch (err) {
    console.error("Exception sending seller-password-changed email:", err)
  }
}

// Admin counterpart of the seller notice above, sent after an admin changes
// their own password from Profile settings.
export async function sendAdminPasswordChangedEmail(params: { to: string; adminName: string }) {
  const { to, adminName } = params
  const firstName = adminName.trim().split(/\s+/)[0] || adminName
  const loginUrl = `${CLIENT_ORIGIN}/admin-portal/login`

  const html = renderEmailShell({
    eyebrow: "Security Notice",
    heading: `Your password was changed, ${escapeHtml(firstName)}`,
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            This is a quick acknowledgement that the password for your The Boat Brokers admin account was just changed from Profile settings.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            If you expected this, you can ignore this email. If you didn&rsquo;t, reset your password and check who has access to the admin portal right away.
          </p>`,
    ctaLabel: "Go to admin sign in",
    ctaUrl: loginUrl,
  })

  const text = `Your password was changed, ${firstName}

This is a quick acknowledgement that the password for your The Boat Brokers admin account was just changed from Profile settings.

If you expected this, you can ignore this email. If you didn't, reset your password and check who has access to the admin portal right away.

${loginUrl}

- The Boat Brokers`

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Your admin password was changed",
      html,
      text,
    })
    if (response.error) console.error("Resend API Error sending admin-password-changed email:", response.error)
  } catch (err) {
    console.error("Exception sending admin-password-changed email:", err)
  }
}

// Admin "Forgot password?" link. Deliberately sent to CONTACT_EMAIL (the
// business inbox), never to the address typed on the form or stored on the
// admin, so a changed or guessed admin email can't receive a reset link.
export async function sendAdminPasswordResetEmail(params: {
  to: string
  adminName: string
  adminEmail: string
  resetUrl: string
}) {
  const { to, adminName, adminEmail, resetUrl } = params

  const html = renderEmailShell({
    eyebrow: "Admin Password Reset",
    heading: "Reset an admin password",
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            Someone asked to reset the password for the admin account of <strong>${escapeHtml(adminName)}</strong> (${escapeHtml(adminEmail)}).
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            Admin reset links only ever come to this inbox. The link expires in one hour. If nobody asked for this, you can ignore this email.
          </p>`,
    ctaLabel: "Choose a new admin password",
    ctaUrl: resetUrl,
  })

  const text = `Reset an admin password

Someone asked to reset the password for the admin account of ${adminName} (${adminEmail}).

Admin reset links only ever come to this inbox. Choose a new password (link expires in one hour):
${resetUrl}

If nobody asked for this, you can ignore this email.

- The Boat Brokers`

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Admin password reset requested",
      html,
      text,
    })
    if (response.error) {
      console.error("Resend API Error sending admin-password-reset email:", response.error)
      return false
    }
    return true
  } catch (err) {
    console.error("Exception sending admin-password-reset email:", err)
    return false
  }
}

// Sent to the admin's OLD address when Profile settings changes the sign-in
// email, so a typo or a takeover doesn't go unnoticed.
export async function sendAdminEmailChangedEmail(params: { to: string; adminName: string; newEmail: string }) {
  const { to, adminName, newEmail } = params
  const firstName = adminName.trim().split(/\s+/)[0] || adminName
  const loginUrl = `${CLIENT_ORIGIN}/admin-portal/login`

  const html = renderEmailShell({
    eyebrow: "Security Notice",
    heading: `Your sign-in email was changed, ${escapeHtml(firstName)}`,
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            The email address for your The Boat Brokers admin account was just changed from this address to <strong>${escapeHtml(newEmail)}</strong>. From now on, sign in with the new address.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            If you didn&rsquo;t make this change, contact the business owner right away so the account can be secured.
          </p>`,
    ctaLabel: "Go to admin sign in",
    ctaUrl: loginUrl,
  })

  const text = `Your sign-in email was changed, ${firstName}

The email address for your The Boat Brokers admin account was just changed from this address to ${newEmail}. From now on, sign in with the new address.

If you didn't make this change, contact the business owner right away so the account can be secured.

${loginUrl}

- The Boat Brokers`

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Your admin sign-in email was changed",
      html,
      text,
    })
    if (response.error) console.error("Resend API Error sending admin-email-changed email:", response.error)
  } catch (err) {
    console.error("Exception sending admin-email-changed email:", err)
  }
}

// Password-reset link for seller portal. Fire-and-forget safe like welcome email.
export async function sendSellerPasswordResetEmail(params: {
  to: string
  sellerName: string
  resetUrl: string
}) {
  const { to, sellerName, resetUrl } = params
  const firstName = sellerName.trim().split(/\s+/)[0] || sellerName

  const html = renderEmailShell({
    eyebrow: "Password Reset",
    heading: `Reset your password, ${escapeHtml(firstName)}`,
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            We received a request to reset the password for your The Boat Brokers seller account.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            This link expires in one hour. If you didn&rsquo;t ask for a reset, you can ignore this email.
          </p>`,
    ctaLabel: "Choose a new password",
    ctaUrl: resetUrl,
  })

  const text = `Reset your password, ${firstName}

We received a request to reset the password for your The Boat Brokers seller account.

Choose a new password (link expires in one hour):
${resetUrl}

If you didn't ask for a reset, you can ignore this email.

- The Boat Brokers`

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: "Reset your seller password",
      html,
      text,
    })
    if (response.error) {
      console.error("Resend API Error sending seller-password-reset email:", response.error)
      return false
    }
    return true
  } catch (err) {
    console.error("Exception sending seller-password-reset email:", err)
    return false
  }
}

// Sent when an admin rejects a pending viewing request or cancels an approved one.
export async function sendBookingRejectedEmail(params: {
  to: string;
  buyerFirstName: string;
  boatName: string;
  boatId: number;
  when: string;
}) {
  const { to, buyerFirstName, boatName, boatId, when } = params;
  const slug = slugify(boatName) || String(boatId);
  const viewingUrl = `${CLIENT_ORIGIN}/boats/${slug}`;

  const html = renderEmailShell({
    eyebrow: "Viewing Update",
    heading: `Sorry, ${escapeHtml(buyerFirstName)}`,
    pill: { label: "Slot Unavailable", bg: "#fee2e2", text: "#b91c1c" },
    bodyHtml: `
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 20px; font-family: Arial, sans-serif;">
            Unfortunately we can't offer your viewing for <strong>${escapeHtml(boatName)}</strong> on <strong>${escapeHtml(when)}</strong>.
          </p>
          <p style="font-size:15px; line-height:24px; color:#374151; margin:0 0 28px; font-family: Arial, sans-serif;">
            We're sorry for the inconvenience. Please book another slot that suits you and we'll be happy to show you the boat.
          </p>`,
    ctaLabel: "Book Another Slot",
    ctaUrl: viewingUrl,
  });

  const text = `Sorry, ${buyerFirstName}

Unfortunately we can't offer your viewing for ${boatName} on ${when}.

We're sorry for the inconvenience. Please book another slot: ${viewingUrl}

- The Boat Brokers`;

  try {
    const response = await resend.emails.send({
      from: `The Boat Brokers <${FROM_EMAIL}>`,
      to,
      subject: `Your viewing request for ${boatName} — slot unavailable`,
      html,
      text,
    });
    if (response.error) console.error("Resend API Error sending booking-rejected email:", response.error);
  } catch (err) {
    console.error("Exception sending booking-rejected email:", err);
  }
}
