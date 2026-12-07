"use client";

import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";

type Props = { slug: string; name: string };

const INK = "#1A1915";

/** Print-ready QR cards. Print, or save as PDF from the print sheet. */
export default function QrPrint({ slug, name }: Props) {
  const url = `https://tipachef.com/${slug}`;
  const first = name.split(" ")[0];

  function downloadPng() {
    const canvas = document.querySelector("#qr-hires canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `tipachef-${slug}-qr.png`;
    a.click();
  }

  return (
    <main className="qr-page">
      <style>{css}</style>

      <div className="qr-bar">
        <button onClick={() => window.print()}>Print</button>
        <button onClick={downloadPng}>Download PNG</button>
      </div>

      <section className="sheet">
        <p className="label">Table card</p>
        <div className="table-card">
          <p className="tc-kicker">Enjoyed your meal?</p>
          <p className="tc-name">Tip {first}</p>
          <QRCodeSVG value={url} size={220} fgColor={INK} bgColor="#FFFFFF" level="M" marginSize={0} />
          <p className="tc-url">tipachef.com/{slug}</p>
        </div>
      </section>

      <section className="sheet">
        <p className="label">Business card</p>
        <div className="biz-card">
          <QRCodeSVG value={url} size={120} fgColor={INK} bgColor="#FFFFFF" level="M" marginSize={0} />
          <div>
            <p className="bc-name">{name}</p>
            <p className="bc-url">tipachef.com/{slug}</p>
            <p className="bc-cta">Scan to tip or book</p>
          </div>
        </div>
      </section>

      <div id="qr-hires" aria-hidden className="hidden-canvas">
        <QRCodeCanvas value={url} size={1200} fgColor={INK} bgColor="#FFFFFF" level="M" marginSize={4} />
      </div>
    </main>
  );
}

const css = `
  .qr-page { min-height: 100vh; background: #F4F2EE; color: ${INK}; font-family: -apple-system, system-ui, sans-serif; padding: 24px 16px 48px; display: flex; flex-direction: column; align-items: center; gap: 28px; }
  .qr-bar { display: flex; gap: 10px; }
  .qr-bar button { font: inherit; font-size: 15px; font-weight: 600; padding: 12px 22px; border-radius: 12px; border: 1px solid #D9D5CC; background: #fff; color: ${INK}; cursor: pointer; }
  .qr-bar button:first-child { background: ${INK}; color: #fff; border-color: ${INK}; }
  .sheet { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .label { font-size: 12px; color: #8A877F; margin: 0; }
  .table-card { width: 105mm; height: 148mm; box-sizing: border-box; background: #fff; border: 1px solid #E4E0D7; border-radius: 6px; padding: 14mm 10mm; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6mm; text-align: center; }
  .tc-kicker { margin: 0; font-size: 14px; color: #6E6B63; }
  .tc-name { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.3px; }
  .tc-url { margin: 0; font-size: 13px; color: #6E6B63; }
  .biz-card { width: 85mm; height: 55mm; box-sizing: border-box; background: #fff; border: 1px solid #E4E0D7; border-radius: 4px; padding: 6mm; display: flex; align-items: center; gap: 5mm; }
  .biz-card svg { width: 32mm; height: 32mm; }
  .bc-name { margin: 0 0 2mm; font-size: 15px; font-weight: 700; }
  .bc-url { margin: 0 0 3mm; font-size: 11px; color: #6E6B63; }
  .bc-cta { margin: 0; font-size: 11px; font-weight: 600; color: #8A6A2E; }
  .hidden-canvas { position: absolute; left: -99999px; top: 0; }
  @media print {
    @page { margin: 12mm; }
    .qr-page { background: #fff; padding: 0; gap: 12mm; }
    .qr-bar, .label { display: none; }
    .table-card, .biz-card { border: 0.3mm dashed #BDB8AD; border-radius: 0; }
    .sheet { break-inside: avoid; }
  }
`;
