const fileInput = document.querySelector("#fileInput");
const dropZone = document.querySelector("#dropZone");
const editor = document.querySelector("#editor");
const previewCanvas = document.querySelector("#previewCanvas");
const widthInput = document.querySelector("#widthInput");
const heightInput = document.querySelector("#heightInput");
const lockRatioInput = document.querySelector("#lockRatioInput");
const formatInput = document.querySelector("#formatInput");
const qualityInput = document.querySelector("#qualityInput");
const qualityValue = document.querySelector("#qualityValue");
const qualityControl = document.querySelector("#qualityControl");
const originalMeta = document.querySelector("#originalMeta");
const resultMeta = document.querySelector("#resultMeta");
const downloadButton = document.querySelector("#downloadButton");
const resetButton = document.querySelector("#resetButton");

const canvasContext = previewCanvas.getContext("2d", { alpha: false });

let sourceBitmap = null;
let sourceFile = null;
let aspectRatio = 1;
let renderTimer = 0;

function decodeImageWithElement(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image decode failed"));
    };

    image.src = url;
  });
}

async function decodeImage(file) {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      return decodeImageWithElement(file);
    }
  }

  return decodeImageWithElement(file);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "-";
  const units = ["B", "KB", "MB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function extensionFor(type) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

function cleanFilename(name, type) {
  const base = name.replace(/\.[^.]+$/, "") || "resized-image";
  return `${base}-${widthInput.value}x${heightInput.value}.${extensionFor(type)}`;
}

function setDimensions(width, height) {
  widthInput.value = Math.max(1, Math.round(width));
  heightInput.value = Math.max(1, Math.round(height));
  scheduleRender();
}

function syncHeightFromWidth() {
  if (!sourceBitmap || !lockRatioInput.checked) return;
  heightInput.value = Math.max(1, Math.round(Number(widthInput.value) / aspectRatio));
}

function syncWidthFromHeight() {
  if (!sourceBitmap || !lockRatioInput.checked) return;
  widthInput.value = Math.max(1, Math.round(Number(heightInput.value) * aspectRatio));
}

function renderPreview() {
  if (!sourceBitmap) return;

  const width = Math.max(1, Math.round(Number(widthInput.value) || sourceBitmap.width));
  const height = Math.max(1, Math.round(Number(heightInput.value) || sourceBitmap.height));

  previewCanvas.width = width;
  previewCanvas.height = height;
  canvasContext.fillStyle = "#ffffff";
  canvasContext.fillRect(0, 0, width, height);
  canvasContext.imageSmoothingEnabled = true;
  canvasContext.imageSmoothingQuality = "high";
  canvasContext.drawImage(sourceBitmap, 0, 0, width, height);

  const type = formatInput.value;
  const quality = Number(qualityInput.value) / 100;
  previewCanvas.toBlob(
    (blob) => {
      resultMeta.textContent = blob
        ? `出力: ${width} x ${height}px / 約${formatBytes(blob.size)}`
        : `出力: ${width} x ${height}px`;
    },
    type,
    quality,
  );
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = window.setTimeout(renderPreview, 120);
}

async function loadImage(file) {
  if (!file || !file.type.startsWith("image/")) return;

  sourceBitmap?.close?.();
  sourceFile = file;
  sourceBitmap = await decodeImage(file);
  aspectRatio = sourceBitmap.width / sourceBitmap.height;

  originalMeta.textContent = `元画像: ${sourceBitmap.width} x ${sourceBitmap.height}px / ${formatBytes(file.size)}`;
  dropZone.hidden = true;
  editor.hidden = false;
  resetButton.disabled = false;

  formatInput.value = file.type === "image/png" ? "image/png" : "image/jpeg";
  setDimensions(sourceBitmap.width, sourceBitmap.height);
  updateQualityVisibility();
}

function updateQualityVisibility() {
  const supportsQuality = formatInput.value !== "image/png";
  qualityControl.hidden = !supportsQuality;
  qualityValue.textContent = `${qualityInput.value}%`;
}

function downloadImage() {
  if (!sourceBitmap || !sourceFile) return;

  const type = formatInput.value;
  const quality = Number(qualityInput.value) / 100;
  previewCanvas.toBlob(
    (blob) => {
      if (!blob) return;

      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = cleanFilename(sourceFile.name, type);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    },
    type,
    quality,
  );
}

function resetApp() {
  sourceBitmap?.close?.();
  sourceBitmap = null;
  sourceFile = null;
  fileInput.value = "";
  editor.hidden = true;
  dropZone.hidden = false;
  resetButton.disabled = true;
  originalMeta.textContent = "元画像: -";
  resultMeta.textContent = "出力: -";
  canvasContext.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
}

fileInput.addEventListener("change", (event) => {
  loadImage(event.target.files[0]).catch(() => {
    alert("画像を読み込めませんでした。別の画像で試してください。");
  });
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("is-dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  loadImage(event.dataTransfer.files[0]).catch(() => {
    alert("画像を読み込めませんでした。別の画像で試してください。");
  });
});

widthInput.addEventListener("input", () => {
  syncHeightFromWidth();
  scheduleRender();
});

heightInput.addEventListener("input", () => {
  syncWidthFromHeight();
  scheduleRender();
});

document.querySelectorAll("[data-scale]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!sourceBitmap) return;
    const scale = Number(button.dataset.scale);
    setDimensions(sourceBitmap.width * scale, sourceBitmap.height * scale);
  });
});

formatInput.addEventListener("change", () => {
  updateQualityVisibility();
  scheduleRender();
});

qualityInput.addEventListener("input", () => {
  updateQualityVisibility();
  scheduleRender();
});

downloadButton.addEventListener("click", downloadImage);
resetButton.addEventListener("click", resetApp);
