(() => {
  "use strict";

  const DOMAIN_META = {
    all: { label: "全部領域", cls: "" },
    ai: { label: "AI 與半導體", cls: "domain-ai" },
    tech: { label: "全球科技趨勢", cls: "domain-tech" },
    geopolitics: { label: "地緣政治", cls: "domain-geopolitics" },
    macro: { label: "總體經濟", cls: "domain-macro" },
    climate: { label: "氣候能源", cls: "domain-climate" }
  };

  const FONT_SCALES = new Set(["normal", "large", "xlarge"]);
  const FONT_SCALE_LABELS = {
    normal: "標準",
    large: "放大",
    xlarge: "特大"
  };

  const editions = Array.isArray(window.GLOBAL_BRIEF_EDITIONS)
    ? window.GLOBAL_BRIEF_EDITIONS
    : [];

  const state = {
    editionIndex: 0,
    domain: "all",
    query: ""
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    fontButtons: Array.from(document.querySelectorAll(".font-btn")),
    editionMeta: document.getElementById("editionMeta"),
    editionTabs: document.getElementById("editionTabs"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    domainFilters: document.getElementById("domainFilters"),
    statusAnnouncer: document.getElementById("statusAnnouncer"),
    editionContent: document.getElementById("editionContent"),
    emptyState: document.getElementById("emptyState"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn")
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineText(str) {
    return escapeHtml(str).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function splitSentences(text) {
    const sentences = [];
    let current = "";
    let parenDepth = 0;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      current += ch;
      if (ch === "（" || ch === "(") {
        parenDepth += 1;
      } else if ((ch === "）" || ch === ")") && parenDepth > 0) {
        parenDepth -= 1;
      } else if (parenDepth === 0 && (ch === "。" || ch === "！" || ch === "？" || ch === "；")) {
        const next = text[i + 1];
        if (next === "」" || next === "』" || next === "\"" || next === "）" || next === ")") {
          continue;
        }
        const trimmed = current.trim();
        if (trimmed) sentences.push(trimmed);
        current = "";
      }
    }

    const tail = current.trim();
    if (tail) sentences.push(tail);
    return sentences;
  }

  function splitIntoParagraphs(text, maxChars = 135) {
    const raw = String(text ?? "").trim();
    if (!raw) return [];

    const explicitBlocks = raw
      .split(/\n+/)
      .map((block) => block.trim())
      .filter(Boolean);

    const paragraphs = [];
    for (const block of explicitBlocks) {
      if (block.length <= maxChars) {
        paragraphs.push(block);
        continue;
      }

      const sentences = splitSentences(block);
      if (sentences.length <= 1) {
        paragraphs.push(block);
        continue;
      }

      let buffer = "";
      for (const sentence of sentences) {
        if (!buffer) {
          buffer = sentence;
        } else if (buffer.length + sentence.length <= maxChars) {
          buffer += sentence;
        } else {
          paragraphs.push(buffer);
          buffer = sentence;
        }
      }
      if (buffer) paragraphs.push(buffer);
    }

    return paragraphs;
  }

  function renderParagraphs(text, className = "prose-p", maxChars = 135) {
    const paragraphs = splitIntoParagraphs(text, maxChars);
    return paragraphs
      .map((p) => `<p class="${className}">${formatInlineText(p)}</p>`)
      .join("");
  }

  function renderHeroHeadline(headline) {
    const parts = String(headline ?? "")
      .split("；")
      .map((item) => item.trim())
      .filter(Boolean);

    if (parts.length <= 1) {
      return `<h2>${formatInlineText(headline)}</h2>`;
    }

    const itemsHtml = parts
      .map((part) => `<li>${formatInlineText(part)}</li>`)
      .join("");
    return `<ul class="hero-headline-list">${itemsHtml}</ul>`;
  }

  function renderThemeSummary(summary) {
    const raw = String(summary ?? "").trim();
    if (!raw) return "";

    const domainLeadPattern = /(?=(?:AI\s*與半導體端|全球科技端|地緣政治端|總經與市場端|總體經濟端|氣候與能源端|氣候能源端)[，：:])/g;
    const domainSections = raw
      .split(domainLeadPattern)
      .map((part) => part.trim())
      .filter(Boolean);

    if (domainSections.length >= 3) {
      const intro = domainSections[0];
      const hasIntroHeader = !/^(?:AI\s*與半導體端|全球科技端|地緣政治端|總經與市場端|總體經濟端|氣候與能源端|氣候能源端)/.test(intro);
      const blocks = hasIntroHeader ? domainSections.slice(1) : domainSections;

      const introHtml = hasIntroHeader
        ? `<p class="hero-intro">${formatInlineText(intro)}</p>`
        : "";
      const listHtml = blocks
        .map((section) => {
          const match = section.match(/^([^，：:]+)[，：:]([\s\S]+)$/);
          if (!match) {
            return `<li>${renderParagraphs(section, "hero-item-p", 130)}</li>`;
          }
          const [, label, body] = match;
          return `
            <li>
              <span class="hero-domain-tag">${escapeHtml(label.trim())}</span>
              <div class="hero-item-body">${renderParagraphs(body.trim(), "hero-item-p", 130)}</div>
            </li>
          `;
        })
        .join("");

      return `${introHtml}<ul class="hero-summary-list">${listHtml}</ul>`;
    }

    return `<div class="hero-note">${renderParagraphs(raw, "hero-item-p", 135)}</div>`;
  }

  function renderMetricChips(metric) {
    const parts = String(metric ?? "")
      .split("；")
      .map((item) => item.trim())
      .filter(Boolean);

    if (parts.length <= 1) {
      return `<p class="headline-metric">${formatInlineText(metric)}</p>`;
    }

    const items = parts
      .map((part) => `<li>${formatInlineText(part)}</li>`)
      .join("");
    return `<ul class="metric-list">${items}</ul>`;
  }

  function renderKeyFactItem(fact) {
    const text = String(fact ?? "").trim();
    const colonIdx = text.indexOf("：");
    if (colonIdx > 0 && colonIdx <= 48) {
      const heading = text.slice(0, colonIdx).trim();
      const body = text.slice(colonIdx + 1).trim();
      return `
        <li class="fact-item">
          <div class="fact-heading">${formatInlineText(heading)}</div>
          <div class="fact-body">${renderParagraphs(body, "prose-p", 125)}</div>
        </li>
      `;
    }
    return `<li class="fact-item"><div class="fact-body">${renderParagraphs(text, "prose-p", 125)}</div></li>`;
  }

  function safeUrl(url) {
    try {
      const parsed = new URL(String(url));
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
    } catch {}
    return "#";
  }

  function announce(message) {
    if (!el.statusAnnouncer) return;
    el.statusAnnouncer.textContent = "";
    requestAnimationFrame(() => {
      el.statusAnnouncer.textContent = message;
    });
  }

  /* Reader font scale control (stacks cleanly with OS text-scale and browser zoom) */
  function initFontScaleControls() {
    function applyScale(scale, persist = true, notify = false) {
      const valid = FONT_SCALES.has(scale) ? scale : "large";
      document.documentElement.dataset.fontScale = valid;
      for (const btn of el.fontButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.scale === valid));
      }
      if (persist) {
        try {
          localStorage.setItem("reader-font-scale", valid);
        } catch {}
      }
      if (notify) {
        announce(`字體大小已切換為${FONT_SCALE_LABELS[valid]}`);
      }
    }

    let initial = document.documentElement.dataset.fontScale || "large";
    try {
      const saved = localStorage.getItem("reader-font-scale");
      if (FONT_SCALES.has(saved)) initial = saved;
    } catch {}
    applyScale(initial, false, false);

    for (const btn of el.fontButtons) {
      btn.addEventListener("click", () => {
        applyScale(btn.dataset.scale, true, true);
      });
    }

    window.addEventListener("storage", (e) => {
      if (e.key === "reader-font-scale" && FONT_SCALES.has(e.newValue)) {
        applyScale(e.newValue, false, false);
      }
    });
  }

  /* Two-state theme toggle following Modern Web Guidance */
  function initThemeToggle() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function currentSystemScheme() {
      return media.matches ? "dark" : "light";
    }

    function currentRenderedScheme() {
      const content = meta.content;
      if (content === "dark" || content === "light") return content;
      return currentSystemScheme();
    }

    el.themeToggleBtn.addEventListener("click", () => {
      const target = currentRenderedScheme() === "dark" ? "light" : "dark";
      try {
        if (target === currentSystemScheme()) {
          localStorage.removeItem("color-scheme");
          meta.content = "light dark";
        } else {
          localStorage.setItem("color-scheme", target);
          meta.content = target;
        }
      } catch {
        meta.content = target;
      }
    });

    window.addEventListener("storage", (e) => {
      if (e.key === "color-scheme") {
        meta.content =
          e.newValue === "light" || e.newValue === "dark"
            ? e.newValue
            : "light dark";
      }
    });
  }

  function selectEdition(idx, moveFocus = false) {
    if (idx < 0 || idx >= editions.length) return;
    state.editionIndex = idx;
    renderEditionTabs(moveFocus);
    renderDomainFilters();
    renderEdition();
    const activeTab = el.editionTabs.querySelector('[aria-selected="true"]');
    if (activeTab) {
      activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function renderEditionTabs(moveFocus = false) {
    const fragment = document.createDocumentFragment();
    editions.forEach((ed, idx) => {
      const isSelected = idx === state.editionIndex;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "edition-tab";
      btn.role = "tab";
      btn.tabIndex = isSelected ? 0 : -1;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.textContent = `${ed.date} ${ed.weekday}`;
      btn.addEventListener("click", () => selectEdition(idx, false));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          selectEdition((idx + 1) % editions.length, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selectEdition((idx - 1 + editions.length) % editions.length, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          selectEdition(0, true);
        } else if (e.key === "End") {
          e.preventDefault();
          selectEdition(editions.length - 1, true);
        }
      });
      fragment.appendChild(btn);
    });
    el.editionTabs.replaceChildren(fragment);

    if (moveFocus) {
      const activeTab = el.editionTabs.querySelector('[aria-selected="true"]');
      if (activeTab) activeTab.focus();
    }
  }

  function renderDomainFilters() {
    const ed = editions[state.editionIndex];
    const counts = { all: ed ? ed.stories.length : 0 };
    if (ed) {
      for (const story of ed.stories) {
        counts[story.domain] = (counts[story.domain] || 0) + 1;
      }
    }

    const fragment = document.createDocumentFragment();
    Object.entries(DOMAIN_META).forEach(([key, meta]) => {
      const count = counts[key] || 0;
      if (key !== "all" && count === 0) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.setAttribute("aria-pressed", String(state.domain === key));
      btn.textContent = `${meta.label} (${count})`;
      btn.addEventListener("click", () => {
        state.domain = key;
        renderDomainFilters();
        renderEdition();
      });
      fragment.appendChild(btn);
    });
    el.domainFilters.replaceChildren(fragment);
  }

  function matchesFilters(story) {
    if (state.domain !== "all" && story.domain !== state.domain) return false;
    if (!state.query) return true;
    const q = state.query.toLowerCase();
    const haystack = [
      story.title,
      story.metric,
      story.lead,
      ...(story.keyFacts || []),
      story.perspectives?.industry,
      story.perspectives?.policy,
      story.perspectives?.market,
      story.longTermImpact,
      ...(story.sources || []).map((s) => s.name)
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  }

  function renderSourcesInline(sources) {
    if (!Array.isArray(sources) || sources.length === 0) return "";
    const links = sources
      .map(
        (s) =>
          `<a href="${escapeHtml(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)}</a>`
      )
      .join(" · ");
    return `<span class="inline-sources">（來源：${links}）</span>`;
  }

  function renderEdition() {
    const ed = editions[state.editionIndex];
    if (!ed) {
      el.editionMeta.textContent = "目前尚無日報資料";
      el.editionContent.replaceChildren();
      el.emptyState.hidden = false;
      return;
    }

    el.editionMeta.textContent = `共 ${editions.length} 期 · 涵蓋區間 ${ed.window}`;
    const stories = ed.stories.filter(matchesFilters);

    if (stories.length === 0) {
      el.editionContent.replaceChildren();
      el.emptyState.hidden = false;
      announce("找不到符合條件的新聞");
      return;
    }
    el.emptyState.hidden = true;

    const headlineCards = stories
      .map((s) => {
        const meta = DOMAIN_META[s.domain] || { label: s.domain, cls: "" };
        return `
          <div class="headline-card">
            <div class="headline-top">
              <span class="domain-badge ${meta.cls}">${escapeHtml(meta.label)}</span>
              <span class="rank-num">#${escapeHtml(s.rank)}</span>
            </div>
            <h3><a href="#story-${escapeHtml(s.id)}">${formatInlineText(s.title)}</a></h3>
            ${renderMetricChips(s.metric)}
          </div>
        `;
      })
      .join("");

    const overviewItems = stories
      .map((s) => {
        const meta = DOMAIN_META[s.domain] || { label: s.domain, cls: "" };
        return `
          <li class="overview-item">
            <div class="overview-item-header">
              <span class="domain-badge ${meta.cls}">${escapeHtml(meta.label)}</span>
              <a class="overview-jump" href="#story-${escapeHtml(s.id)}">查看深度分析 ↓</a>
            </div>
            <div class="overview-item-body">
              ${renderParagraphs(s.overviewBullet, "prose-p", 130)}
            </div>
            <div class="overview-sources">${renderSourcesInline(s.sources)}</div>
          </li>
        `;
      })
      .join("");

    const deepCards = stories
      .map((s) => {
        const meta = DOMAIN_META[s.domain] || { label: s.domain, cls: "" };
        const factsHtml = (s.keyFacts || [])
          .map((f) => renderKeyFactItem(f))
          .join("");
        const sourcesHtml = (s.sources || [])
          .map(
            (src) =>
              `<a class="source-pill" href="${escapeHtml(safeUrl(src.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.name)} ↗</a>`
          )
          .join("");

        return `
          <section id="story-${escapeHtml(s.id)}" class="story-card">
            <div class="story-header">
              <span class="domain-badge ${meta.cls}">${escapeHtml(meta.label)}</span>
              <span class="story-time">事件時間：${escapeHtml(s.publishedWindow)}</span>
            </div>
            <h3>${escapeHtml(s.rank)}. ${formatInlineText(s.title)}</h3>
            <div class="story-lead">${renderParagraphs(s.lead, "prose-p", 130)}</div>

            <div class="story-block">
              <h4>最新進展與關鍵數據</h4>
              <ul class="fact-list">${factsHtml}</ul>
            </div>

            <div class="story-block">
              <h4>多重視角整合</h4>
              <div class="perspectives-grid">
                <div class="perspective-box">
                  <span class="perspective-label">產業界視角</span>
                  ${renderParagraphs(s.perspectives?.industry, "prose-p", 130)}
                </div>
                <div class="perspective-box">
                  <span class="perspective-label">政策與監管面</span>
                  ${renderParagraphs(s.perspectives?.policy, "prose-p", 130)}
                </div>
                <div class="perspective-box">
                  <span class="perspective-label">市場與資本反應</span>
                  ${renderParagraphs(s.perspectives?.market, "prose-p", 130)}
                </div>
              </div>
            </div>

            <div class="story-block">
              <h4>長期重要性與連鎖反應</h4>
              <div class="impact-box">
                ${renderParagraphs(s.longTermImpact, "prose-p", 130)}
              </div>
            </div>

            <div class="sources-row">
              <span class="sources-label">資料來源：</span>
              ${sourcesHtml}
            </div>
          </section>
        `;
      })
      .join("");

    el.editionContent.innerHTML = `
      <section class="edition-hero">
        <div class="hero-kicker">
          <span>${escapeHtml(ed.date)}（${escapeHtml(ed.weekday)}）</span>
          <span>·</span>
          <span>檢索區間：${escapeHtml(ed.window)}</span>
          <span>·</span>
          <span>收錄 ${stories.length} 則重大事件</span>
        </div>
        ${renderHeroHeadline(ed.headline)}
        ${renderThemeSummary(ed.themeSummary)}
      </section>

      <section id="sec-headlines" class="brief-section">
        <h2 class="section-title">一、焦點新聞 <small>點擊標題直達深度分析</small></h2>
        <div class="headline-grid">${headlineCards}</div>
      </section>

      <section id="sec-overview" class="brief-section">
        <h2 class="section-title">二、重點概覽 <small>跨領域關鍵脈絡速讀</small></h2>
        <div class="overview-card">
          <p class="overview-theme">${formatInlineText(ed.overviewLead)}</p>
          <ul class="overview-list">${overviewItems}</ul>
        </div>
      </section>

      <section id="sec-deepdive" class="brief-section">
        <h2 class="section-title">三、深度分析 <small>產業界 × 政策面 × 市場反應 × 長期連鎖效應</small></h2>
        <div class="story-list">${deepCards}</div>
      </section>
    `;
  }

  function initSearch() {
    el.searchInput.addEventListener("input", () => {
      state.query = el.searchInput.value.trim();
      el.clearSearchBtn.hidden = state.query.length === 0;
      renderEdition();
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.query = "";
      el.clearSearchBtn.hidden = true;
      renderEdition();
      el.searchInput.focus();
    });

    el.resetFiltersBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.query = "";
      state.domain = "all";
      el.clearSearchBtn.hidden = true;
      renderDomainFilters();
      renderEdition();
    });
  }

  initFontScaleControls();
  initThemeToggle();
  initSearch();
  renderEditionTabs();
  renderDomainFilters();
  renderEdition();
})();
