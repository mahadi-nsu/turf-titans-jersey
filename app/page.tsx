"use client";

import { useEffect, useRef, useState } from "react";
import { submitJersey } from "../lib/submit-jersey";
import { CheckCheck, Download, Info, LockKeyhole, Ruler, Shirt, X } from "lucide-react";

const SIZES = [
  { label: "XS", chest: 36, length: 25 },
  { label: "S", chest: 38, length: 26 },
  { label: "M", chest: 40, length: 27 },
  { label: "L", chest: 42, length: 28 },
  { label: "XL", chest: 44, length: 29 },
  { label: "2XL", chest: 46, length: 30 },
  { label: "3XL", chest: 48, length: 31 },
] as const;
type Kit = { name: string; number: string; size: string; phone: string };
type SavedKit = Kit & { savedAt: string; submissionId?: string; submittedAt?: string };
type Modal = "size" | "saved" | "success" | null;
const INITIAL: Kit = { name: "MAHADI", number: "10", size: "M", phone: "" };
const STORAGE_KEY = "turf-titans-jersey-v1";
const LEGACY_STORAGE_KEY = "tyrd-titans-kit-v1";

function ClubLogo({ small = false }: { small?: boolean }) {
  return <span className={`club-logo ${small ? "club-logo-small" : ""}`} aria-hidden="true"><img src="/images/club-logo.png" alt=""/></span>;
}

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Home() {
  const [kit, setKit] = useState<Kit>(INITIAL);
  const [saved, setSaved] = useState<SavedKit | null>(null);
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [website, setWebsite] = useState("");
  const submissionInFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = SIZES.find(s => s.label === kit.size) ?? SIZES[2];
  const previewName = kit.name.trim().toUpperCase() || "YOUR NAME";
  const previewNumber = kit.number || "00";
  const nameWidth = previewName.length > 9 ? "long" : "";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const value = JSON.parse(raw);
        if (typeof value.name === "string" && typeof value.number === "string" && typeof value.phone === "string" && SIZES.some(s => s.label === value.size) && typeof value.savedAt === "string") {
          setSaved(value);
          setKit({ name: value.name.slice(0, 12), number: value.number.replace(/\D/g, "").slice(0, 2), phone: value.phone, size: value.size });
        }
      }
    } catch { /* A new kit can still be created when storage is unavailable. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function update(field: keyof Kit, value: string) {
    setKit(current => ({ ...current, [field]: value }));
    setConfirmed(false);
    setSubmissionError("");
  }

  async function saveKit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInFlight.current) return;
    const normalizedPhone = kit.phone.replace(/[\s()-]/g, "");
    if (!/^(?:\+?880|0)1[3-9]\d{8}$/.test(normalizedPhone)) {
      const input = document.getElementById("phone") as HTMLInputElement;
      input.setCustomValidity("Enter a valid Bangladesh mobile number, e.g. 01712345678.");
      input.reportValidity();
      return;
    }
    const details = { ...kit, name: previewName, phone: normalizedPhone };
    if (saved?.submissionId && saved.name === details.name && saved.number === details.number && saved.phone === details.phone && saved.size === details.size) {
      setModal("success");
      return;
    }
    submissionInFlight.current = true;
    setSubmitting(true);
    setSubmissionError("");
    try {
      const receipt = await submitJersey(details, website);
      const record: SavedKit = { ...details, savedAt: receipt.submittedAt, ...receipt };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch { /* A device-cache failure never changes a confirmed Sheet submission. */ }
      setSaved(record);
      setModal("success");
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Could not submit your jersey. Please try again.");
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  }

  function downloadCSV() {
    if (!saved) return;
    const csvCell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? "'" : "") + value.replaceAll('"', '""')}"`;
    const recordSize = SIZES.find(s => s.label === saved.size)!;
    const rows = [["Club", "Jersey name", "Number", "Size", "Chest (inches)", "Length (inches)", "Phone", "Saved at"], ["Turf Titans", saved.name, saved.number, saved.size, String(recordSize.chest), String(recordSize.length), saved.phone, saved.savedAt]];
    downloadFile(new Blob(["\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" }), `turf-titans-${saved.name.toLowerCase()}-${saved.number}.csv`);
    setNotice("Your Excel-compatible CSV has been downloaded.");
  }

  function removeSavedKit() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      setSaved(null);
      setModal(null);
      setNotice(saved?.submissionId ? "Device copy removed. Your submission remains with the club." : "Saved details removed from this device.");
    } catch { setNotice("Could not remove saved details. Please try again."); }
  }

  async function downloadPreview() {
    setDownloading(true);
    try {
      await document.fonts.ready;
      const img = new Image();
      img.src = "/images/jersey-back.png";
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1000;
      canvas.height = 1200;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle = "#edf0f5";
      ctx.fillRect(0, 0, 1000, 1200);
      ctx.fillStyle = "#13213b";
      ctx.textAlign = "center";
      ctx.font = '800 32px "Manrope"';
      ctx.fillText("TURF TITANS", 500, 80);
      const w = 700, h = w * img.height / img.width;
      const y = 145;
      ctx.drawImage(img, 150, y, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "top";
      ctx.font = `700 ${previewName.length > 9 ? w * 0.058 : w * 0.075}px "Barlow Condensed"`;
      ctx.fillText(previewName, 500, y + h * 0.241, w * 0.54);
      ctx.font = `800 ${w * 0.33}px "Barlow Condensed"`;
      ctx.fillText(previewNumber, 500, y + h * 0.30);
      ctx.fillStyle = "#13213b";
      ctx.textBaseline = "alphabetic";
      ctx.font = '700 22px "Manrope"';
      ctx.fillText(`HOME KIT  /  SIZE ${kit.size}  /  ${selected.chest}″ CHEST · ${selected.length}″ LENGTH`, 500, 1130);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Image export unavailable");
      downloadFile(blob, `turf-titans-${previewName.toLowerCase().replace(/\s/g, "-")}-${previewNumber}.png`);
      setNotice("Your jersey preview has been downloaded.");
    } catch { setNotice("Could not download the preview. Please try again."); }
    finally { setDownloading(false); }
  }

  return <>
    <header className="site-header">
      <a className="brand" href="#" aria-label="Turf Titans home"><ClubLogo/><span>TURF TITANS</span></a>
      <button className="saved-button" onClick={() => setModal("saved")}><Shirt size={18}/><span>My jersey</span>{ready && saved && <span className="saved-dot" aria-label="Saved jersey available"/>}</button>
    </header>

    <main>
      <section className="customizer" aria-label="Personalise your jersey">
        <div className="form-panel">
          <div className="panel-heading"><h1>Your jersey</h1></div>
          <form onSubmit={saveKit} aria-busy={submitting}><fieldset className="form-controls" disabled={submitting}><div className="form-trap" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)}/></div>
            <div className="field"><label htmlFor="name">Name on jersey <span className="required">*</span></label><div className="input-wrap"><input id="name" name="name" autoComplete="nickname" value={kit.name} onChange={e => update("name", e.target.value.toUpperCase().replace(/[^A-Z .'-]/g, ""))} maxLength={12} placeholder="e.g. MAHADI" required pattern=".*[A-Za-z].*" title="Enter a name using English letters." aria-describedby="name-hint"/><span className="character-count">{kit.name.length}/12</span></div><p className="field-hint" id="name-hint">English letters, up to 12 characters.</p></div>
            <div className="field number-field"><label htmlFor="number">Your number <span className="required">*</span></label><div className="number-input"><span aria-hidden="true">#</span><input id="number" name="number" inputMode="numeric" value={kit.number} onChange={e => update("number", e.target.value.replace(/\D/g, "").slice(0, 2))} maxLength={2} placeholder="10" required pattern="[0-9]{1,2}" aria-describedby="number-hint"/></div><p className="field-hint" id="number-hint">Pick any number from 0–99.</p></div>
            <fieldset className="size-field"><legend>Choose your size <span className="required">*</span></legend><button className="size-guide-link" type="button" onClick={() => setModal("size")}><Ruler size={14}/>Size guide</button><div className="size-options">{SIZES.map(size => <label className={`size-option ${kit.size === size.label ? "selected" : ""}`} key={size.label}><input type="radio" name="size" value={size.label} checked={kit.size === size.label} onChange={() => update("size", size.label)}/><span>{size.label}</span></label>)}</div><div className="measurement"><Ruler size={15}/><span>Chest <b>{selected.chest}″</b></span><span className="measurement-divider"/><span>Length <b>{selected.length}″</b></span></div></fieldset>
            <div className="field phone-field"><label htmlFor="phone">Phone number <span className="required">*</span></label><div className="phone-input"><span className="country-code"><span className="bd-flag" aria-label="Bangladesh"/> BD</span><input id="phone" name="phone" type="tel" autoComplete="tel-national" inputMode="tel" value={kit.phone} onChange={e => { e.target.setCustomValidity(""); update("phone", e.target.value.replace(/[^\d+ ()-]/g, "")); }} placeholder="01712 345678" maxLength={20} required aria-describedby="phone-hint"/></div><p className="field-hint" id="phone-hint">Use your Bangladesh mobile number.</p></div>
            <label className="confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/><span>I’ve double-checked my name, number & size.</span></label>
            <button type="submit" className="primary-button" disabled={submitting}><CheckCheck size={19}/>{submitting ? "Submitting…" : "Submit my jersey"}</button></fieldset>{submissionError && <p className="submission-error" role="alert">{submissionError}</p>}
            <p className="privacy-note"><LockKeyhole size={12}/> Your details are sent privately to Turf Titans.</p>
          </form>
        </div>

        <div className="preview-panel">
          <div className="preview-top"><span className="live-label"><span/>LIVE PREVIEW</span></div>
          <div className="jersey-stage">
            <div className="jersey-product"><img src="/images/jersey-back.png" alt="Back of the navy Turf Titans home jersey with white shoulder stripes" className="jersey-image" fetchPriority="high"/><div className="jersey-print" aria-label={`Jersey preview: ${previewName}, number ${previewNumber}`}><span className={`printed-name ${nameWidth}`}>{previewName}</span><span className="printed-number">{previewNumber}</span></div></div>
            <span className="jersey-shadow" aria-hidden="true"/>
          </div>
          <div className="preview-bottom"><div className="preview-actions"><span className="back-label">Back view</span><button className="download-button" onClick={downloadPreview} disabled={downloading}><Download size={16}/>{downloading ? "Preparing…" : "Download preview"}</button></div><button className="size-chart-trigger" aria-label="Open size chart" onClick={() => setModal("size")}><img src="/images/size-chart-reference.png" alt="Adult jersey size chart"/><span>Size chart · click to enlarge</span></button></div>
        </div>
      </section>

    </main>

    <dialog ref={dialog} className={`modal ${modal === "size" ? "size-modal" : ""}`} onCancel={() => setModal(null)} onClose={() => setModal(null)} onClick={e => { if (e.target === e.currentTarget) setModal(null); }} aria-labelledby="modal-title">
      <button className="close-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={22}/></button>
      {modal === "size" && <><h2 id="modal-title">Size guide</h2><p className="chart-description">Adult jersey measurements in inches.</p><img className="size-chart-image" src="/images/size-chart-reference.png" alt="Adult jersey size chart. XS: chest 36 inches, length 25 inches. S: 38 and 26. M: 40 and 27. L: 42 and 28. XL: 44 and 29. 2XL: 46 and 30. 3XL: 48 and 31."/></>}
      {(modal === "saved" || modal === "success") && <>{saved ? <><div className="success-icon"><CheckCheck size={28}/></div><div className="modal-eyebrow">{modal === "success" ? "LOOKING LIKE A TITAN" : "YOUR MATCHDAY IDENTITY"}</div><h2 id="modal-title">{modal === "success" ? "Jersey submitted." : "Your saved jersey."}</h2><p className="modal-description">{saved.submissionId ? "Your details have been submitted to Turf Titans. You can download a copy for your records." : "These details are saved on this device. Submit the form to send them to Turf Titans."}</p><div className="saved-kit-card"><ClubLogo small/><div><strong>{saved.name}</strong><span>TURF TITANS · HOME KIT</span></div><b>{saved.number}</b></div><dl className="saved-details"><div><dt>Size</dt><dd>{saved.size}</dd></div><div><dt>Chest / Length</dt><dd>{SIZES.find(s => s.label === saved.size)?.chest}″ / {SIZES.find(s => s.label === saved.size)?.length}″</dd></div><div><dt>Phone</dt><dd>{saved.phone}</dd></div></dl><button className="primary-button" onClick={downloadCSV}><Download size={18}/>Download details for Excel</button><button className="secondary-button" onClick={() => { setKit({ name: saved.name, number: saved.number, size: saved.size, phone: saved.phone }); setModal(null); setConfirmed(false); }}>Edit my jersey</button><button className="remove-saved-button" onClick={removeSavedKit}>Remove saved details from this device</button><p className="privacy-note"><LockKeyhole size={12}/> {saved.submissionId ? "Your submission stays with the club if you remove this device copy." : "No details have been sent to the club yet."}</p></> : <><div className="empty-icon"><Shirt size={34}/></div><h2 id="modal-title">Your jersey awaits.</h2><p className="modal-description">Add your name, choose your number and find your fit. Submit your jersey to send your details to the club.</p><button className="primary-button" onClick={() => setModal(null)}>Make it mine</button></>}</>}
    </dialog>
    <div className="toast-region" aria-live="polite" role="status">{notice && <div className="toast"><Info size={18}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16}/></button></div>}</div>
  </>;
}
