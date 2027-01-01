document.addEventListener("DOMContentLoaded", function () {
  var container = document.querySelector("[data-blog-root]") || document.querySelector(".accordion-container");
  if (!container) {
    return;
  }

  var sections = Array.prototype.slice.call(container.querySelectorAll(".accordion-section"));
  var filterInput = container.querySelector("[data-blog-filter]");
  var toggleAllBtn = container.querySelector("[data-blog-toggle-all]");
  var countEl = container.querySelector("[data-blog-count]");
  var emptyEl = container.querySelector("[data-blog-empty]");
  var resetBtn = container.querySelector("[data-blog-reset]");
  var tagPills = Array.prototype.slice.call(container.querySelectorAll("[data-tag-filter]"));
  var activeTag = "";

  container.classList.add("is-enhanced");

  function setSectionOpen(section, open) {
    var button = section.querySelector(".accordion-header");
    section.classList.toggle("is-open", open);
    if (button) {
      button.classList.toggle("active", open);
      button.setAttribute("aria-expanded", String(open));
    }
  }

  function updateToggleAllLabel() {
    if (!toggleAllBtn) {
      return;
    }
    var visibleSections = sections.filter(function (section) {
      return !section.hidden;
    });
    var allOpen =
      visibleSections.length > 0 &&
      visibleSections.every(function (section) {
        return section.classList.contains("is-open");
      });
    toggleAllBtn.textContent = allOpen ? "全部收起" : "展开全部";
  }

  function syncTagPills() {
    tagPills.forEach(function (pill) {
      var pillTag = pill.getAttribute("data-tag-filter") || "";
      var isActive = pillTag.toLowerCase() === activeTag.toLowerCase();
      pill.classList.toggle("is-active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
    });
  }

  function applyFilter(options) {
    var query = filterInput ? filterInput.value.trim().toLowerCase() : "";
    var tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    var hasActiveFilter = tokens.length > 0 || activeTag.length > 0;
    var totalMatched = 0;

    sections.forEach(function (section) {
      var items = Array.prototype.slice.call(section.querySelectorAll(".accordion-post-item"));
      var sectionMatched = 0;
      var sectionCountEl = section.querySelector("[data-section-count]");

      items.forEach(function (item) {
        var searchText = (item.getAttribute("data-search-text") || "").toLowerCase();
        var itemTagsRaw = item.getAttribute("data-tags") || "";
        var itemTags = itemTagsRaw
          ? itemTagsRaw.split("|").map(function (t) {
              return t.trim().toLowerCase();
            })
          : [];

        var matchesTag = !activeTag || itemTags.indexOf(activeTag.toLowerCase()) !== -1;
        var matchesQuery = tokens.every(function (token) {
          return searchText.indexOf(token) !== -1;
        });

        var show = matchesTag && matchesQuery;
        item.hidden = !show;
        if (show) {
          sectionMatched += 1;
        }
      });

      totalMatched += sectionMatched;
      section.hidden = hasActiveFilter && sectionMatched === 0;
      if (sectionCountEl) {
        sectionCountEl.textContent = sectionMatched + " 篇";
      }

      if (hasActiveFilter && sectionMatched > 0) {
        setSectionOpen(section, true);
      } else if (options && options.collapseWhenCleared && !hasActiveFilter) {
        setSectionOpen(section, false);
      }
    });

    if (countEl) {
      countEl.textContent = hasActiveFilter ? "匹配 " + totalMatched + " 篇" : "共 " + totalMatched + " 篇";
    }
    if (emptyEl) {
      emptyEl.hidden = totalMatched > 0;
    }

    syncTagPills();
    updateToggleAllLabel();
  }

  function decodeSafe(value) {
    try {
      return decodeURIComponent(value);
    } catch (_) {
      return value;
    }
  }

  function openCategoryTarget(targetName) {
    if (!targetName) {
      return false;
    }
    var normalized = decodeSafe(targetName).trim().toLowerCase();
    var target = sections.find(function (section) {
      var cat = (section.getAttribute("data-category") || "").toLowerCase();
      var slug = decodeSafe(section.getAttribute("data-category-slug") || "").toLowerCase();
      return section.id.toLowerCase() === normalized || cat === normalized || slug === normalized;
    });

    if (!target) {
      return false;
    }

    target.hidden = false;
    setSectionOpen(target, true);
    updateToggleAllLabel();
    window.requestAnimationFrame(function () {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return true;
  }

  function applyUrlState() {
    var params = new URLSearchParams(window.location.search);
    var urlTag = params.get("tag");
    var urlQuery = params.get("q");
    var urlCategory = params.get("category");
    var hashCategory = window.location.hash ? window.location.hash.slice(1) : "";

    if (urlQuery !== null && filterInput) {
      filterInput.value = urlQuery;
    }
    if (urlTag !== null) {
      activeTag = urlTag;
    }

    applyFilter();

    if (urlCategory) {
      openCategoryTarget(urlCategory);
    } else if (hashCategory) {
      openCategoryTarget(hashCategory);
    }
  }

  sections.forEach(function (section) {
    var button = section.querySelector(".accordion-header");
    if (!button) {
      return;
    }
    button.addEventListener("click", function () {
      var isOpen = button.getAttribute("aria-expanded") === "true";
      setSectionOpen(section, !isOpen);
      updateToggleAllLabel();
    });
  });

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener("click", function () {
      var visibleSections = sections.filter(function (section) {
        return !section.hidden;
      });
      var allOpen =
        visibleSections.length > 0 &&
        visibleSections.every(function (section) {
          return section.classList.contains("is-open");
        });
      visibleSections.forEach(function (section) {
        setSectionOpen(section, !allOpen);
      });
      updateToggleAllLabel();
    });
  }

  if (filterInput) {
    filterInput.addEventListener("input", function () {
      applyFilter({ collapseWhenCleared: false });
    });
  }

  tagPills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      var nextTag = pill.getAttribute("data-tag-filter") || "";
      activeTag = activeTag.toLowerCase() === nextTag.toLowerCase() ? "" : nextTag;
      applyFilter({ collapseWhenCleared: !filterInput || !filterInput.value.trim() });
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      activeTag = "";
      if (filterInput) {
        filterInput.value = "";
      }
      applyFilter({ collapseWhenCleared: true });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      }
    });
  }

  window.addEventListener("hashchange", function () {
    var hashCategory = window.location.hash ? window.location.hash.slice(1) : "";
    if (hashCategory) {
      openCategoryTarget(hashCategory);
    }
  });

  applyUrlState();
});
