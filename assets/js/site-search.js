(function () {
  var modal = document.querySelector("[data-search-modal]");
  var input = document.querySelector("[data-search-input]");
  var status = document.querySelector("[data-search-status]");
  var resultsEl = document.querySelector("[data-search-results]");
  var openButtons = document.querySelectorAll("[data-search-open]");
  var closeButtons = document.querySelectorAll("[data-search-close]");

  if (!modal || !input || !status || !resultsEl) {
    return;
  }

  var searchUrl = modal.getAttribute("data-search-url") || "/assets/search.json";
  var indexData = null;
  var loadingPromise = null;
  var activeIndex = -1;
  var lastFocused = null;
  var debounceTimer = null;

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlightText(text, tokens) {
    var safe = escapeHtml(text);
    if (!tokens.length) {
      return safe;
    }
    var pattern = tokens
      .slice()
      .sort(function (a, b) {
        return b.length - a.length;
      })
      .map(escapeRegExp)
      .join("|");
    if (!pattern) {
      return safe;
    }
    try {
      return safe.replace(new RegExp("(" + pattern + ")", "gi"), "<mark>$1</mark>");
    } catch (_) {
      return safe;
    }
  }

  function buildSnippet(item, tokens) {
    var source = item.excerpt || item.content || "";
    var lowerSource = source.toLowerCase();
    var matchPos = -1;

    for (var i = 0; i < tokens.length; i += 1) {
      var idx = lowerSource.indexOf(tokens[i]);
      if (idx !== -1 && (matchPos === -1 || idx < matchPos)) {
        matchPos = idx;
      }
    }

    if (matchPos === -1 && item.content) {
      var full = item.content;
      var lowerFull = full.toLowerCase();
      for (var j = 0; j < tokens.length; j += 1) {
        var fIdx = lowerFull.indexOf(tokens[j]);
        if (fIdx !== -1 && (matchPos === -1 || fIdx < matchPos)) {
          matchPos = fIdx;
        }
      }
      if (matchPos !== -1) {
        var start = Math.max(0, matchPos - 36);
        var end = Math.min(full.length, start + 130);
        return (start > 0 ? "…" : "") + full.slice(start, end) + (end < full.length ? "…" : "");
      }
    }

    return source.slice(0, 130) + (source.length > 130 ? "…" : "");
  }

  function loadIndex() {
    if (indexData) {
      return Promise.resolve(indexData);
    }
    if (loadingPromise) {
      return loadingPromise;
    }

    status.textContent = "正在加载搜索索引…";
    loadingPromise = fetch(searchUrl, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("HTTP " + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        indexData = Array.isArray(data) ? data : [];
        return indexData;
      })
      .catch(function () {
        loadingPromise = null;
        status.textContent = "搜索索引加载失败，请稍后重试。";
        return null;
      });

    return loadingPromise;
  }

  function scoreItem(item, tokens) {
    var title = (item.title || "").toLowerCase();
    var category = (item.category || "").toLowerCase();
    var tags = Array.isArray(item.tags) ? item.tags.join(" ").toLowerCase() : "";
    var excerpt = (item.excerpt || "").toLowerCase();
    var content = (item.content || "").toLowerCase();
    var total = 0;

    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      var hit = 0;

      if (title.indexOf(token) !== -1) {
        hit += title === token ? 40 : 20;
      }
      if (tags.indexOf(token) !== -1) {
        hit += 12;
      }
      if (category.indexOf(token) !== -1) {
        hit += 10;
      }
      if (excerpt.indexOf(token) !== -1) {
        hit += 6;
      }
      if (content.indexOf(token) !== -1) {
        hit += 2;
      }

      if (hit === 0) {
        return 0;
      }
      total += hit;
    }

    return total;
  }

  function setActiveResult(nextIndex) {
    var links = resultsEl.querySelectorAll(".search-result-link");
    if (!links.length) {
      activeIndex = -1;
      return;
    }
    var bounded = (nextIndex + links.length) % links.length;
    activeIndex = bounded;
    links.forEach(function (link, idx) {
      var isActive = idx === activeIndex;
      link.classList.toggle("is-active", isActive);
      link.setAttribute("aria-selected", String(isActive));
      if (isActive && link.scrollIntoView) {
        link.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function renderResults(query) {
    var trimmed = (query || "").trim();
    if (!trimmed) {
      resultsEl.innerHTML = "";
      activeIndex = -1;
      status.textContent = indexData ? "共索引 " + indexData.length + " 篇笔记，输入关键词开始检索" : "输入关键词开始检索笔记";
      return;
    }

    if (!indexData) {
      return;
    }

    var tokens = trimmed
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    var matched = [];
    for (var i = 0; i < indexData.length; i += 1) {
      var item = indexData[i];
      var score = scoreItem(item, tokens);
      if (score > 0) {
        matched.push({ item: item, score: score });
      }
    }

    matched.sort(function (a, b) {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return (b.item.date || "").localeCompare(a.item.date || "");
    });

    var top = matched.slice(0, 12);
    if (!top.length) {
      resultsEl.innerHTML = "";
      activeIndex = -1;
      status.textContent = "未找到与「" + trimmed + "」相关的笔记";
      return;
    }

    status.textContent =
      matched.length > top.length
        ? "找到 " + matched.length + " 篇，显示前 " + top.length + " 篇"
        : "找到 " + matched.length + " 篇相关笔记";

    resultsEl.innerHTML = top
      .map(function (entry, idx) {
        var item = entry.item;
        var snippet = buildSnippet(item, tokens);
        var metaParts = [];
        if (item.date) {
          metaParts.push("<span>" + escapeHtml(item.date) + "</span>");
        }
        if (item.category) {
          metaParts.push('<span class="search-result-cat">' + escapeHtml(item.category) + "</span>");
        }
        if (Array.isArray(item.tags) && item.tags.length) {
          metaParts.push('<span class="search-result-tags">' + escapeHtml(item.tags.slice(0, 3).map(function (t) { return "#" + t; }).join(" ")) + "</span>");
        }

        return (
          '<li class="search-result-item" role="option">' +
          '<a class="search-result-link' + (idx === 0 ? " is-active" : "") + '" href="' + escapeHtml(item.url) + '" aria-selected="' + (idx === 0 ? "true" : "false") + '">' +
          '<div class="search-result-title">' + highlightText(item.title, tokens) + "</div>" +
          '<div class="search-result-meta">' + metaParts.join("") + "</div>" +
          (snippet ? '<div class="search-result-snippet">' + highlightText(snippet, tokens) + "</div>" : "") +
          "</a>" +
          "</li>"
        );
      })
      .join("");

    activeIndex = 0;
  }

  function openModal() {
    if (!modal.hidden) {
      return;
    }
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("has-search-open");
    input.focus();
    input.select();

    loadIndex().then(function (data) {
      if (data) {
        renderResults(input.value);
      }
    });
  }

  function closeModal() {
    if (modal.hidden) {
      return;
    }
    modal.hidden = true;
    document.body.classList.remove("has-search-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  }

  function isEditableTarget(target) {
    if (!target) {
      return false;
    }
    var tag = target.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      target.isContentEditable
    );
  }

  openButtons.forEach(function (button) {
    button.addEventListener("click", openModal);
  });

  closeButtons.forEach(function (button) {
    button.addEventListener("click", closeModal);
  });

  input.addEventListener("input", function () {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(function () {
      if (indexData) {
        renderResults(input.value);
      } else {
        loadIndex().then(function (data) {
          if (data) {
            renderResults(input.value);
          }
        });
      }
    }, 60);
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveResult(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveResult(activeIndex - 1);
    } else if (event.key === "Enter") {
      var links = resultsEl.querySelectorAll(".search-result-link");
      if (activeIndex >= 0 && links[activeIndex]) {
        event.preventDefault();
        window.location.href = links[activeIndex].href;
      }
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.hidden) {
      event.preventDefault();
      closeModal();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (modal.hidden) {
        openModal();
      } else {
        closeModal();
      }
      return;
    }

    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && modal.hidden && !isEditableTarget(event.target)) {
      event.preventDefault();
      openModal();
    }
  });
})();
