/* Homepage data-driven section interactions. */
(() => {
  const prefixes = {
    courses: "courses-",
    members: "member-",
    experiences: "ExperienceChange"
  };

  function selectButton(switcher, value) {
    switcher.dataset.activeValue = value;
    switcher.querySelectorAll("button[data-value]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.value === value));
    });
  }

  document.querySelectorAll("[data-switch-group][data-source]").forEach(switcher => {
    new MutationObserver(() => {
      selectButton(switcher, switcher.dataset.activeValue);
    }).observe(switcher, { childList: true });
  });

  async function changePanel(switcher, value) {
    const group = switcher.dataset.switchGroup;
    selectButton(switcher, value);
    if (group === "roles") {
      document.querySelectorAll("[data-role-panel]").forEach(panel => {
        panel.style.display = panel.dataset.rolePanel === value ? "block" : "none";
      });
      return;
    }

    if (group === "experiences") {
      const target = document.getElementById(prefixes[group] + value);
      if (!target) return;

      // Prepare the next year's content while the current year stays visible.
      await SiteData.hydrate(target);
      if (switcher.dataset.activeValue !== value) return;

      document.querySelectorAll('[data-home-panel="experiences"]').forEach(panel => {
        panel.style.display = panel === target ? "block" : "none";
      });
      return;
    }

    return SiteData.showGroup(
      '[data-home-panel="' + group + '"]',
      prefixes[group] + value,
      "block"
    );
  }

  function changeSlide(carousel, index) {
    const slides = Array.from(carousel.querySelectorAll(".carousel-item"));
    if (!slides.length) return;
    const next = (index + slides.length) % slides.length;
    slides.forEach((slide, position) => slide.classList.toggle("active", position === next));
    carousel.querySelectorAll("[data-carousel-index]").forEach(button => {
      const isActive = Number(button.dataset.carouselIndex) === next;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  document.addEventListener("click", event => {
    const switchButton = event.target.closest("button[data-value]");
    if (switchButton) {
      const switcher = switchButton.closest("[data-switch-group]");
      if (switcher) changePanel(switcher, switchButton.dataset.value);
    }

    const carouselButton = event.target.closest("[data-carousel-index], [data-carousel-step]");
    if (carouselButton) {
      const carousel = carouselButton.closest(".news-carousel");
      const current = Array.from(carousel.querySelectorAll(".carousel-item")).findIndex(slide => slide.classList.contains("active"));
      const next = carouselButton.hasAttribute("data-carousel-index")
        ? Number(carouselButton.dataset.carouselIndex)
        : current + Number(carouselButton.dataset.carouselStep);
      changeSlide(carousel, next);
    }
  });

  // Keep the original image interaction behavior for asynchronously loaded photos.
  document.addEventListener("contextmenu", event => {
    if (event.target.matches("img")) event.preventDefault();
  });
  document.addEventListener("dragstart", event => {
    if (event.target.matches("img")) event.preventDefault();
  });
})();
