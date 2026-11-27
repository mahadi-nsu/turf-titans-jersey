export type JerseyDetails = { name: string; number: string; size: string; phone: string };
type Receipt = { ok?: boolean; pending?: boolean; submissionId?: string; error?: string };
type ReceiptWindow = Window & Record<string, unknown>;

// Public, write-only Apps Script deployment; no Google credentials are shipped.
const ENDPOINT = process.env.NEXT_PUBLIC_GOOGLE_SCRIPT_URL ||
  "https://script.google.com/macros/s/AKfycbzLZc2IYGtGJsYd8aS33lgepjJWndWy-ZKBDg7bIsMJT8-ioQYm1FpV9ynAMjRoAk0y/exec";
const PENDING_KEY = "turf-titans-pending-submission-v1";

export const submissionsConfigured = Boolean(ENDPOINT);

function pendingId(details: JerseyDetails): string {
  const fingerprint = JSON.stringify(details);
  try {
    const previous = JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    if (previous?.fingerprint === fingerprint && /^[a-f0-9-]{36}$/.test(previous.submissionId)) return previous.submissionId;
  } catch { /* Submission still works when device storage is unavailable. */ }
  const submissionId = crypto.randomUUID();
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ submissionId, fingerprint })); } catch {}
  return submissionId;
}

function readReceipt(submissionId: string): Promise<Receipt> {
  return new Promise((resolve, reject) => {
    const callback = `turfReceipt_${crypto.randomUUID().replaceAll("-", "")}`;
    const script = document.createElement("script");
    const url = new URL(ENDPOINT);
    url.searchParams.set("action", "receipt");
    url.searchParams.set("id", submissionId);
    url.searchParams.set("callback", callback);
    const host = window as unknown as ReceiptWindow;
    const clean = () => {
      clearTimeout(timer);
      delete host[callback];
      script.remove();
    };
    const timer = setTimeout(() => { clean(); reject(new Error("Receipt timed out.")); }, 8000);
    host[callback] = (receipt: Receipt) => {
      clean();
      if (receipt?.submissionId !== submissionId) reject(new Error("Invalid receipt."));
      else resolve(receipt);
    };
    script.onerror = () => { clean(); reject(new Error("Could not check submission.")); };
    script.src = url.toString();
    document.head.appendChild(script);
  });
}

export async function submitJersey(details: JerseyDetails, website: string) {
  if (!ENDPOINT) throw new Error("Submissions are not open yet. Please try again later.");
  const endpoint = new URL(ENDPOINT);
  if (endpoint.origin !== "https://script.google.com" || !endpoint.pathname.endsWith("/exec")) {
    throw new Error("The submission service is unavailable. Please contact the club.");
  }
  const submissionId = pendingId(details);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    // A simple POST works without a CORS preflight. Its opaque response is not
    // considered success: a separate read-only receipt confirms the Sheet write.
    await fetch(ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...details, submissionId, confirmed: true, website }),
      signal: controller.signal,
    });
  } catch { /* A timed-out POST may still have saved. Check its receipt first. */ }
  finally { clearTimeout(timer); }

  for (let attempt = 0; attempt < 5; attempt++) {
    let receipt: Receipt | undefined;
    try { receipt = await readReceipt(submissionId); } catch {}
    if (receipt?.ok === true) {
      try { localStorage.removeItem(PENDING_KEY); } catch {}
      return { submissionId, submittedAt: new Date().toISOString() };
    }
    if (receipt?.ok === false) throw new Error(receipt.error || "Could not submit your jersey. Please try again.");
    if (attempt < 4) await new Promise(resolve => setTimeout(resolve, 2000));
  }
  throw new Error("We could not confirm your submission. Please try again; the same details will not be added twice.");
}
