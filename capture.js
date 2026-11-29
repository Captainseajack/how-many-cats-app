"use strict";

// Use the same coordinate system on phones and desktops. Only the display
// scale changes with the viewport; the saved dimensions come from the preset.
const frameWidth = 720;
const textMeasure = document.createElement("canvas").getContext("2d");

function wrapHeading(text, width) {
  const lines = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/u).filter(Boolean)) {
      const candidate = line ? line + " " + word : word;
      if (textMeasure.measureText(candidate).width <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      if (textMeasure.measureText(word).width <= width) continue;
      line = "";
      for (const letter of word) {
        if (line && textMeasure.measureText(line + letter).width > width) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

function fitHeading(width, maxHeight, portrait) {
  const title = $("graph-title");
  const style = getComputedStyle(title);
  let size = parseFloat(style.fontSize) * (portrait ? 1.4 : 1);
  let lines = [];
  if (title.textContent.trim()) {
    for (;;) {
      textMeasure.font = style.fontStyle + " " + style.fontWeight + " " + size + "px " + style.fontFamily;
      lines = wrapHeading(title.textContent, width);
      const height = lines.length * size * 1.16;
      if (height <= maxHeight) break;
      size *= Math.min(0.96, maxHeight / height);
    }
  }
  return { lines, size, lineHeight: size * 1.16, height: lines.length * size * 1.16, style };
}

function renderCapture(xCount, yCount) {
  const frame = $("share-frame");
  const value = $("capture-format").value;
  const tight = value === "fit";
  const [width, presetHeight] = tight ? [1600, 0] : value.split("x").map(Number);
  const presetViewHeight = frameWidth * presetHeight / width;
  const padding = 20;
  const innerWidth = frameWidth - 2 * padding;
  const heading = fitHeading(innerWidth - 10, tight ? 520 : presetViewHeight * 0.41, presetHeight > width);
  const gap = heading.height ? 4 : 0;
  // The renderer reserves at most 92 units for arrows, ticks and the bottom ruler.
  const plotBudget = tight ? 650 : presetViewHeight - 2 * padding - heading.height - gap;
  frame.replaceChildren();
  add(frame, "rect", { width: "100%", height: "100%", fill: getComputedStyle($("paper")).backgroundColor });
  const plot = add(frame, "svg", { id: "share-plot", x: padding, width: innerWidth });
  const plotHeight = drawGraph(plot, xCount, yCount, innerWidth, Math.max(1, plotBudget - 92));
  const blockHeight = heading.height + gap + plotHeight;
  const height = tight ? Math.ceil((blockHeight + 2 * padding) * width / frameWidth) : presetHeight;
  const viewHeight = frameWidth * height / width;
  const blockTop = (viewHeight - blockHeight) / 2;
  frame.setAttribute("viewBox", "0 0 " + frameWidth + " " + viewHeight);
  frame.setAttribute("width", width);
  frame.setAttribute("height", height);
  frame.style.setProperty("--ratio", String(width / height));
  frame.setAttribute("aria-label", [heading.lines.join(" "), plot.getAttribute("aria-label")].filter(Boolean).join(". "));
  plot.setAttribute("height", plotHeight);
  plot.setAttribute("y", blockTop + heading.height + gap);
  for (const [index, content] of heading.lines.entries()) {
    const line = add(frame, "text", {
      x: frameWidth / 2, y: blockTop + index * heading.lineHeight + heading.size * 0.92,
      "text-anchor": "middle", "font-family": heading.style.fontFamily, "font-size": heading.size,
      "font-weight": heading.style.fontWeight, "font-style": heading.style.fontStyle,
      "text-decoration": heading.style.textDecorationLine, fill: heading.style.color
    });
    line.textContent = content;
  }
}

// A standalone SVG image cannot load its linked pictures during rasterization.
// Embed the original bytes, including uploaded blob URLs, in the export copy.
async function embeddedImage(url) {
  if (url.startsWith("data:")) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Image unavailable");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function savePng() {
  const button = $("save-png");
  const frame = $("share-frame").cloneNode(true);
  const width = Number(frame.getAttribute("width"));
  const height = Number(frame.getAttribute("height"));
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  $("capture-error").textContent = "";
  let svgUrl;
  try {
    const embedded = new Map();
    await Promise.all(Array.from(frame.querySelectorAll("image"), async image => {
      const href = image.getAttribute("href");
      if (!embedded.has(href)) embedded.set(href, embeddedImage(href));
      image.setAttribute("href", await embedded.get(href));
    }));
    frame.removeAttribute("style");
    const svg = new XMLSerializer().serializeToString(frame);
    svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const picture = new Image();
    picture.src = svgUrl;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.drawImage(picture, 0, 0, width, height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("PNG encoding failed");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(png);
    link.download = "how-many-cats-" + width + "x" + height + ".png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch {
    $("capture-error").textContent = "Couldn’t save the PNG. Retry, or take a screenshot of the frame.";
  } finally {
    if (svgUrl) URL.revokeObjectURL(svgUrl);
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
}

$("capture").onclick = () => {
  $("capture-error").textContent = "";
  $("capture-dialog").showModal();
  render();
};
$("capture-format").onchange = render;
$("capture-exit").onclick = () => $("capture-dialog").close();
$("capture-dialog").addEventListener("close", () => $("capture").focus());
$("save-png").onclick = savePng;
