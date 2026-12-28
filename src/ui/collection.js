/**
 * Collection Binder tab (football-sticker-album style) for Dev Sandbox.
 * Reuses pure-JS buildCollectionBinder & getPlayerCollectionProfile from ../engine/index.js.
 */

import {
  buildCollectionBinder,
  getPlayerCollectionProfile,
  shuffleArray,
} from "../engine/index.js";
import { renderCardHtml } from "./card-renderer.js";
import {
  getCardDesignOpts,
  getStyledCardsEnabled,
  setStyledCardsEnabled,
} from "./card-designs.js";

const colState = {
  activePageId: null,
  sectionFilter: "all", // "all" | "mens" | "womens" | "eusa" | "specials"
  searchQuery: "",
  modalPlayerId: null,
  modalTab: "cards", // "cards" | "bio"
};

const SECTION_LABELS = {
  all: "All",
  mens: "Men's",
  womens: "Women's",
  eusa: "EUSA",
  specials: "Specials",
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCardVisual(card, styled, opts = {}) {
  if (styled) {
    return renderCardHtml(card, getCardDesignOpts(card), {
      hideStats: true,
      cardClass: opts.cardClass || "col-cl-card",
      wrapClass: opts.wrapClass || "col-cl-wrap",
    });
  }
  return `
    <div class="col-plain-card">
      <div class="col-plain-tier">${esc(card.tier)}</div>
      <div class="col-plain-name">${esc(card.name)}</div>
      <div class="col-plain-meta">${card.matchLabel ? esc(card.matchLabel) : `${esc(card.season)} · ${esc(card.team)}${card.isGK ? " · GK" : ""}`}</div>
    </div>
  `;
}

function getAllPlayersIndex(cardsData) {
  const byPid = new Map();
  for (const c of cardsData?.cards || []) {
    if (!byPid.has(c.playerId)) {
      byPid.set(c.playerId, {
        playerId: c.playerId,
        name: c.name,
        gender: c.gender,
        isGK: Boolean(c.isGK),
        cardCount: 0,
      });
    }
    const entry = byPid.get(c.playerId);
    entry.cardCount += 1;
    if (c.tier === "Career") entry.name = c.name;
  }
  return [...byPid.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderSearchResultsHtml(cardsData, ownedSet) {
  const q = colState.searchQuery.trim().toLowerCase();
  if (!q) return "";
  const players = getAllPlayersIndex(cardsData);
  const matches = players
    .filter((p) => p.name.toLowerCase().includes(q) || p.playerId.toLowerCase().includes(q))
    .slice(0, 12);

  if (matches.length === 0) {
    return `<div class="col-search-results"><div class="col-search-item muted">No matching players.</div></div>`;
  }

  return `
    <div class="col-search-results">
      ${matches
        .map((p) => {
          const pCards = (cardsData.cards || []).filter((c) => c.playerId === p.playerId);
          const owned = pCards.filter((c) => ownedSet.has(c.id)).length;
          return `
            <button type="button" class="col-search-item" data-open-player="${esc(p.playerId)}">
              <span><strong>${esc(p.name)}</strong> <span class="muted">(${esc(p.gender)}${p.isGK ? " · GK" : ""})</span></span>
              <span class="badge">${owned}/${p.cardCount}</span>
            </button>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderPlayerModalHtml(cardsData, ownedCardIds, styled) {
  if (!colState.modalPlayerId) return "";
  const profile = getPlayerCollectionProfile(colState.modalPlayerId, cardsData, ownedCardIds);
  if (!profile) return "";

  const isCardsTab = colState.modalTab === "cards";
  const bodyHtml = isCardsTab
    ? `
      <div class="col-modal-cards-grid">
        ${profile.cards
          .map(({ card, owned }) => `
            <div class="col-modal-card-item ${owned ? "" : "col-modal-card-locked"}">
              ${renderCardVisual(card, styled)}
              <div class="col-modal-card-label">
                <strong>${esc(card.tier)}</strong><br/>
                <span class="muted">${esc(card.season)} · ${esc(card.team)}</span>
                ${card.matchLabel ? `<br/><span class="muted">${esc(card.matchLabel)}</span>` : ""}
              </div>
              <button type="button" class="col-toggle-card-own ${owned ? "" : "primary"}" data-toggle-card-id="${esc(card.id)}" style="font-size:11px;padding:3px 8px;">
                ${owned ? "Owned (Lock)" : "Locked (Unlock)"}
              </button>
            </div>
          `)
          .join("")}
      </div>
      <div class="muted" style="margin-top:10px;">
        Dev tip: toggle individual cards above to test season-slot priority (<code>Career</code> first, else highest-priority owned card, else greyed-out <code>Career</code>).
      </div>
    `
    : `
      <div class="col-bio-placeholder">
        <h4 style="margin:0 0 6px 0;">Player Bio — Coming Soon</h4>
        <div class="muted">
          Placeholder section ready for curated <strong>Main Stats</strong> and <strong>Best Games</strong> highlights.
        </div>
        <div class="col-bio-preview-grid">
          <div class="col-bio-stat">
            <div class="col-bio-stat-label">Career Apps (BUCS)</div>
            <div class="col-bio-stat-value">${esc(profile.careerCard.apps ?? "—")}</div>
          </div>
          <div class="col-bio-stat">
            <div class="col-bio-stat-label">Seasons Played</div>
            <div class="col-bio-stat-value">${esc(profile.seasons.join(", ") || "—")}</div>
          </div>
          <div class="col-bio-stat">
            <div class="col-bio-stat-label">Main Stats</div>
            <div class="col-bio-stat-value muted">TBD</div>
          </div>
          <div class="col-bio-stat">
            <div class="col-bio-stat-label">Best Games</div>
            <div class="col-bio-stat-value muted">TBD</div>
          </div>
        </div>
      </div>
    `;

  return `
    <div class="col-modal-backdrop" id="colModalBackdrop" role="dialog" aria-modal="true" aria-label="${esc(profile.name)}">
      <div class="col-modal">
        <div class="col-modal-head">
          <div>
            <h3 style="margin:0;">${esc(profile.name)}</h3>
            <div style="margin-top:4px;">
              <span class="badge">${esc(profile.gender)}</span>
              ${profile.isGK ? `<span class="badge badge-gk">${profile.isHybridGK ? "GK/Outfield" : "GK"}</span>` : ""}
              <span class="badge ${profile.ownedCount === profile.totalCount ? "badge-ok" : ""}">
                ${profile.ownedCount} / ${profile.totalCount} cards owned
              </span>
            </div>
          </div>
          <button type="button" class="col-modal-close" id="colBtnCloseModal" aria-label="Close">×</button>
        </div>

        <div class="col-modal-tabs">
          <button type="button" id="colModalTabCards" class="${isCardsTab ? "tab-active" : ""}">
            All Cards (${profile.totalCount})
          </button>
          <button type="button" id="colModalTabBio" class="${!isCardsTab ? "tab-active" : ""}">
            Bio (Placeholder)
          </button>
        </div>

        ${bodyHtml}
      </div>
    </div>
  `;
}

export function renderCollectionTab(container, ctx) {
  if (!container || !ctx?.cardsData) return;
  const { cardsData, devState, onRender } = ctx;
  const ownedIds = Array.isArray(devState?.ownedCardIds) ? devState.ownedCardIds : [];
  const ownedSet = new Set(ownedIds);
  const styled = getStyledCardsEnabled();

  const binder = buildCollectionBinder(cardsData, ownedSet);
  const { pages, summary } = binder;

  if (!pages.length) {
    container.innerHTML = `<div class="panel muted">No collection binder pages available.</div>`;
    return;
  }

  // Ensure active page exists
  let activeIdx = pages.findIndex((p) => p.id === colState.activePageId);
  if (activeIdx < 0) {
    activeIdx = 0;
    colState.activePageId = pages[0].id;
  }
  const activePage = pages[activeIdx];

  const sectionPages =
    colState.sectionFilter === "all"
      ? pages
      : pages.filter((p) => p.section === colState.sectionFilter);

  const pct = activePage.totalCount > 0
    ? Math.round((activePage.unlockedCount / activePage.totalCount) * 100)
    : 0;
  const isComplete = activePage.totalCount > 0 && activePage.unlockedCount === activePage.totalCount;

  const slotsHtml = activePage.slots
    .map((slot) => {
      const capHtml = slot.isCaptain
        ? `<span class="col-cap-pill">Captain</span>`
        : "";
      const showEditionsBadge =
        activePage.kind === "season" && slot.totalEditionsCount > 1;
      const editionsHtml = showEditionsBadge
        ? `<span class="col-editions-badge" title="${slot.ownedEditionsCount} of ${slot.totalEditionsCount} cards owned">${slot.ownedEditionsCount}/${slot.totalEditionsCount}</span>`
        : "";

      return `
        <button
          type="button"
          class="col-slot ${slot.unlocked ? "" : "col-slot-locked"}"
          data-open-player="${esc(slot.playerId)}"
          title="${esc(slot.name)}${slot.isCaptain ? " (Captain)" : ""} · ${slot.unlocked ? "Unlocked" : "Locked"} · Click to view all cards"
        >
          <div class="col-slot-hud">${capHtml}</div>
          <div class="col-slot-pocket">
            ${renderCardVisual(slot.displayCard, styled)}
            ${editionsHtml}
          </div>
          <div class="col-slot-footer">${esc(slot.name)}</div>
        </button>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="panel">
      <div class="col-top-bar">
        <div class="row" style="gap:8px;">
          <h3 style="margin:0;">Collection Binder</h3>
          <span class="badge ${summary.ownedCards === summary.totalCards ? "badge-ok" : ""}">
            Cards: <strong>${summary.ownedCards} / ${summary.totalCards}</strong>
          </span>
          <span class="badge ${summary.unlockedPlayers === summary.totalPlayers ? "badge-ok" : ""}">
            Players: <strong>${summary.unlockedPlayers} / ${summary.totalPlayers}</strong>
          </span>
          <span class="badge">Pages: <strong>${summary.totalPages}</strong></span>
        </div>

        <div class="row" style="gap:6px;">
          <button type="button" id="colBtnToggleStyled">${styled ? "Styled Cards" : "Plain UI"}</button>
          <span class="muted" style="margin-left:4px;">Dev Own:</span>
          <button type="button" class="col-dev-own" data-ratio="1">All</button>
          <button type="button" class="col-dev-own" data-ratio="0.5">50%</button>
          <button type="button" class="col-dev-own" data-ratio="0.2">20%</button>
          <button type="button" class="col-dev-own" data-ratio="0">None</button>
        </div>

        <div class="col-search-wrap">
          <input
            type="search"
            id="colPlayerSearch"
            class="col-search-input"
            placeholder="Find player to open cards..."
            value="${esc(colState.searchQuery)}"
            autocomplete="off"
          />
          <div id="colSearchDropdown">${renderSearchResultsHtml(cardsData, ownedSet)}</div>
        </div>
      </div>
    </div>

    <div class="panel col-nav-panel">
      <div class="col-nav-row">
        <div class="row" style="gap:5px;">
          ${Object.entries(SECTION_LABELS)
            .map(
              ([sec, label]) => `
                <button type="button" class="col-sec-btn ${colState.sectionFilter === sec ? "is-active" : ""}" data-section="${esc(sec)}">
                  ${esc(label)}
                </button>
              `
            )
            .join("")}
        </div>

        <div class="row" style="gap:6px;">
          <button type="button" id="colBtnPrevPage" ${activeIdx === 0 ? "disabled" : ""}>◀ Prev Page</button>
          <select id="colPageSelect" class="col-page-select" aria-label="Jump to binder page">
            ${pages
              .map(
                (p, idx) =>
                  `<option value="${esc(p.id)}" ${idx === activeIdx ? "selected" : ""}>${idx + 1}. ${esc(p.title)} (${p.unlockedCount}/${p.totalCount})</option>`
              )
              .join("")}
          </select>
          <button type="button" id="colBtnNextPage" ${activeIdx === pages.length - 1 ? "disabled" : ""}>Next Page ▶</button>
        </div>
      </div>

      <div class="col-page-strip">
        ${sectionPages
          .map((p) => {
            const done = p.totalCount > 0 && p.unlockedCount === p.totalCount;
            return `
              <button
                type="button"
                class="col-page-chip ${p.id === activePage.id ? "is-active" : ""} ${done ? "is-complete" : ""}"
                data-page-id="${esc(p.id)}"
              >
                ${esc(p.shortTitle)} <span style="opacity:0.78;">${p.unlockedCount}/${p.totalCount}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    </div>

    <div class="col-binder-page">
      <div class="col-page-header">
        <div>
          <h2 class="col-page-title">${esc(activePage.title)}</h2>
          <div class="muted">${esc(activePage.subtitle)} · Page ${activeIdx + 1} of ${pages.length}</div>
        </div>
        <div class="col-progress-box">
          <div class="col-progress-label">${activePage.unlockedCount} / ${activePage.totalCount} (${pct}%)</div>
          <div class="col-progress-track">
            <div class="col-progress-fill ${isComplete ? "is-complete" : ""}" style="width:${pct}%;"></div>
          </div>
        </div>
      </div>

      <div class="col-binder-grid">
        ${slotsHtml}
      </div>
    </div>

    ${renderPlayerModalHtml(cardsData, ownedSet, styled)}
  `;

  // Wire events
  const rerender = () => renderCollectionTab(container, ctx);

  container.querySelector("#colBtnToggleStyled")?.addEventListener("click", () => {
    setStyledCardsEnabled(!getStyledCardsEnabled());
    rerender();
  });

  container.querySelectorAll(".col-dev-own").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ratio = Number(btn.dataset.ratio);
      const allIds = (cardsData.cards || []).map((c) => c.id);
      if (ratio >= 1) {
        devState.ownedCardIds = [...allIds];
      } else if (ratio <= 0) {
        devState.ownedCardIds = [];
      } else {
        const shuffled = shuffleArray(allIds, 202603).items;
        devState.ownedCardIds = shuffled.slice(0, Math.round(allIds.length * ratio));
      }
      if (typeof onRender === "function") onRender();
      else rerender();
    });
  });

  container.querySelectorAll(".col-sec-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sec = btn.dataset.section;
      colState.sectionFilter = sec;
      if (sec !== "all" && activePage.section !== sec) {
        const firstInSec = pages.find((p) => p.section === sec);
        if (firstInSec) colState.activePageId = firstInSec.id;
      }
      rerender();
    });
  });

  container.querySelector("#colBtnPrevPage")?.addEventListener("click", () => {
    if (activeIdx > 0) {
      colState.activePageId = pages[activeIdx - 1].id;
      rerender();
    }
  });

  container.querySelector("#colBtnNextPage")?.addEventListener("click", () => {
    if (activeIdx < pages.length - 1) {
      colState.activePageId = pages[activeIdx + 1].id;
      rerender();
    }
  });

  container.querySelector("#colPageSelect")?.addEventListener("change", (e) => {
    colState.activePageId = e.target.value;
    rerender();
  });

  container.querySelectorAll(".col-page-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      colState.activePageId = btn.dataset.pageId;
      rerender();
    });
  });

  const bindOpenPlayerButtons = (root) => {
    root.querySelectorAll("[data-open-player]").forEach((btn) => {
      btn.addEventListener("click", () => {
        colState.modalPlayerId = btn.dataset.openPlayer;
        colState.modalTab = "cards";
        colState.searchQuery = "";
        rerender();
      });
    });
  };
  bindOpenPlayerButtons(container);

  const searchInput = container.querySelector("#colPlayerSearch");
  const searchDropdown = container.querySelector("#colSearchDropdown");
  searchInput?.addEventListener("input", (e) => {
    colState.searchQuery = e.target.value;
    if (searchDropdown) {
      searchDropdown.innerHTML = renderSearchResultsHtml(cardsData, ownedSet);
      bindOpenPlayerButtons(searchDropdown);
    }
  });

  // Modal events
  const closeModal = () => {
    colState.modalPlayerId = null;
    rerender();
  };
  container.querySelector("#colBtnCloseModal")?.addEventListener("click", closeModal);
  container.querySelector("#colModalBackdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "colModalBackdrop") closeModal();
  });
  container.querySelector("#colModalTabCards")?.addEventListener("click", () => {
    colState.modalTab = "cards";
    rerender();
  });
  container.querySelector("#colModalTabBio")?.addEventListener("click", () => {
    colState.modalTab = "bio";
    rerender();
  });
  container.querySelectorAll(".col-toggle-card-own").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.toggleCardId;
      const list = Array.isArray(devState.ownedCardIds) ? [...devState.ownedCardIds] : [];
      const idx = list.indexOf(cid);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(cid);
      devState.ownedCardIds = list;
      if (typeof onRender === "function") onRender();
      else rerender();
    });
  });
}
