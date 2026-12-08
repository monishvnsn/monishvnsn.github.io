(function () {
  var d = document;
  var root = d.documentElement;

  function $(sel, ctx) { return (ctx || d).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || d).querySelectorAll(sel)); }

  try {
    var themeBtn = $(".theme");
    var themeMeta = $('meta[name="theme-color"]');
    function syncTheme() {
      var dark = root.dataset.theme === "dark";
      if (themeBtn) {
        themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
        themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      }
      if (themeMeta) themeMeta.setAttribute("content", dark ? "#141311" : "#f3efe6");
    }
    syncTheme();
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try { localStorage.setItem("theme", next); } catch (e) {}
        syncTheme();
      });
    }
  } catch (e) {}

  try {
    var header = $(".site-header");
    function onScroll() {
      if (header) header.classList.toggle("scrolled", window.scrollY > 8);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  } catch (e) {}

  try {
    var nav = $("#site-nav");
    var menuBtn = $(".menu-btn");
    function setMenu(open) {
      if (!nav || !menuBtn) return;
      nav.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (menuBtn && nav) {
      menuBtn.addEventListener("click", function () {
        var open = !nav.classList.contains("is-open");
        setMenu(open);
        menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
      nav.addEventListener("click", function (event) {
        if (event.target.closest("a")) setMenu(false);
      });
      d.addEventListener("keydown", function (event) {
        if (event.key === "Escape") setMenu(false);
      });
    }
  } catch (e) {}

  try {
    var spy = {};
    $all('.site-nav a[href*="#"]').forEach(function (a) {
      var href = a.getAttribute("href");
      var id = href.slice(href.indexOf("#") + 1);
      if (id) spy[id] = a;
    });
    var sections = Object.keys(spy).map(function (id) { return d.getElementById(id); }).filter(Boolean);
    if (sections.length && "IntersectionObserver" in window) {
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          Object.keys(spy).forEach(function (key) { spy[key].classList.remove("active"); });
          if (spy[entry.target.id]) spy[entry.target.id].classList.add("active");
        });
      }, { rootMargin: "-40% 0px -50% 0px" });
      sections.forEach(function (section) { so.observe(section); });
    }
  } catch (e) {}

  try {
    $all('a[target="_blank"]').forEach(function (a) {
      if (a.querySelector(".visually-hidden")) return;
      var note = d.createElement("span");
      note.className = "visually-hidden";
      note.textContent = " (opens in a new tab)";
      a.appendChild(note);
    });
  } catch (e) {}

  try {
    var filters = $all(".filter");
    filters.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-filter");
        filters.forEach(function (other) {
          var on = other === btn;
          other.classList.toggle("is-on", on);
          other.setAttribute("aria-pressed", on ? "true" : "false");
        });
        $all("[data-group]").forEach(function (el) {
          var hide = group !== "all" && el.getAttribute("data-group") !== group;
          el.classList.toggle("is-hidden", hide);
        });
      });
    });
  } catch (e) {}

  try {
    $all(".more-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var role = btn.closest(".role");
        var open = role.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.textContent = open ? "Show less" : "Show more";
      });
    });
  } catch (e) {}

  try {
    var calHost = $("#gh-cal");
    var range = $("#gh-range");
    var summary = $("#gh-summary");
    if (!calHost) return;
    var user = "monishvnsn";
    fetch("https://github-contributions-api.jogruber.de/v4/" + user)
      .then(function (res) {
        if (!res.ok) throw new Error("status " + res.status);
        return res.json();
      })
      .then(function (data) {
        var days = (data.contributions || []).slice().sort(function (a, b) {
          return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
        });
        if (!days.length) throw new Error("empty");
        var years = Object.keys(data.total || {}).map(Number).filter(function (y) { return !isNaN(y); });
        years.sort(function (a, b) { return b - a; });
        if (range) {
          years.forEach(function (year) {
            var opt = d.createElement("option");
            opt.value = String(year);
            opt.textContent = String(year);
            range.appendChild(opt);
          });
          range.disabled = false;
          range.addEventListener("change", function () { draw(range.value); });
        }
        draw(range ? range.value : "last");

        function draw(mode) {
          var list = select(days, mode);
          var total = list.reduce(function (sum, day) { return sum + (day.count || 0); }, 0);
          var label = mode === "last" ? "the last year" : mode;
          var noun = total === 1 ? "contribution" : "contributions";
          var text = total + " " + noun + " in " + label;
          if (summary) summary.textContent = text;
          calHost.innerHTML = calendarHtml(list);
          calHost.setAttribute("aria-label", text + " on GitHub");
          var scroller = calHost.querySelector(".cal-scroll");
          if (scroller) {
            requestAnimationFrame(function () {
              if (scroller.scrollWidth > scroller.clientWidth + 8) {
                scroller.scrollLeft = scroller.scrollWidth;
              }
            });
          }
        }
      })
      .catch(function () {
        calHost.innerHTML = '<p class="gh-status">The contribution graph could not be loaded. <a href="https://github.com/monishvnsn">View the GitHub profile</a>.</p>';
        if (summary) summary.textContent = "";
      });

    function select(days, mode) {
      if (mode !== "last") {
        return days.filter(function (day) { return day.date.indexOf(mode + "-") === 0; });
      }
      var end = days[days.length - 1].date;
      var start = shift(end, -364);
      return days.filter(function (day) { return day.date >= start && day.date <= end; });
    }

    function shift(iso, delta) {
      var parts = iso.split("-");
      var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      date.setUTCDate(date.getUTCDate() + delta);
      return date.toISOString().slice(0, 10);
    }

    function weekday(iso) {
      var parts = iso.split("-");
      return new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))).getUTCDay();
    }

    function pretty(iso, count) {
      var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      var parts = iso.split("-");
      var when = months[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
      if (!count) return when + ": no contributions";
      if (count === 1) return when + ": 1 contribution";
      return when + ": " + count + " contributions";
    }

    function calendarHtml(list) {
      if (!list.length) return '<p class="gh-status">No public contributions in this range.</p>';
      var cells = [];
      var pad = weekday(list[0].date);
      for (var i = 0; i < pad; i++) cells.push(null);
      list.forEach(function (day) { cells.push(day); });
      while (cells.length % 7) cells.push(null);
      var weeks = [];
      for (var c = 0; c < cells.length; c += 7) weeks.push(cells.slice(c, c + 7));
      var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      var monthRow = "";
      var seen = "";
      weeks.forEach(function (week) {
        var first = week.filter(Boolean)[0];
        var key = first ? first.date.slice(0, 7) : "";
        var name = "";
        if (key && key !== seen) {
          name = months[Number(key.slice(5)) - 1];
          seen = key;
        }
        monthRow += '<span class="mlabel">' + name + "</span>";
      });
      var weekHtml = weeks.map(function (week) {
        var inner = week.map(function (day) {
          if (!day) return '<span class="cell empty"></span>';
          var level = String(day.level == null ? 0 : day.level);
          return '<span class="cell" data-level="' + level + '" title="' + pretty(day.date, day.count || 0) + '"></span>';
        }).join("");
        return '<div class="week">' + inner + "</div>";
      }).join("");
      return (
        '<div class="cal-scroll">' +
          '<div class="months">' + monthRow + "</div>" +
          '<div class="cal-body">' +
            '<div class="dows" aria-hidden="true"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>' +
            '<div class="weeks">' + weekHtml + "</div>" +
          "</div>" +
        "</div>"
      );
    }
  } catch (e) {}
})();
