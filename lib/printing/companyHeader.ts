const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const FUTURISTEETH_LOGO_PATH = "/futuristeeth-logo-2.png";

export const getFuturisTeethLogoUrl = (origin: string) =>
  `${origin}${FUTURISTEETH_LOGO_PATH}`;

export const buildFuturisTeethPrintHeaderHtml = (
  logoUrl: string,
  subtitle = "Billing and Invoices",
) => `
  <div style="display:flex;align-items:center;gap:16px;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid #cbd5e1;">
    <img
      src="${escapeHtml(logoUrl)}"
      alt="FuturisTeeth logo"
      style="height:62px;width:auto;object-fit:contain;"
      onerror="this.style.display='none'"
    />
    <div>
      <p style="margin:0;font-size:28px;font-weight:800;color:#0f172a;line-height:1.1;">FuturisTeeth</p>
      <p style="margin:4px 0 0;font-size:14px;color:#64748b;">${escapeHtml(subtitle)}</p>
    </div>
  </div>`;
