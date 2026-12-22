/* Shared navigation interactions. */
(() => {
  const navbar = document.getElementById("navbar-container");
  const sections = Array.from(document.querySelectorAll("[data-scroll-index]"));
  const isHome = document.body.classList.contains("home-page");

  function setMenuOpen(isOpen) {
    navbar.querySelector(".navbar-collapse")?.classList.toggle("show", isOpen);
    navbar.querySelector(".navbar-toggler")?.setAttribute("aria-expanded", String(isOpen));
  }

  function closeDropdown() {
    navbar.querySelector(".nav-dropdown-menu.show")?.classList.remove("show");
    navbar.querySelector(".nav-dropdown-toggle")?.setAttribute("aria-expanded", "false");
  }

  function updateActiveNav() {
    if (!isHome || !sections.length) return;
    const offset = navbar.offsetHeight + 36;
    let active = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > offset) break;
      active = section;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      active = sections[sections.length - 1];
    }
    navbar.querySelectorAll("[data-scroll-nav]").forEach(link => {
      if (link.dataset.scrollNav === active.dataset.scrollIndex) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  let scrollPending = false;
  window.addEventListener("scroll", () => {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(() => {
      updateActiveNav();
      scrollPending = false;
    });
  }, { passive: true });

  // The shared navbar is fetched asynchronously and uses the same markup on other pages.
  new MutationObserver(() => {
    navbar.querySelector(".navbar-toggler")?.setAttribute("aria-label", "開啟或關閉導覽選單");
    updateActiveNav();
    if (!isHome) {
      navbar.querySelectorAll('.navbar-nav a[href]:not([href="#"]):not([data-scroll-nav])').forEach(link => {
        if (link.pathname === location.pathname && link.origin === location.origin) {
          link.setAttribute("aria-current", "page");
        }
      });
    }
  }).observe(navbar, { childList: true, subtree: true });

  navbar.addEventListener("click", event => {
    const toggle = event.target.closest(".navbar-toggler");
    const dropdownToggle = event.target.closest(".nav-dropdown-toggle");
    if (toggle) {
      const isOpen = toggle.getAttribute("aria-expanded") !== "true";
      setMenuOpen(isOpen);
      if (!isOpen) closeDropdown();
    } else if (dropdownToggle) {
      event.preventDefault();
      const isOpen = dropdownToggle.getAttribute("aria-expanded") !== "true";
      dropdownToggle.setAttribute("aria-expanded", String(isOpen));
      dropdownToggle.nextElementSibling?.classList.toggle("show", isOpen);
    } else if (event.target.closest("a")) {
      closeDropdown();
      setMenuOpen(false);
    }
  });

  document.addEventListener("click", event => {
    if (!navbar.contains(event.target)) {
      closeDropdown();
      setMenuOpen(false);
    } else if (!event.target.closest(".nav-dropdown")) {
      closeDropdown();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const dropdown = navbar.querySelector('.nav-dropdown-toggle[aria-expanded="true"]');
    const menu = navbar.querySelector('.navbar-toggler[aria-expanded="true"]');
    if (dropdown) {
      closeDropdown();
      dropdown.focus();
    } else if (menu) {
      setMenuOpen(false);
      menu.focus();
    }
  });

  window.matchMedia("(min-width: 1200px)").addEventListener("change", () => {
    setMenuOpen(false);
    closeDropdown();
  });
})();
