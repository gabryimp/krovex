export default function LegalPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16 space-y-10 text-xs leading-relaxed text-kx-muted">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-kx-text">Legal &amp; Compliance</h1>
        <p className="mt-2">
          Draft policies prepared for legal counsel review before commercial launch (Italy / EU).
        </p>
      </div>

      <section id="terms" className="rounded-kx border border-kx-border bg-kx-surface p-6 space-y-3">
        <h2 className="text-base font-semibold text-kx-text">1. Terms of Service</h2>
        <p>
          Krovex provides Windows configuration utilities, system monitoring, and optional WireGuard
          routing. Performance and latency results depend on your hardware, operating system state,
          and ISP peering; no specific FPS or ping reduction is guaranteed.
        </p>
        <p>
          Licenses are personal and non-transferable, bound to the device limit specified by your
          plan. Attempting to bypass licensing or abuse relay nodes may result in suspension.
        </p>
      </section>

      <section id="privacy" className="rounded-kx border border-kx-border bg-kx-surface p-6 space-y-3">
        <h2 className="text-base font-semibold text-kx-text">2. Privacy Policy (GDPR)</h2>
        <p>
          We minimize personal data collection: email address (for license delivery and invoices),
          salted SHA-256 hashes of hardware identifiers (HWID) and IP addresses for abuse prevention,
          and optional opt-in crash reports without personal files.
        </p>
        <p>
          Under EU GDPR (Reg. 2016/679), you have the right to access, export, rectify, or delete
          your personal data at any time by contacting support.
        </p>
      </section>

      <section id="refund" className="rounded-kx border border-kx-border bg-kx-surface p-6 space-y-3">
        <h2 className="text-base font-semibold text-kx-text">3. Refund Policy (EU 14-Day Right of Withdrawal)</h2>
        <p>
          Payments are processed by Paddle as Merchant of Record. EU consumers have a 14-day right
          of withdrawal for unused digital licenses, or as governed by Paddle&apos;s Buyer Terms
          where immediate digital delivery is accepted at checkout. Chargebacks automatically revoke
          the associated license key.
        </p>
      </section>
    </div>
  );
}
