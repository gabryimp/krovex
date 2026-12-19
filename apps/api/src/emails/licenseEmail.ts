export function renderLicenseEmailHtml(input: {
  licenseKey: string;
  plan: string;
  downloadUrl: string;
  portalUrl: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Your Krovex License Key</title>
</head>
<body style="margin:0;padding:32px;background:#0C0D10;color:#E8EAED;font-family:Inter,system-ui,-apple-system,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#14161B;border:1px solid #23262E;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #23262E;">
        <span style="display:inline-block;background:#FF4B2B;color:#FFFFFF;font-weight:700;font-size:12px;padding:4px 8px;border-radius:6px;letter-spacing:0.06em;">KROVEX</span>
        <span style="margin-left:10px;color:#8A8F98;font-size:12px;">Less latency. More control.</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#E8EAED;">Your Krovex ${input.plan} license is ready</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#8A8F98;">
          Copy the key below and paste it in the Krovex desktop app under <strong>License</strong>.
        </p>
        <div style="background:#0C0D10;border:1px solid #303440;border-radius:10px;padding:16px;text-align:center;font-family:'JetBrains Mono',monospace;font-size:18px;letter-spacing:0.12em;color:#FF4B2B;font-weight:600;">
          ${input.licenseKey}
        </div>
        <div style="margin-top:24px;">
          <a href="${input.downloadUrl}" style="display:inline-block;background:#FF4B2B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:11px 18px;border-radius:10px;">Download Krovex for Windows</a>
          <a href="${input.portalUrl}" style="display:inline-block;margin-left:10px;background:#1C1F26;color:#E8EAED;border:1px solid #23262E;text-decoration:none;font-size:14px;font-weight:500;padding:10px 16px;border-radius:10px;">Manage Account</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;border-top:1px solid #23262E;font-size:12px;color:#5E6470;">
        Every Krovex tweak is reversible with automatic Windows Restore Points. Need help? Reply to this email.
      </td>
    </tr>
  </table>
</body>
</html>`;
}
