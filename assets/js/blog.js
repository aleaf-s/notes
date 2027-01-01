document.addEventListener("DOMContentLoaded", function () {
  var container = document.querySelector("[data-blog-root]") || document.querySelector(".accordion-container");
  if (!container) {
    return;
  }

  var sections = Array.prototype.slice.call(container.querySelectorAll(".accordion-section"));
  var toggleAllBtn = container.querySelector("[data-blog-toggle-all]");
  var countEl = container.querySelector("[data-blog-count]");
  var activeTagBar = container.querySelector("[data-blog-active-tag]");
  var activeTagLabel = container.querySelector("[data-blog-active-tag-label]");
  var emptyEl = container.querySelector("[data-blog-empty]");
  var resetButtons = Array.prototype.slice.call(container.querySelectorAll("[data-blog-reset]"));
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

  function applyTagFilter(options) {
    var hasTag = activeTag.length > 0;
    var totalMatched = 0;

    sections.forEach(function (section) {
      var items = Array.prototype.slice.call(section.querySelectorAll(".accordion-post-item"));
      var sectionMatched = 0;
      var sectionCountEl = section.querySelector("[data-section-count]");

      items.forEach(function (item) {
        var itemTagsRaw = item.getAttribute("data-tags") || "";
        var itemTags = itemTagsRaw
          ? itemTagsRaw.split("|").map(function (t) {
              return t.trim().toLowerCase();
            })
          : [];

        var show = !hasTag || itemTags.indexOf(activeTag.toLowerCase()) !== -1;
        item.hidden = !show;
        if (show) {
          sectionMatched += 1;
        }
      });

      totalMatched += sectionMatched;
      section.hidden = hasTag && sectionMatched === 0;
      if (sectionCountEl) {
        sectionCountEl.textContent = sectionMatched + " 篇";
      }

      if (hasTag && sectionMatched > 0) {
        setSectionOpen(section, true);
      } else if (options && options.collapseWhenCleared && !hasTag) {
        setSectionOpen(section, false);
      }
    });

    if (activeTagBar) {
      activeTagBar.hidden = !hasTag;
    }
    if (activeTagLabel) {
      activeTagLabel.textContent = hasTag ? "#" + activeTag : "";
    }
    if (countEl) {
      countEl.textContent = hasTag ? "匹配 " + totalMatched + " 篇" : "共 " + totalMatched + " 篇";
    }
    if (emptyEl) {
      emptyEl.hidden = totalMatched > 0;
    }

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
    var urlCategory = params.get("category");
    var hashCategory = window.location.hash ? window.location.hash.slice(1) : "";

    activeTag = urlTag ? urlTag.trim() : "";
    applyTagFilter();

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

  resetButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      activeTag = "";
      applyTagFilter({ collapseWhenCleared: true });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      }
    });
  });

  window.addEventListener("hashchange", function () {
    var hashCategory = window.location.hash ? window.location.hash.slice(1) : "";
    if (hashCategory) {
      openCategoryTarget(hashCategory);
    }
  });

  applyUrlState();
});
