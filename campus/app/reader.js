/* Photo or PDF -> text, on the phone itself. A PDF gives its own text; a photo, or a scanned PDF, is read with Tesseract.
   The libraries (campus/app/read/) are loaded only when a file is chosen. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const base = () => new URL("read/", document.baseURI).href;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("offline")); }; document.head.append(s); });
  const MAX_PAGES = 12;

  // The words of a PDF page put back into lines: same height on the page = same line.
  A.pdfLines = (items) => {
    const rows = [];
    for (const i of items) {
      if (!i.str.trim()) continue;
      const x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[3]) || 10, r = rows.find((v) => Math.abs(v.y - y) < h * 0.4);
      if (r) r.parts.push([x, i.str, i.width]); else rows.push({ y, parts: [[x, i.str, i.width]] });
    }
    return rows.sort((a, b) => b.y - a.y).map((r) => r.parts.sort((a, b) => a[0] - b[0]).reduce((s, [x, t, w]) => { const gap = x - s.end; return { t: s.t + (s.t && gap > 1 && !/\s$/.test(s.t) && !/^\s/.test(t) ? " " : "") + t, end: x + w }; }, { t: "", end: -1e9 }).t).join("\n");
  };
  // Photographed text -> lines without the specks at the page edge and the "No. of lectures" column. Columns stand far apart.
  A.photoText = (t) => String(t).split("\n").map((line) => {
    const parts = line.split(/\s{5,}/).map((x) => x.trim()).filter(Boolean), main = parts.findIndex((x) => /[A-Za-z]{4}/.test(x) && x.replace(/[^A-Za-z]/g, "").length > 5);
    if (main < 0) return /^\W*(?:unit|module)\b/i.test(line) ? line.trim() : "";
    const num = parts.slice(0, main).map((x) => (x.match(/^\W*(\d{1,2})\W*$/) || [])[1]).filter(Boolean).pop(), rest = parts.slice(main).filter((x, i) => !i || x.replace(/[^A-Za-z]/g, "").length > 5);
    const text = rest.join(" ").replace(/^(?:[^A-Za-z0-9(]+|[A-Za-z]?['’|\]](?=\d))+/, "").replace(/^(\d{1,2})\s*[_|\].)-]+\s+/, "$1 ").replace(/(?:\s+[|_\[\]=]+)+\s*$/, "");
    return num && !/^\d/.test(text) ? num + " " + text : text;
  }).filter(Boolean).join("\n");
  // The ruled lines of a table are read as letters. A dark run far longer than any stroke of a letter is a line: whiten it.
  const unrule = (d, w, h) => {
    const dark = new Uint8Array(w * h), kill = new Uint8Array(w * h), long = Math.round(w / 34);
    for (let i = 0; i < dark.length; i++) dark[i] = d[i * 4] < 150 ? 1 : 0;
    const scan = (n, m, at) => { for (let a = 0; a < n; a++) for (let b = 0, from = -1; b <= m; b++) { const on = b < m && dark[at(a, b)]; if (on && from < 0) from = b; else if (!on && from >= 0) { if (b - from > long) for (let k = from; k < b; k++) kill[at(a, k)] = 1; from = -1; } } };
    scan(w, h, (x, y) => y * w + x); scan(h, w, (y, x) => y * w + x);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (kill[y * w + x]) for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const q = (y + j) * w + x + i; if (y + j >= 0 && y + j < h && x + i >= 0 && x + i < w) d[q * 4] = d[q * 4 + 1] = d[q * 4 + 2] = 255; }
  };
  // Phone photos have shadows: divide by the brightness around each spot, so paper becomes white everywhere.
  const flatten = (src, w, h) => {
    const k = Math.min(3, Math.max(Math.min(1, 2600 / Math.max(w, h)), 1700 / Math.max(w, h))), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height);
    const s = document.createElement("canvas"); s.width = Math.max(8, Math.round(c.width / 40)); s.height = Math.max(8, Math.round(c.height / 40));
    const sg = s.getContext("2d"); sg.imageSmoothingQuality = "high"; sg.drawImage(c, 0, 0, s.width, s.height);
    const b = document.createElement("canvas"); b.width = c.width; b.height = c.height; const bg = b.getContext("2d", { willReadFrequently: true }); bg.imageSmoothingQuality = "high"; bg.drawImage(s, 0, 0, c.width, c.height);
    const p = g.getImageData(0, 0, c.width, c.height), q = bg.getImageData(0, 0, c.width, c.height).data, d = p.data;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, m = q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11, r = Math.max(0, Math.min(255, ((v / Math.max(30, m)) - 0.45) * 480)); d[i] = d[i + 1] = d[i + 2] = r; }
    unrule(d, c.width, c.height);
    g.putImageData(p, 0, 0); return c;
  };
  async function ocr(state, canvas, say) {
    if (!state.worker) {
      if (!window.Tesseract) await script(base() + "tesseract.min.js");
      state.worker = await window.Tesseract.createWorker("eng", 1, { workerPath: base() + "worker.min.js", corePath: base(), langPath: base().replace(/\/$/, ""), workerBlobURL: false, gzip: true, logger: (m) => state.say && state.say(m.status === "recognizing text" ? m.progress : 0) });
      await state.worker.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
    }
    state.say = say;
    return A.photoText((await state.worker.recognize(canvas, { rotateAuto: true })).data.text);
  }
  // A student card: read here, on the phone, in up to three ways until number, name and university are found. Gives back what was found, never the picture.
  A.readCard = async (file, num, name, say) => {
    const img = await loadImage(file), w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, state = {}; let text = "";
    const plain = () => { const k = Math.min(3, 1800 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); return c; };
    try {
      for (const [i, [make, mode]] of [[plain, "11"], [() => flatten(img, w, h), "6"], [() => flatten(img, w, h), "11"]].entries()) {
        const c = make(); if (!state.worker) await ocr(state, Object.assign(document.createElement("canvas"), { width: 40, height: 40 }), () => {}).catch(() => {});
        state.say = (p) => say((i + p) / 3); await state.worker.setParameters({ tessedit_pageseg_mode: mode });
        text += "\n" + (await state.worker.recognize(c, { rotateAuto: true })).data.text; const r = A.cardFits(text, num, name); if (r.ok) return r;
      }
      return A.cardFits(text, num, name);
    } finally { if (state.worker) await state.worker.terminate(); }
  };
  const loadImage = async (f) => { try { return await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { const i = new Image(); i.src = URL.createObjectURL(f); await i.decode(); return i; } };

  A.readFiles = async (files, say) => {
    const state = {}, out = [];
    try {
      for (const [n, f] of files.entries()) {
        const at = files.length > 1 ? ` ${n + 1} of ${files.length}` : "";
        if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
          say(`Opening the PDF${at}`, 0.05);
          const lib = await import(base() + "pdf.min.js"); lib.GlobalWorkerOptions.workerSrc = base() + "pdf.worker.min.js";
          const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
          const text = []; let scans = 0;
          for (let i = 1; i <= Math.min(doc.numPages, 200); i++) {
            const page = await doc.getPage(i), t = A.pdfLines((await page.getTextContent()).items);
            say(`Reading page ${i} of ${doc.numPages}`, i / doc.numPages);
            if (t.replace(/\s/g, "").length > 60) { text.push(t); continue; }
            if (++scans > MAX_PAGES) continue;
            const v = page.getViewport({ scale: 2.6 }), c = document.createElement("canvas"); c.width = v.width; c.height = v.height;
            await page.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
            text.push(await ocr(state, flatten(c, c.width, c.height), (p) => say(`Reading page ${i} of ${doc.numPages}`, p)));
          }
          out.push(text.join("\n")); await doc.destroy();
        } else {
          say(`Reading the photo${at}`, 0.02);
          const img = await loadImage(f);
          out.push(await ocr(state, flatten(img, img.width || img.naturalWidth, img.height || img.naturalHeight), (p) => say(`Reading the photo${at}`, p)));
        }
      }
    } finally { if (state.worker) await state.worker.terminate(); }
    return out.join("\n");
  };
})();
