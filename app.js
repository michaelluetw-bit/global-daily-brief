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

  const MORNING_SECTION_META = {
    all: "全部區塊",
    news: "重點新聞",
    social: "社群熱門",
    ai: "AI 重大動態",
    longform: "長文推薦",
    deepdive: "深度解析"
  };

  const editions = Array.isArray(window.GLOBAL_BRIEF_EDITIONS)
    ? window.GLOBAL_BRIEF_EDITIONS
    : [];
  const morningEditions = Array.isArray(window.MORNING_BRIEF_EDITIONS)
    ? window.MORNING_BRIEF_EDITIONS
    : [];

  function getInitialMode() {
    try {
      const param = new URLSearchParams(window.location.search).get("mode");
      if (param === "morning" || param === "deep") return param;
      const saved = localStorage.getItem("brief-mode");
      if (saved === "morning" || saved === "deep") return saved;
    } catch {}
    return morningEditions.length > 0 ? "morning" : "deep";
  }

  const state = {
    mode: getInitialMode(),
    editionIndex: 0,
    morningIndex: 0,
    domain: "all",
    morningSection: "all",
    query: ""
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    fontButtons: Array.from(document.querySelectorAll(".font-btn")),
    modeButtons: Array.from(document.querySelectorAll(".mode-tab")),
    sectionJump: document.getElementById("sectionJump"),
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

  function renderSectionJump() {
    if (!el.sectionJump) return;
    if (state.mode === "morning") {
      if (morningEditions.length === 0) {
        el.sectionJump.hidden = true;
        return;
      }
      el.sectionJump.hidden = false;
      el.sectionJump.innerHTML = `
        <a href="#sec-m-metrics">關鍵指標</a>
        <a href="#sec-m-news">重點新聞</a>
        <a href="#sec-m-social">社群熱門</a>
        <a href="#sec-m-ai">AI 重大動態</a>
        <a href="#sec-m-longform">長文推薦</a>
        <a href="#sec-m-deepdive">深度解析</a>
      `;
      return;
    }
    el.sectionJump.hidden = false;
    el.sectionJump.innerHTML = `
      <a href="#sec-headlines">一、焦點新聞</a>
      <a href="#sec-overview">二、重點概覽</a>
      <a href="#sec-deepdive">三、深度分析</a>
    `;
  }

  function applyMode(mode, persist = true, notify = false) {
    state.mode = mode === "morning" ? "morning" : "deep";
    for (const btn of el.modeButtons) {
      btn.setAttribute("aria-selected", String(btn.dataset.mode === state.mode));
    }
    if (persist) {
      try {
        localStorage.setItem("brief-mode", state.mode);
      } catch {}
    }
    renderSectionJump();
    renderEditionTabs(false);
    renderDomainFilters();
    renderCurrentView();
    if (notify) {
      announce(state.mode === "morning" ? "已切換至晨間新聞（08:00）" : "已切換至深度日報");
    }
  }

  function initModeSwitcher() {
    for (const btn of el.modeButtons) {
      btn.addEventListener("click", () => applyMode(btn.dataset.mode, true, true));
    }
    applyMode(state.mode, false, false);
  }

  function selectEdition(idx, moveFocus = false) {
    const list = state.mode === "morning" ? morningEditions : editions;
    if (idx < 0 || idx >= list.length) return;
    if (state.mode === "morning") {
      state.morningIndex = idx;
    } else {
      state.editionIndex = idx;
    }
    renderEditionTabs(moveFocus);
    renderDomainFilters();
    renderCurrentView();
    const activeTab = el.editionTabs.querySelector('[aria-selected="true"]');
    if (activeTab) {
      activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function renderEditionTabs(moveFocus = false) {
    const list = state.mode === "morning" ? morningEditions : editions;
    const activeIdx = state.mode === "morning" ? state.morningIndex : state.editionIndex;
    const fragment = document.createDocumentFragment();
    list.forEach((ed, idx) => {
      const isSelected = idx === activeIdx;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "edition-tab";
      btn.role = "tab";
      btn.tabIndex = isSelected ? 0 : -1;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.textContent =
        state.mode === "morning"
          ? ed.shortLabel || ed.date
          : `${ed.date} ${ed.weekday}`;
      btn.addEventListener("click", () => selectEdition(idx, false));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          selectEdition((idx + 1) % list.length, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selectEdition((idx - 1 + list.length) % list.length, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          selectEdition(0, true);
        } else if (e.key === "End") {
          e.preventDefault();
          selectEdition(list.length - 1, true);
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
    const fragment = document.createDocumentFragment();
    if (state.mode === "morning") {
      const ed = morningEditions[state.morningIndex];
      if (!ed) {
        el.domainFilters.replaceChildren();
        return;
      }
      const counts = {
        all:
          (ed.leadNews ? 1 : 0) +
          (ed.sideNews?.length || 0) +
          (ed.social?.length || 0) +
          (ed.ai?.length || 0) +
          (ed.longform?.length || 0) +
          (ed.deepdive?.length || 0),
        news: (ed.leadNews ? 1 : 0) + (ed.sideNews?.length || 0),
        social: ed.social?.length || 0,
        ai: ed.ai?.length || 0,
        longform: ed.longform?.length || 0,
        deepdive: ed.deepdive?.length || 0
      };
      Object.entries(MORNING_SECTION_META).forEach(([key, label]) => {
        const count = counts[key] || 0;
        if (key !== "all" && count === 0) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-btn";
        btn.setAttribute("aria-pressed", String(state.morningSection === key));
        btn.textContent = `${label} (${count})`;
        btn.addEventListener("click", () => {
          state.morningSection = key;
          renderDomainFilters();
          renderCurrentView();
        });
        fragment.appendChild(btn);
      });
      el.domainFilters.replaceChildren(fragment);
      return;
    }

    const ed = editions[state.editionIndex];
    const counts = { all: ed ? ed.stories.length : 0 };
    if (ed) {
      for (const story of ed.stories) {
        counts[story.domain] = (counts[story.domain] || 0) + 1;
      }
    }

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
        renderCurrentView();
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

  function matchesMorningQuery(item) {
    if (!state.query) return true;
    const q = state.query.toLowerCase();
    const parts = [
      item?.tag,
      item?.platform,
      item?.source,
      item?.shortTitle,
      item?.title,
      item?.subtitle,
      item?.body,
      item?.summary,
      item?.value,
      item?.background,
      item?.response,
      item?.impact,
      ...(Array.isArray(item?.stats)
        ? item.stats.map((st) =>
            typeof st === "string" ? st : `${st?.label ?? ""} ${st?.val ?? ""}`
          )
        : []),
      ...(Array.isArray(item?.sources) ? item.sources.map((s) => s?.name) : [])
    ];
    return parts.filter(Boolean).join(" ").toLowerCase().includes(q);
  }

  function renderSourcePills(sources) {
    if (!Array.isArray(sources) || sources.length === 0) return "";
    const pills = sources
      .map(
        (src) =>
          `<a class="source-pill" href="${escapeHtml(safeUrl(src.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.name)} ↗</a>`
      )
      .join("");
    return `<div class="sources-row"><span class="sources-label">來源：</span>${pills}</div>`;
  }

  function renderMorningCard(item) {
    const tag = item.tag || item.platform || item.source || "";
    const bodyText = item.body || item.summary || item.value || "";
    return `
      <article class="morning-card">
        ${tag ? `<span class="morning-tag">${escapeHtml(tag)}</span>` : ""}
        <h3>${formatInlineText(item.title)}</h3>
        <div class="morning-card-body">${renderParagraphs(bodyText, "prose-p", 130)}</div>
        ${renderSourcePills(item.sources)}
      </article>
    `;
  }

  function renderMorningEdition() {
    if (morningEditions.length === 0) {
      el.editionMeta.textContent = "目前尚未收錄晨間新聞期數";
      el.emptyState.hidden = true;
      el.editionContent.innerHTML = `
        <section class="morning-empty-card">
          <h2>晨間新聞（08:00）頻道已就緒</h2>
          <p>每天上午 08:00 排程完成後，系統會自動將當日國際頭條、社群熱門、AI 重大動態、深度長文與 3 篇深析寫入此分頁並自動部署上線。</p>
        </section>
      `;
      return;
    }

    const ed = morningEditions[state.morningIndex];
    el.editionMeta.textContent = `共 ${morningEditions.length} 期 · ${ed.fullDate || ed.date}`;

    const showSection = (key) =>
      state.morningSection === "all" || state.morningSection === key;

    const leadMatches = ed.leadNews && showSection("news") && matchesMorningQuery(ed.leadNews);
    const sideItems = showSection("news") ? (ed.sideNews || []).filter(matchesMorningQuery) : [];
    const socialItems = showSection("social") ? (ed.social || []).filter(matchesMorningQuery) : [];
    const aiItems = showSection("ai") ? (ed.ai || []).filter(matchesMorningQuery) : [];
    const longformItems = showSection("longform") ? (ed.longform || []).filter(matchesMorningQuery) : [];
    const deepdiveItems = showSection("deepdive") ? (ed.deepdive || []).filter(matchesMorningQuery) : [];

    const totalVisible =
      (leadMatches ? 1 : 0) +
      sideItems.length +
      socialItems.length +
      aiItems.length +
      longformItems.length +
      deepdiveItems.length;

    if (totalVisible === 0) {
      el.editionContent.replaceChildren();
      el.emptyState.hidden = false;
      announce("找不到符合條件的晨間新聞");
      return;
    }
    el.emptyState.hidden = true;

    const metricsHtml = Array.isArray(ed.metrics) && ed.metrics.length > 0 && !state.query && state.morningSection === "all"
      ? `
        <section id="sec-m-metrics" class="brief-section">
          <h2 class="section-title">今日關鍵指標 <small>4 個核心數字速覽</small></h2>
          <div class="kpi-grid">
            ${ed.metrics
              .map(
                (m) => `
                  <div class="kpi-card kpi-tone-${escapeHtml(m.tone || "blue")}">
                    <span class="kpi-label">${escapeHtml(m.label)}</span>
                    <strong class="kpi-val">${escapeHtml(m.val)}</strong>
                    <span class="kpi-note">${escapeHtml(m.note)}</span>
                  </div>
                `
              )
              .join("")}
          </div>
        </section>
      `
      : "";

    let newsHtml = "";
    if (leadMatches || sideItems.length > 0) {
      const leadHtml = leadMatches
        ? `
          <div class="morning-lead-card">
            ${ed.leadNews.tag ? `<span class="morning-tag">${escapeHtml(ed.leadNews.tag)}</span>` : ""}
            <h3>${formatInlineText(ed.leadNews.title)}</h3>
            <div class="story-lead">${renderParagraphs(ed.leadNews.body, "prose-p", 135)}</div>
            ${
              Array.isArray(ed.leadNews.stats) && ed.leadNews.stats.length > 0
                ? `<div class="lead-stats-grid">${ed.leadNews.stats
                    .map((st) => {
                      const text =
                        typeof st === "string"
                          ? st
                          : `${st.label ? `${st.label}：` : ""}${st.val ?? ""}`;
                      return `<div class="lead-stat-chip">${formatInlineText(text)}</div>`;
                    })
                    .join("")}</div>`
                : ""
            }
            ${renderSourcePills(ed.leadNews.sources)}
          </div>
        `
        : "";
      const sideHtml = sideItems.length > 0
        ? `<div class="morning-grid">${sideItems.map(renderMorningCard).join("")}</div>`
        : "";
      newsHtml = `
        <section id="sec-m-news" class="brief-section">
          <h2 class="section-title">一、重點新聞 <small>國際與區域焦點頭條</small></h2>
          ${leadHtml}
          ${sideHtml}
        </section>
      `;
    }

    const socialHtml = socialItems.length > 0
      ? `
        <section id="sec-m-social" class="brief-section">
          <h2 class="section-title">二、社群熱門 <small>X / Reddit / PTT / Threads 話題焦點</small></h2>
          <div class="morning-grid">${socialItems.map(renderMorningCard).join("")}</div>
        </section>
      `
      : "";

    const aiHtml = aiItems.length > 0
      ? `
        <section id="sec-m-ai" class="brief-section">
          <h2 class="section-title">三、AI 重大動態 <small>模型發布・技術突破・產業趨勢</small></h2>
          <div class="morning-grid">${aiItems.map(renderMorningCard).join("")}</div>
        </section>
      `
      : "";

    const longformHtml = longformItems.length > 0
      ? `
        <section id="sec-m-longform" class="brief-section">
          <h2 class="section-title">四、精選長文推薦 <small>深度專題與必讀好文</small></h2>
          <div class="morning-grid">${longformItems.map(renderMorningCard).join("")}</div>
        </section>
      `
      : "";

    const deepdiveHtml = deepdiveItems.length > 0
      ? `
        <section id="sec-m-deepdive" class="brief-section">
          <h2 class="section-title">五、重點議題深度解析 <small>事件背景 × 官方回應 × 深層影響</small></h2>
          <div class="story-list">
            ${deepdiveItems
              .map(
                (d, idx) => `
                  <section class="story-card">
                    <div class="story-header">
                      <span class="morning-tag">焦點 ${idx + 1}${d.shortTitle ? ` · ${escapeHtml(d.shortTitle)}` : ""}</span>
                    </div>
                    <h3>${formatInlineText(d.title)}</h3>
                    ${d.subtitle ? `<p class="deepdive-subtitle">${formatInlineText(d.subtitle)}</p>` : ""}
                    <div class="perspectives-grid">
                      <div class="perspective-box">
                        <span class="perspective-label">事件背景</span>
                        ${renderParagraphs(d.background, "prose-p", 130)}
                      </div>
                      ${
                        d.response
                          ? `
                            <div class="perspective-box">
                              <span class="perspective-label">官方與各方回應</span>
                              ${renderParagraphs(d.response, "prose-p", 130)}
                            </div>
                          `
                          : ""
                      }
                    </div>
                    <div class="story-block" style="margin-top: 1rem; margin-bottom: 0;">
                      <h4>深層影響分析</h4>
                      <div class="impact-box">${renderParagraphs(d.impact, "prose-p", 130)}</div>
                    </div>
                  </section>
                `
              )
              .join("")}
          </div>
        </section>
      `
      : "";

    el.editionContent.innerHTML = `
      <section class="edition-hero">
        <div class="hero-kicker">
          <span>${escapeHtml(ed.fullDate || ed.date)}</span>
          <span>·</span>
          <span>每日 08:00 晨間新聞摘要</span>
          <span>·</span>
          <span>顯示 ${totalVisible} 則內容</span>
        </div>
        <h2>${formatInlineText(ed.leadNews?.title || ed.fullDate || ed.date)}</h2>
      </section>
      ${metricsHtml}
      ${newsHtml}
      ${socialHtml}
      ${aiHtml}
      ${longformHtml}
      ${deepdiveHtml}
    `;
  }

  function renderCurrentView() {
    if (state.mode === "morning") {
      renderMorningEdition();
    } else {
      renderEdition();
    }
  }

  function initSearch() {
    el.searchInput.addEventListener("input", () => {
      state.query = el.searchInput.value.trim();
      el.clearSearchBtn.hidden = state.query.length === 0;
      renderCurrentView();
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.query = "";
      el.clearSearchBtn.hidden = true;
      renderCurrentView();
      el.searchInput.focus();
    });

    el.resetFiltersBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.query = "";
      state.domain = "all";
      state.morningSection = "all";
      el.clearSearchBtn.hidden = true;
      renderDomainFilters();
      renderCurrentView();
    });
  }

  initFontScaleControls();
  initThemeToggle();
  initSearch();
  initModeSwitcher();
})();
