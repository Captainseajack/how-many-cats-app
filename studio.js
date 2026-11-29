"use strict";

const $ = id => document.getElementById(id);
const svgNS = "http://www.w3.org/2000/svg";
const icons = {
  book: '<path d="M3 4.5c3-1 6 0 9 2 3-2 6-3 9-2v14c-3-1-6 0-9 2-3-2-6-3-9-2zM12 6.5v14"/>',
  frame: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  images: '<rect x="5" y="4" width="15" height="15" rx="2"/><path d="m6 15 4-4 3 3 3-5 4 4M2 9v10a3 3 0 0 0 3 3h10"/><circle cx="10" cy="8" r="1"/>',
  type: '<path d="M3 5h13M9.5 5v14m-3 0h6m2-8h7m-3.5 0v8"/>',
  grid: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M12 4v16M4 12h16"/>',
  width: '<path d="M3 12h18m-14-4-4 4 4 4m10-8 4 4-4 4"/>',
  height: '<path d="M12 3v18m-4-14 4-4 4 4m-8 10 4 4 4-4"/>',
  ruler: '<path d="m3 15 12-12 6 6L9 21zM13 5l3 3m-6 0 2 2m-5 1 3 3"/>',
  subject: '<path d="M9 3H5a2 2 0 0 0-2 2v4m12-6h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4m6 0h4a2 2 0 0 0 2-2v-4"/><circle cx="12" cy="12" r="3"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  download: '<path d="M12 3v13m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>'
};
const units = { ft: 0.3048, in: 0.0254, yd: 0.9144, cm: 0.01, m: 1, mm: 0.001 };
const items = {
  reference: { label: "Reference image", hint: "One picture unit on each axis.", name: "House cat", src: "assets/house-cat.png", aspect: 141 / 61, width: 2, height: 1 },
  subject: { label: "Subject image", hint: "The object you want to measure.", name: "Long-necked reptile", src: "assets/long-necked-reptile.png", aspect: 1178 / 259, width: 16, height: 3.5 }
};

function createIcon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
function installFields(kind, item) {
  const section = document.createElement("section");
  section.className = "image-section " + kind;
  const fields = ["width", "height"].map(direction =>
    '<label>' + (direction === "width" ? "Length" : "Height") +
    '<input type="number" step="any" id="' + kind + '-' + direction + '" aria-label="' + item.label + ' ' + (direction === "width" ? "length" : "height") + '" value="' + item[direction] + '" required></label>').join("");
  section.innerHTML =
    '<div class="section-heading"><span class="section-icon">' + createIcon(kind === "reference" ? "ruler" : "subject") + '</span><h2>' + item.label + '</h2></div>' +
    '<p class="section-hint">' + item.hint + '</p>' +
    '<button type="button" class="asset-button" id="' + kind + '-choose" aria-label="Replace ' + kind + ' image">' +
    '<span class="thumbnail"><img id="' + kind + '-thumb" alt="" src="' + item.src + '"></span>' +
    '<span class="asset-info"><strong id="' + kind + '-name"></strong><small>Replace image</small></span>' + createIcon("upload") + '</button>' +
    '<input type="file" accept="image/*" id="' + kind + '-file" hidden>' +
    '<div class="dimensions">' + fields + '<label>Unit<select id="' + kind + '-unit" aria-label="' + item.label + ' unit">' +
    Object.keys(units).map(unit => '<option>' + unit + '</option>').join("") + '</select></label></div>' +
    '<p class="error" id="' + kind + '-error" role="status"></p><p class="error" id="' + kind + '-file-error" role="status"></p>';
  $("image-fields").append(section);
  $(kind + "-name").textContent = item.name;
  const choose = $(kind + "-choose");
  const picker = $(kind + "-file");
  choose.onclick = () => picker.click();
  picker.onchange = () => { if (picker.files[0]) replaceImage(kind, picker.files[0]); picker.value = ""; };
  choose.ondragover = event => { event.preventDefault(); choose.classList.add("dragging"); };
  choose.ondragleave = () => choose.classList.remove("dragging");
  choose.ondrop = event => {
    event.preventDefault();
    choose.classList.remove("dragging");
    if (event.dataTransfer.files[0]) replaceImage(kind, event.dataTransfer.files[0]);
  };
  section.addEventListener("input", scheduleRender);
}

async function replaceImage(kind, file) {
  const item = items[kind];
  const request = Symbol();
  item.request = request;
  const source = URL.createObjectURL(file);
  const probe = new Image();
  probe.src = source;
  try {
    await probe.decode();
    if (!(probe.naturalWidth > 0 && probe.naturalHeight > 0)) throw Error();
    if (item.request !== request) { URL.revokeObjectURL(source); return; }
    const previous = item.src;
    item.src = source;
    item.aspect = probe.naturalWidth / probe.naturalHeight;
    item.name = file.name;
    $(kind + "-thumb").src = source;
    $(kind + "-name").textContent = file.name;
    $(kind + "-file-error").textContent = "";
    render();
    if (previous.startsWith("blob:")) URL.revokeObjectURL(previous);
  } catch {
    URL.revokeObjectURL(source);
    if (item.request === request) $(kind + "-file-error").textContent = "This image could not be opened. Try a PNG, JPEG, or WebP.";
  }
}

function dimensions(kind) {
  const values = {};
  for (const axis of ["width", "height"]) {
    const field = $(kind + "-" + axis);
    const value = field.valueAsNumber;
    const valid = Number.isFinite(value) && value > 0;
    field.setAttribute("aria-invalid", String(!valid));
    values[axis] = valid ? value : NaN;
  }
  const valid = Number.isFinite(values.width) && Number.isFinite(values.height);
  $(kind + "-error").textContent = valid ? "" : "Enter a length and height greater than zero.";
  return { ...values, unit: $(kind + "-unit").value, valid };
}
function formatNumber(value) {
  if (value !== 0 && (Math.abs(value) < 0.001 || Math.abs(value) >= 1e7)) return value.toExponential(3).replace(/\.?0+e/, "e");
  return value.toLocaleString("en-US", { maximumSignificantDigits: 6 });
}
function add(parent, tag, attrs = {}) {
  const el = document.createElementNS(svgNS, tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  parent.append(el);
  return el;
}
function line(parent, x1, y1, x2, y2, attrs = {}) {
  return add(parent, "line", { x1, y1, x2, y2, ...attrs });
}
function displayedImage(parent, id, x, y, width, height) {
  return add(parent, "use", { href: "#" + id, transform: "translate(" + x + " " + y + ") scale(" + width + " " + height + ")" });
}

// A tile is one real-world unit. Letterboxing keeps very wide or tall uploads
// recognizable. The last tile clips the same fraction of the actual picture.
function drawRuler(plot, defs, area, count, horizontal) {
  const { x, y, w, h } = area;
  const span = horizontal ? w : h;
  const step = span / count;
  const aspect = items.reference.aspect;
  const tileWidth = horizontal ? step : w;
  const tileHeight = horizontal ? h : step;
  const glyphWidth = Math.min(tileWidth * 0.96, tileHeight * aspect * 0.96);
  const glyphHeight = glyphWidth / aspect;
  const whole = Math.floor(count);
  const fraction = count - whole;
  const tickStyle = { stroke: "#57694e", "stroke-width": 1 };
  if (step < 0.75) {
    const note = add(plot, "text", { x: x + w / 2, y: y + h / 2, "text-anchor": "middle", "font-size": 11, fill: "#52614d" });
    if (!horizontal) note.setAttribute("transform", "rotate(-90 " + (x+w/2) + " " + (y+h/2) + ")");
    note.textContent = formatNumber(count) + " units · too dense to draw";
    return;
  }
  // Only visible whole tiles are repeated, so even millions of units do not
  // create millions of DOM nodes.
  if (whole > 0) {
    const id = plot.id + (horizontal ? "-x-tiles" : "-y-tiles");
    const top = horizontal ? y : y + h - whole * step;
    const pattern = add(defs, "pattern", { id, patternUnits: "userSpaceOnUse", x, y: top,
      width: tileWidth, height: tileHeight, viewBox: "0 0 " + tileWidth + " " + tileHeight });
    displayedImage(pattern, plot.id + "-reference", horizontal ? (step - glyphWidth) / 2 : w - glyphWidth,
      horizontal ? 0 : (step - glyphHeight) / 2, glyphWidth, glyphHeight);
    add(plot, "rect", { x, y: top, width: horizontal ? whole * step : w,
      height: horizontal ? h : whole * step, fill: "url(#" + id + ")" });
    const tickStride = Math.max(1, Math.ceil(4 / step));
    for (let i = tickStride; i <= whole; i += tickStride) {
      if (horizontal) line(plot, x + i * step, y - 9, x + i * step, y - 4, tickStyle);
      else line(plot, x + w + 4, y + h - i * step, x + w + 9, y + h - i * step, tickStyle);
    }
  }
  if (fraction > 1e-10) {
    const visibleWidth = horizontal ? glyphWidth * fraction : glyphWidth;
    const visibleHeight = horizontal ? glyphHeight : glyphHeight * fraction;
    const left = horizontal ? x + whole * step + (span - whole * step - visibleWidth) / 2 : x + w - glyphWidth;
    const top = horizontal ? y : y + (span - whole * step - visibleHeight) / 2;
    const fragment = add(plot, "svg", { x: left, y: top, width: visibleWidth, height: visibleHeight, overflow: "hidden" });
    displayedImage(fragment, plot.id + "-reference", 0, horizontal ? 0 : visibleHeight - glyphHeight, glyphWidth, glyphHeight);
  }
}

function drawGraph(plot, xCount, yCount, vWidth, maxHeight) {
  plot.replaceChildren();
  const ySpace = Math.min(112, vWidth * 0.155);
  const right = 14;
  const usable = vWidth - ySpace - 14 - right;
  const w = Math.min(usable, maxHeight * items.subject.aspect);
  const h = w / items.subject.aspect;
  const xSpace = Math.min(65, (w / xCount) / items.reference.aspect * 1.03);
  const preferredY = Math.min(ySpace, h / yCount * items.reference.aspect);
  const contentWidth = preferredY + 10 + w;
  const left = (vWidth - contentWidth) / 2 + preferredY + 5;
  const top = 13;
  const bottom = top + h;
  const vHeight = bottom + 12 + xSpace + 2;
  plot.setAttribute("viewBox", "0 0 " + vWidth + " " + vHeight);
  plot.style.aspectRatio = vWidth + " / " + vHeight;
  plot.setAttribute("aria-label", items.subject.name + " spans " + formatNumber(xCount) + " reference lengths and " + formatNumber(yCount) + " reference heights.");
  const defs = add(plot, "defs");
  add(defs, "image", { id: plot.id + "-reference", href: items.reference.src, width: 1, height: 1, preserveAspectRatio: "none" });
  if ($("grid").checked) {
    const lines = add(plot, "g", { stroke: "#cfd8c6", "stroke-width": 0.8, "stroke-dasharray": "3 4" });
    for (const [count, span, isX] of [[xCount, w, true], [yCount, h, false]]) {
      const step = span / count;
      const stride = Math.max(1, Math.ceil(9 / step));
      for (let i = stride; i < count; i += stride) {
        if (isX) line(lines, left + i * step, top, left + i * step, bottom);
        else line(lines, left, bottom - i * step, left + w, bottom - i * step);
      }
    }
    line(lines, left, top, left + w, top);
    line(lines, left + w, top, left + w, bottom);
  }
  add(plot, "image", { href: items.subject.src, x: left, y: top, width: w, height: h });
  const axes = add(plot, "g", { fill: "#40543d", stroke: "#40543d", "stroke-width": 1.5 });
  line(axes, left, bottom, left, top - 6);
  line(axes, left, bottom, left + w + 6, bottom);
  add(axes, "path", { d: "M" + (left-3) + " " + (top-5) + "l3 -5 3 5z", stroke: "none" });
  add(axes, "path", { d: "M" + (left+w+5) + " " + (bottom-3) + "l5 3 -5 3z", stroke: "none" });
  drawRuler(plot, defs, { x: left, y: bottom + 9, w, h: xSpace }, xCount, true);
  drawRuler(plot, defs, { x: left - preferredY - 9, y: top, w: preferredY, h }, yCount, false);
  return vHeight;
}

function render() {
  const title = $("graph-title");
  title.textContent = $("title-text").value;
  const font = { serif: "var(--serif)", sans: "var(--sans)", mono: '"IBM Plex Mono", Consolas, monospace' };
  const enabled = id => $(id).getAttribute("aria-pressed") === "true";
  Object.assign(title.style, { fontFamily: font[$("title-font").value], fontSize: $("title-size").value + "px",
    color: $("title-color").value, fontWeight: enabled("bold") ? "bold" : "normal",
    fontStyle: enabled("italic") ? "italic" : "normal", textDecoration: enabled("underline") ? "underline" : "none" });
  $("color-code").textContent = $("title-color").value.toUpperCase();
  const ref = dimensions("reference");
  const subject = dimensions("subject");
  const factor = units[subject.unit] / units[ref.unit];
  // Round away binary floating point noise at exact unit conversions.
  const ratio = axis => Number((subject[axis] / ref[axis] * factor).toPrecision(15));
  const xCount = ratio("width"), yCount = ratio("height");
  const valid = ref.valid && subject.valid && [xCount, yCount].every(n => Number.isFinite(n) && n > 0 && Number.isFinite(2048/n));
  $("capture").disabled = !valid;
  $("width-result").textContent = valid ? formatNumber(xCount) : "—";
  $("height-result").textContent = valid ? formatNumber(yCount) : "—";
  if (!valid) {
    $("plot").replaceChildren();
    $("plot").setAttribute("viewBox", "0 0 300 60");
    $("plot").style.aspectRatio = "5 / 1";
    $("plot").setAttribute("aria-label", "Graph waiting for valid dimensions.");
    const msg = add($("plot"), "text", {x: 150, y: 33, "text-anchor": "middle", fill: "#596a56", "font-size": 12});
    msg.textContent = ref.valid && subject.valid ? "These dimensions exceed the display range." : "Enter positive dimensions to draw the graph.";
    return;
  }
  const plotWidth = Math.max(260, $("plot-host").clientWidth);
  drawGraph($("plot"), xCount, yCount, plotWidth, plotWidth < 420 ? 190 : 288);
  if ($("capture-dialog").open) renderCapture(xCount, yCount);
}
let frame;
function scheduleRender() { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); }

for (const [kind, item] of Object.entries(items)) installFields(kind, item);
document.querySelectorAll("[data-icon]").forEach(node => { node.outerHTML = createIcon(node.dataset.icon); });
const tabs = [$("images-tab"), $("title-tab")];
function selectTab(selected) {
  for (const tab of tabs) {
    const active = selected === tab;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    $(tab.getAttribute("aria-controls")).hidden = !active;
  }
}
tabs.forEach((tab, index) => {
  tab.onclick = () => selectTab(tab);
  tab.onkeydown = event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = tabs[event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index];
    selectTab(next); next.focus();
  };
});
$("title-panel").addEventListener("input", scheduleRender);
for (const id of ["bold","italic","underline"]) $(id).onclick = () => {
  $(id).setAttribute("aria-pressed", String($(id).getAttribute("aria-pressed") !== "true"));
  render();
};
$("grid").onchange = render;
$("guide-open").onclick = () => $("guide").showModal();
$("guide-close").onclick = () => $("guide").close();
new ResizeObserver(scheduleRender).observe($("plot-host"));
window.addEventListener("resize", scheduleRender);
render();
