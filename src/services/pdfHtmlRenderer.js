/**
 * pdfHtmlRenderer.js
 * Shared helper for converting branded full-page HTML documents into A4 PDF Blobs/Base64
 * using html2pdf.js, and opening authenticated /api/files/drive/:id documents in-browser.
 */

import api from "./api";

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || "");
      resolve(res.replace(/^data:[^;]+;base64,/, ""));
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function renderHtmlToPdfBlob(fullHtml, filename = "document.pdf", rootClassName = "pdf-render-root") {
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(fullHtml, "text/html");
  const styleTags = Array.from(parsedDoc.querySelectorAll("style"))
    .map((s) => s.outerHTML)
    .join("\n");
  const bodyHtml = parsedDoc.body ? parsedDoc.body.innerHTML : fullHtml;

  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "0";
  wrapper.style.top = "0";
  wrapper.style.width = "760px";
  wrapper.style.background = "#FFFFFF";
  wrapper.style.color = "#1E293B";
  wrapper.style.zIndex = "-9999";
  wrapper.style.pointerEvents = "none";
  wrapper.innerHTML = `${styleTags}<div class="${rootClassName}" style="width:760px;background:#FFFFFF;">${bodyHtml}</div>`;
  document.body.appendChild(wrapper);

  try {
    const blobToDataUrl = (blob) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

    const imgs = Array.from(wrapper.querySelectorAll("img"));
    await Promise.all(
      imgs.map(async (img) => {
        const rawSrc = img.getAttribute("src") || img.src || "";
        if (!rawSrc) return;

        // Convert authenticated /api/files/drive/:id or remote/local URLs into inline data URLs
        if (!rawSrc.startsWith("data:")) {
          const driveMatch = rawSrc.match(/\/api\/files\/drive\/([a-zA-Z0-9_-]+)/);
          if (driveMatch?.[1]) {
            try {
              const res = await api.get(`/files/drive/${driveMatch[1]}`, {
                responseType: "blob",
                timeout: 30000,
              });
              const dataUrl = await blobToDataUrl(res.data);
              if (dataUrl) img.src = dataUrl;
            } catch {
              // Keep original src as fallback
            }
          } else {
            try {
              const resp = await fetch(rawSrc, { mode: "cors" });
              if (resp.ok) {
                const blob = await resp.blob();
                const dataUrl = await blobToDataUrl(blob);
                if (dataUrl) img.src = dataUrl;
              }
            } catch {
              img.crossOrigin = "anonymous";
            }
          }
        }

        if (img.complete && img.naturalWidth > 0) return;
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 15000);
          img.onload = () => {
            clearTimeout(timer);
            resolve();
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      })
    );

    const mod = await import("html2pdf.js");
    const html2pdf = mod.default || mod;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const targetEl = wrapper.querySelector(`.${rootClassName}`) || wrapper;
    const opt = {
      margin: [10, 10, 10, 10],
      filename,
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#FFFFFF",
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794,
        logging: false,
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"] },
    };

    const blob = await html2pdf().set(opt).from(targetEl).outputPdf("blob");
    const base64 = await blobToBase64(blob);
    return { blob, base64, filename };
  } finally {
    if (wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
}

export async function openDriveFileAuthenticated({ url, driveFileId, fileName = "document.pdf" }) {
  const extractedId =
    driveFileId ||
    (typeof url === "string" && url.match(/\/api\/files\/drive\/([a-zA-Z0-9_-]+)/)?.[1]) ||
    (typeof url === "string" && url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1]) ||
    "";

  if (extractedId) {
    try {
      const res = await api.get(`/files/drive/${extractedId}`, {
        responseType: "blob",
        timeout: 120000,
      });
      const blobUrl = URL.createObjectURL(res.data);
      const win = window.open(blobUrl, "_blank");
      if (!win) {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = fileName;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      return true;
    } catch {
      if (url && (url.startsWith("http://") || url.startsWith("https://"))) {
        window.open(url, "_blank", "noopener,noreferrer");
        return true;
      }
      throw new Error("Unable to preview Drive file.");
    }
  }

  if (url) {
    const base = (api?.defaults?.baseURL || "").replace(/\/api\/?$/, "");
    const resolved = url.startsWith("http") ? url : `${base}/${url.replace(/^\/+/, "")}`;
    window.open(resolved, "_blank", "noopener,noreferrer");
    return true;
  }
  return false;
}
