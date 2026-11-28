"use client";

import { useEffect, useRef, useState } from "react";
import { submitJersey, type JerseyDetails } from "../lib/submit-jersey";
import { CheckCheck, Download, Info, LockKeyhole, Ruler, X } from "lucide-react";


//zixing: size list
const SIZES = [
  { label: "XS", chest: 36, length: 25 },
  { label: "S", chest: 38, length: 26 },
  { label: "M", chest: 40, length: 27 },
  { label: "L", chest: 42, length: 28 },
  { label: "XL", chest: 44, length: 29 },
  { label: "2XL", chest: 46, length: 30 },
  { label: "3XL", chest: 48, length: 31 },
] as const;
type Kit = Omit<JerseyDetails, "paymentStatus"> & { paymentStatus: "" | JerseyDetails["paymentStatus"] };
type Modal = "size" | "success" | null;
const INITIAL: Kit = { name: "", number: "10", size: "M", phone: "", sleeve: "half", paymentStatus: "" };

function ClubLogo() {
  return <span className="club-logo" aria-hidden="true"><img src="/images/club-logo.png" alt=""/></span>;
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
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [website, setWebsite] = useState("");
  const [wasUpdated, setWasUpdated] = useState(false);
  const submissionInFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = SIZES.find(s => s.label === kit.size) ?? SIZES[2];
  const previewName = kit.name.trim().toUpperCase() || "Name";
  const previewNumber = kit.number || "00";
  const nameWidth = previewName.length > 9 ? "long" : "";

  useEffect(() => {
    // Remove records from earlier app versions; never restore or save inputs.
    try {
      for (const key of ["turf-titans-jersey-v1", "tyrd-titans-kit-v1", "turf-titans-pending-submission-v1"]) {
        localStorage.removeItem(key);
      }
    } catch { /* The form also works when browser storage is disabled. */ }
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

  function update<Field extends keyof Kit>(field: Field, value: Kit[Field]) {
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
    if (!kit.paymentStatus) {
      setSubmissionError("Please select whether you have paid.");
      return;
    }
    const details: JerseyDetails = { ...kit, name: previewName, phone: normalizedPhone, paymentStatus: kit.paymentStatus };
    submissionInFlight.current = true;
    setSubmitting(true);
    setSubmissionError("");
    try {
      const result = await submitJersey(details, website);
      setWasUpdated(result.updated);
      setKit({ ...INITIAL });
      setConfirmed(false);
      setWebsite("");
      setModal("success");
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Could not submit your jersey. Please try again.");
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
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
    </header>

    <main>
      <section className="customizer" aria-label="Personalise your jersey">
        <div className="form-panel">
          <div className="panel-heading"><h1>Your jersey</h1></div>
          <form onSubmit={saveKit} aria-busy={submitting} autoComplete="off"><fieldset className="form-controls" disabled={submitting}><div className="form-trap" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)}/></div>
            <div className="field"><label htmlFor="name">Name on jersey <span className="required">*</span></label><div className="input-wrap"><input id="name" name="name" autoComplete="off" value={kit.name} onChange={e => update("name", e.target.value.toUpperCase().replace(/[^A-Z .'-]/g, ""))} maxLength={12} placeholder="Name" required pattern=".*[A-Za-z].*" title="Enter a name using English letters." aria-describedby="name-hint"/><span className="character-count">{kit.name.length}/12</span></div><p className="field-hint" id="name-hint">English letters, up to 12 characters.</p></div>
            <div className="field number-field"><label htmlFor="number">Your number <span className="required">*</span></label><div className="number-input"><span aria-hidden="true">#</span><input id="number" name="number" inputMode="numeric" value={kit.number} onChange={e => update("number", e.target.value.replace(/\D/g, "").slice(0, 2))} maxLength={2} placeholder="10" required pattern="[0-9]{1,2}" aria-describedby="number-hint"/></div><p className="field-hint" id="number-hint">Pick any number from 0–99.</p></div>
            <fieldset className="size-field"><legend>Choose your size <span className="required">*</span></legend><button className="size-guide-link" type="button" onClick={() => setModal("size")}><Ruler size={14}/>Size guide</button><div className="size-options">{SIZES.map(size => <label className={`size-option ${kit.size === size.label ? "selected" : ""}`} key={size.label}><input type="radio" name="size" value={size.label} checked={kit.size === size.label} onChange={() => update("size", size.label)}/><span>{size.label}</span></label>)}</div><div className="measurement"><Ruler size={15}/><span>Chest <b>{selected.chest}″</b></span><span className="measurement-divider"/><span>Length <b>{selected.length}″</b></span></div></fieldset>
            <fieldset className="choice-field"><legend>Sleeve type <span className="required">*</span></legend><div className="choice-options">{([{ value: "half", label: "Half sleeve", detail: "Standard" }, { value: "full", label: "Full sleeve", detail: "+৳50 extra" }] as const).map(option => <label className={`choice-option ${kit.sleeve === option.value ? "is-selected" : ""}`} key={option.value}><input type="radio" name="sleeve" value={option.value} checked={kit.sleeve === option.value} onChange={() => update("sleeve", option.value)} required/><span><strong>{option.label}</strong><small>{option.detail}</small></span></label>)}</div>{kit.sleeve === "full" && <p className="field-hint sleeve-charge">৳50 will be added for full sleeves.</p>}</fieldset>
            <div className="field phone-field"><label htmlFor="phone">Phone number <span className="required">*</span></label><div className="phone-input"><span className="country-code"><span className="bd-flag" aria-label="Bangladesh"/> BD</span><input id="phone" name="phone" type="tel" autoComplete="off" inputMode="tel" value={kit.phone} onChange={e => { e.target.setCustomValidity(""); update("phone", e.target.value.replace(/[^\d+ ()-]/g, "")); }} placeholder="01712 345678" maxLength={20} required aria-describedby="phone-hint"/></div><p className="field-hint" id="phone-hint">Already submitted? The same phone number updates only sleeve &amp; payment, without adding another row.</p></div>
            <fieldset className="choice-field"><legend>Have you paid? <span className="required">*</span></legend><div className="choice-options">{([{ value: "paid", label: "Yes, paid" }, { value: "unpaid", label: "Not yet" }] as const).map(option => <label className={`choice-option ${kit.paymentStatus === option.value ? "is-selected" : ""}`} key={option.value}><input type="radio" name="paymentStatus" value={option.value} checked={kit.paymentStatus === option.value} onChange={() => update("paymentStatus", option.value)} required/><span><strong>{option.label}</strong></span></label>)}</div></fieldset>
            <label className="confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/><span>I’ve checked my jersey details & payment status.</span></label>
            <button type="submit" className="primary-button" disabled={submitting}><CheckCheck size={19}/>{submitting ? "Saving…" : "Submit my jersey"}</button></fieldset>{submissionError && <p className="submission-error" role="alert">{submissionError}</p>}
            <p className="privacy-note"><LockKeyhole size={12}/> Your details are sent privately to Turf Titans.</p>
          </form>
        </div>

        <div className="preview-panel">
          <div className="preview-top"><span className="live-label"><span/>LIVE PREVIEW</span></div>
          <div className="jersey-stage">
            <div className="jersey-product"><img src="/images/jersey-back.png" alt="Back of the navy Turf Titans home jersey with white shoulder stripes" className="jersey-image" fetchPriority="high"/><div className="jersey-print" aria-label={`Jersey preview: ${previewName}, number ${previewNumber}`}><span className={`printed-name ${nameWidth}`}>{previewName}</span><span className="printed-number">{previewNumber}</span></div></div>
            <span className="jersey-shadow" aria-hidden="true"/>
          </div>
          <div className="preview-bottom"><div className="preview-actions"><span className="back-label">{kit.sleeve === "full" ? "Half-sleeve design preview" : "Back view"}</span><button className="download-button" onClick={downloadPreview} disabled={downloading}><Download size={16}/>{downloading ? "Preparing…" : "Download preview"}</button></div><button className="size-chart-trigger" aria-label="Open size chart" onClick={() => setModal("size")}><img src="/images/size-chart-reference.png" alt="Adult jersey size chart"/><span>Size chart · click to enlarge</span></button></div>
        </div>
      </section>

    </main>

    <dialog ref={dialog} className={`modal ${modal === "size" ? "size-modal" : ""}`} onCancel={() => setModal(null)} onClose={() => setModal(null)} onClick={e => { if (e.target === e.currentTarget) setModal(null); }} aria-labelledby="modal-title">
      <button className="close-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={22}/></button>
      {modal === "size" && <><h2 id="modal-title">Size guide</h2><p className="chart-description">Adult jersey measurements in inches.</p><img className="size-chart-image" src="/images/size-chart-reference.png" alt="Adult jersey size chart. XS: chest 36 inches, length 25 inches. S: 38 and 26. M: 40 and 27. L: 42 and 28. XL: 44 and 29. 2XL: 46 and 30. 3XL: 48 and 31."/></>}
      {modal === "success" && <><div className="success-icon"><CheckCheck size={28}/></div><h2 id="modal-title">{wasUpdated ? "Details updated." : "Jersey submitted."}</h2><p className="modal-description">{wasUpdated ? "Sleeve and payment status have been saved to your existing jersey. No duplicate was added." : "Your details have been sent to Turf Titans."}</p><button className="primary-button" onClick={() => setModal(null)}>Done</button></>}

    </dialog>
    <div className="toast-region" aria-live="polite" role="status">{notice && <div className="toast"><Info size={18}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16}/></button></div>}</div>
  </>;
}
