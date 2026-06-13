const formatter = new Intl.NumberFormat("en-US");

function compactNumber(value) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function renderBars(container, entries, valueKey, valueLabel) {
  const max = Math.max(...entries.map(([, value]) => value[valueKey] ?? value), 1);
  container.innerHTML = "";

  for (const [label, value] of entries) {
    const rawValue = value[valueKey] ?? value;
    const row = document.createElement("div");
    row.className = "bar-row";

    const name = document.createElement("strong");
    name.textContent = label;

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${Math.max((rawValue / max) * 100, 1)}%`;
    track.appendChild(fill);

    const number = document.createElement("span");
    number.className = "value";
    number.textContent = `${formatter.format(rawValue)} ${valueLabel}`;

    row.append(name, track, number);
    container.appendChild(row);
  }
}

function renderSamples(samples) {
  const container = document.getElementById("sample-list");
  container.innerHTML = "";

  for (const sample of samples) {
    const item = document.createElement("div");
    item.className = "sample";

    const title = document.createElement("strong");
    title.textContent = sample.path;

    const meta = document.createElement("small");
    meta.textContent = `${sample.race_date} / ${sample.json_type}`;

    const keys = document.createElement("code");
    keys.textContent = sample.top_level_keys.join(", ");

    item.append(title, meta, keys);
    container.appendChild(item);
  }
}

function renderSchemaOptions(schemas) {
  const select = document.getElementById("schema-select");
  const columns = document.getElementById("schema-columns");
  const names = Object.keys(schemas).sort();

  function renderColumns(name) {
    columns.innerHTML = "";
    for (const column of schemas[name] ?? []) {
      const token = document.createElement("span");
      token.className = "column-token";
      token.textContent = column;
      columns.appendChild(token);
    }
  }

  for (const name of names) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  }

  select.addEventListener("change", () => renderColumns(select.value));
  if (names.length) {
    select.value = names[0];
    renderColumns(names[0]);
  }
}

function wireCoverageToggle(summary) {
  const buttons = document.querySelectorAll("[data-chart]");
  const chart = document.getElementById("year-chart");

  function render(mode) {
    for (const button of buttons) {
      button.classList.toggle("active", button.dataset.chart === mode);
    }

    if (mode === "raw") {
      renderBars(chart, Object.entries(summary.raw.by_year), null, "files");
      return;
    }

    renderBars(chart, Object.entries(summary.parsed.by_year), "rows", "rows");
  }

  for (const button of buttons) {
    button.addEventListener("click", () => render(button.dataset.chart));
  }
  render("raw");
}

async function init() {
  const response = await fetch("./data/site-summary.json");
  if (!response.ok) {
    throw new Error(`Failed to load site summary: ${response.status}`);
  }
  const summary = await response.json();

  setText("raw-files", formatter.format(summary.raw.file_count));
  setText("raw-size", `${summary.raw.size_mb.toLocaleString()} MB on disk`);
  setText("parquet-files", formatter.format(summary.parsed.file_count));
  setText("parquet-size", `${summary.parsed.size_mb.toLocaleString()} MB on disk`);
  setText("parsed-rows", compactNumber(summary.parsed.row_count));
  setText("generated-at", `Generated metadata: ${new Date(summary.generated_at).toLocaleString()}`);

  wireCoverageToggle(summary);
  renderBars(
    document.getElementById("kind-chart"),
    Object.entries(summary.parsed.by_kind).sort((a, b) => b[1].rows - a[1].rows),
    "rows",
    "rows",
  );
  renderSamples(summary.raw.samples);
  renderSchemaOptions(summary.parsed.schemas);
}

init().catch((error) => {
  document.body.innerHTML = `<main class="panel"><h1>Unable to load dataset metadata</h1><p>${error.message}</p></main>`;
});
