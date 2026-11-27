"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Download, Expand, Info, LockKeyhole, Ruler, ShieldCheck, Shirt, X } from "lucide-react";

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
type SavedKit = Kit & { savedAt: string };
type Modal = "size" | "kit" | "saved" | "success" | null;
const INITIAL: Kit = { name: "MAHADI", number: "10", size: "M", phone: "" };
const STORAGE_KEY = "tyrd-titans-kit-v1";

function Crest({ small = false }: { small?: boolean }) {
  return <svg className={small ? "crest crest-small" : "crest"} viewBox="0 0 48 56" fill="none" aria-hidden="true"><path d="M3 4h42v28c0 10-21 21-21 21S3 42 3 32V4Z" stroke="currentColor" strokeWidth="2"/><path d="m14 12 5 4 5-7 5 7 5-4-3 9H17l-3-9Zm-3 13h26v4H26v15h-4V29H11v-4Z" fill="currentColor"/></svg>;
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
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = SIZES.find(s => s.label === kit.size) ?? SIZES[2];
  const previewName = kit.name.trim().toUpperCase() || "YOUR NAME";
  const previewNumber = kit.number || "00";
  const nameWidth = previewName.length > 9 ? "long" : "";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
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
  }

  function saveKit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPhone = kit.phone.replace(/[\s()-]/g, "");
    if (!/^(?:\+?880|0)1[3-9]\d{8}$/.test(normalizedPhone)) {
      const input = document.getElementById("phone") as HTMLInputElement;
      input.setCustomValidity("Enter a valid Bangladesh mobile number, e.g. 01712345678.");
      input.reportValidity();
      return;
    }
    const record: SavedKit = { ...kit, name: previewName, phone: normalizedPhone, savedAt: new Date().toISOString() };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      setSaved(record);
      setModal("success");
    } catch {
      setNotice("Device storage is unavailable. You can still download your preview.");
    }
  }

  function downloadCSV() {
    if (!saved) return;
    const csvCell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? "'" : "") + value.replaceAll('"', '""')}"`;
    const recordSize = SIZES.find(s => s.label === saved.size)!;
    const rows = [["Club", "Jersey name", "Number", "Size", "Chest (inches)", "Length (inches)", "Phone", "Saved at"], ["Tyrd Titans", saved.name, saved.number, saved.size, String(recordSize.chest), String(recordSize.length), saved.phone, saved.savedAt]];
    downloadFile(new Blob(["\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" }), `tyrd-titans-${saved.name.toLowerCase()}-${saved.number}.csv`);
    setNotice("Your Excel-compatible CSV has been downloaded.");
  }

  function removeSavedKit() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setSaved(null);
      setModal(null);
      setNotice("Saved details removed from this device.");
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
      ctx.fillText("TYRD TITANS", 500, 80);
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
      downloadFile(blob, `tyrd-titans-${previewName.toLowerCase().replace(/\s/g, "-")}-${previewNumber}.png`);
      setNotice("Your jersey preview has been downloaded.");
    } catch { setNotice("Could not download the preview. Please try again."); }
    finally { setDownloading(false); }
  }

  return <>
    <header className="site-header">
      <a className="brand" href="#" aria-label="Tyrd Titans home"><Crest/><span>TYRD TITANS<small>ONE CLUB. ONE FAMILY.</small></span></a>
      <nav aria-label="Main navigation"><a className="nav-active" href="#kit-room">The kit room</a><button onClick={() => setModal("size")}>Size guide</button></nav>
      <button className="saved-button" onClick={() => setModal("saved")}><Shirt size={18}/><span>My jersey</span>{ready && saved && <span className="saved-dot" aria-label="Saved jersey available"/>}</button>
    </header>

    <main id="kit-room">
      <section className="intro" aria-labelledby="page-title">
        <div><div className="eyebrow"><span className="tiny-line"/> THE TYRD TITANS KIT ROOM</div><h1 id="page-title">YOUR NAME.<br className="mobile-break"/> YOUR <span>LEGACY.</span><svg className="title-spark" viewBox="0 0 40 50" fill="none" aria-hidden="true"><path d="m20 2-2 14M36 12l-11 9M37 34l-13-4" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg></h1><p>More than a jersey. A part of the team. Make it yours.</p></div>
        <div className="season-stamp"><span>THE HOME KIT</span><strong>BUILT FOR THE<br/>BEAUTIFUL GAME.</strong><span className="stamp-line"/></div>
      </section>

      <section className="customizer" aria-label="Personalise your jersey">
        <div className="form-panel">
          <div className="panel-heading"><div className="heading-icon"><Shirt size={22}/></div><div><h2>Make it your own</h2><p>Your matchday identity starts here.</p></div></div>
          <form onSubmit={saveKit}>
            <div className="field"><label htmlFor="name">Name on jersey <span className="required">*</span></label><div className="input-wrap"><input id="name" name="name" autoComplete="nickname" value={kit.name} onChange={e => update("name", e.target.value.toUpperCase().replace(/[^A-Z .'-]/g, ""))} maxLength={12} placeholder="e.g. MAHADI" required pattern=".*[A-Za-z].*" title="Enter a name using English letters." aria-describedby="name-hint"/><span className="character-count">{kit.name.length}/12</span></div><p className="field-hint" id="name-hint">Keep it iconic. English letters, up to 12 characters.</p></div>
            <div className="field number-field"><label htmlFor="number">Your number <span className="required">*</span></label><div className="number-input"><span aria-hidden="true">#</span><input id="number" name="number" inputMode="numeric" value={kit.number} onChange={e => update("number", e.target.value.replace(/\D/g, "").slice(0, 2))} maxLength={2} placeholder="10" required pattern="[0-9]{1,2}" aria-describedby="number-hint"/><span className="number-tag">MAKE IT LEGENDARY</span></div><p className="field-hint" id="number-hint">Pick any number from 0–99.</p></div>
            <fieldset className="size-field"><legend>Choose your size <span className="required">*</span></legend><button className="size-guide-link" type="button" onClick={() => setModal("size")}><Ruler size={15}/> Size guide</button><div className="size-options">{SIZES.map(size => <label className={`size-option ${kit.size === size.label ? "selected" : ""}`} key={size.label}><input type="radio" name="size" value={size.label} checked={kit.size === size.label} onChange={() => update("size", size.label)}/><span>{size.label}</span></label>)}</div><div className="measurement"><Ruler size={15}/><span>Chest <b>{selected.chest}″</b></span><span className="measurement-divider"/><span>Length <b>{selected.length}″</b></span><span className="fit-label">Regular fit</span></div></fieldset>
            <div className="field phone-field"><label htmlFor="phone">Phone number <span className="required">*</span></label><div className="phone-input"><span className="country-code"><span className="bd-flag" aria-label="Bangladesh"/> BD</span><input id="phone" name="phone" type="tel" autoComplete="tel-national" inputMode="tel" value={kit.phone} onChange={e => { e.target.setCustomValidity(""); update("phone", e.target.value.replace(/[^\d+ ()-]/g, "")); }} placeholder="01712 345678" maxLength={20} required aria-describedby="phone-hint"/></div><p className="field-hint" id="phone-hint">Use your Bangladesh mobile number.</p></div>
            <label className="confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/><span>I’ve double-checked my name, number & size.</span></label>
            <button type="submit" className="primary-button"><CheckCheck size={19}/>Save my jersey</button>
            <p className="privacy-note"><LockKeyhole size={12}/> Saved on this device. Download your details anytime.</p>
          </form>
        </div>

        <div className="preview-panel">
          <div className="preview-top"><span className="live-label"><span/>LIVE PREVIEW</span><span className="kit-label">HOME / NAVY</span></div>
          <div className="jersey-stage">
            <div className="pitch-lines" aria-hidden="true"><span/></div>
            <span className="background-word" aria-hidden="true">TITANS</span>
            <div className="jersey-product"><img src="/images/jersey-back.png" alt="Back of the navy Tyrd Titans home jersey with white shoulder stripes" className="jersey-image" fetchPriority="high"/><div className="jersey-print" aria-label={`Jersey preview: ${previewName}, number ${previewNumber}`}><span className={`printed-name ${nameWidth}`}>{previewName}</span><span className="printed-number">{previewNumber}</span></div></div>
            <span className="jersey-shadow" aria-hidden="true"/>
            <button type="button" className="expand-button" aria-label="View the full kit" onClick={() => setModal("kit")}><Expand size={19}/></button>
          </div>
          <div className="preview-bottom"><div className="view-pill"><span className="view-dot"/> BACK VIEW</div><span className="preview-note">A name the team will remember.</span></div>
          <div className="kit-summary"><div className="kit-swatch"/><div className="kit-description"><h3>The Titans Home Jersey</h3><p>Navy blue. White details. Pure team spirit.</p></div><div className="size-badge" aria-label={`Selected size ${kit.size}`}>{kit.size}</div></div>
        </div>
      </section>

      <section className="bottom-bar" aria-label="Kit information"><div className="club-message"><span className="ball-icon" aria-hidden="true">⚽</span><span>Different names. <b>Same badge.</b></span></div><div className="bottom-features"><span><ShieldCheck size={17}/> Made for our club</span><span><Ruler size={17}/> Find your perfect fit</span></div><button className="download-button" onClick={downloadPreview} disabled={downloading}><Download size={17}/>{downloading ? "Preparing…" : "Download preview"}</button></section>
      <footer><span>© {new Date().getFullYear()} Tyrd Titans</span><span>ONE TEAM. <span className="footer-dot">✦</span> ENDLESS POSSIBILITIES.</span><button onClick={() => setModal("kit")}>Meet your matchday kit <Shirt size={14}/></button></footer>
    </main>

    <dialog ref={dialog} className={`modal ${modal === "kit" ? "kit-modal" : ""}`} onCancel={() => setModal(null)} onClose={() => setModal(null)} onClick={e => { if (e.target === e.currentTarget) setModal(null); }} aria-labelledby="modal-title">
      <button className="close-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={22}/></button>
      {modal === "size" && <><div className="modal-eyebrow"><Ruler size={18}/> THE RIGHT FIT</div><h2 id="modal-title">Find your match.</h2><p className="modal-description">Adult jersey measurements, straight from your club’s size chart. All measurements are in inches.</p><table className="size-table"><thead><tr><th scope="col">Size</th><th scope="col">Chest</th><th scope="col">Length</th><th scope="col"><span className="sr-only">Select</span></th></tr></thead><tbody>{SIZES.map(s => <tr key={s.label} className={kit.size === s.label ? "active-row" : ""}><th scope="row">{s.label}</th><td>{s.chest}″</td><td>{s.length}″</td><td><button aria-label={`Select size ${s.label}`} onClick={() => { update("size", s.label); setModal(null); }}>{kit.size === s.label ? <Check size={17}/> : "Select"}</button></td></tr>)}</tbody></table><div className="measuring-tip"><Info size={19}/><p><b>Measure a jersey that fits you well.</b><br/>Chest is the full circumference. Measure the width flat and double it. For length, measure from the highest shoulder point to the hem.</p></div><details className="original-chart"><summary>View the original size chart</summary><img src="/images/size-chart-reference.png" alt="Advergo adult jersey size chart supplied by the club: XS 36 by 25 inches, S 38 by 26, M 40 by 27, L 42 by 28, XL 44 by 29, 2XL 46 by 30, 3XL 48 by 31"/></details></>}
      {modal === "kit" && <><div className="modal-eyebrow"><Shirt size={18}/> THE TITANS HOME KIT</div><h2 id="modal-title">Wear the badge.</h2><p className="modal-description">Your club’s original kit. The name and number shown here are reference examples; your personalised back preview is on the main page.</p><img className="full-kit-image" src="/images/full-kit.png" alt="Front and back Tyrd Titans kits with navy and white shorts"/><img className="reference-image" src="/images/kit-reference.png" alt="Original front and back navy Tyrd Titans jersey design"/></>}
      {(modal === "saved" || modal === "success") && <>{saved ? <><div className="success-icon"><CheckCheck size={28}/></div><div className="modal-eyebrow">{modal === "success" ? "LOOKING LIKE A TITAN" : "YOUR MATCHDAY IDENTITY"}</div><h2 id="modal-title">{modal === "success" ? "Your kit. All set." : "Your saved jersey."}</h2><p className="modal-description">Your details are saved on this device. Download the CSV to open them in Excel or share them with your club.</p><div className="saved-kit-card"><Crest small/><div><strong>{saved.name}</strong><span>TYRD TITANS · HOME KIT</span></div><b>{saved.number}</b></div><dl className="saved-details"><div><dt>Size</dt><dd>{saved.size}</dd></div><div><dt>Chest / Length</dt><dd>{SIZES.find(s => s.label === saved.size)?.chest}″ / {SIZES.find(s => s.label === saved.size)?.length}″</dd></div><div><dt>Phone</dt><dd>{saved.phone}</dd></div></dl><button className="primary-button" onClick={downloadCSV}><Download size={18}/>Download details for Excel</button><button className="secondary-button" onClick={() => { setKit({ name: saved.name, number: saved.number, size: saved.size, phone: saved.phone }); setModal(null); setConfirmed(false); }}>Edit my jersey</button><button className="remove-saved-button" onClick={removeSavedKit}>Remove saved details from this device</button><p className="privacy-note"><LockKeyhole size={12}/> No details have been sent to the club yet.</p></> : <><div className="empty-icon"><Shirt size={34}/></div><h2 id="modal-title">Your jersey awaits.</h2><p className="modal-description">Add your name, choose your number and find your fit. Save your jersey to keep your details on this device.</p><button className="primary-button" onClick={() => setModal(null)}>Make it mine</button></>}</>}
    </dialog>
    <div className="toast-region" aria-live="polite" role="status">{notice && <div className="toast"><Info size={18}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16}/></button></div>}</div>
  </>;
}
