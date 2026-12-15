const header = document.querySelector(".site-header");
const navigation = document.querySelector(".main-nav");
const menuToggle = document.querySelector(".menu-toggle");
const mobile = matchMedia("(max-width: 700px)");
const navigationLinks = [...navigation.querySelectorAll('a[href^="#"]')];
const navigationSections = navigationLinks.map(link => document.querySelector(link.hash));
const currentPageLink = navigation.querySelector('a[aria-current="page"]');
const hero = document.querySelector(".hero");
const backTop = document.querySelector(".back-top");
let activeLink = currentPageLink;
let scrollFrame = 0;

function setMenu(open) {
  navigation.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  if (!open) {
    for (const group of navigation.querySelectorAll(".nav-group[open]")) group.open = false;
  }
}

function updateNavigation() {
  scrollFrame = 0;
  const headerBottom = header.getBoundingClientRect().bottom;
  const readingLine = headerBottom + Math.min(window.innerHeight * 0.2, 120);
  const bounds = navigationSections.map(section => section.getBoundingClientRect());
  const hashIndex = navigationLinks.findIndex(link => link.hash === location.hash);
  const hashSection = bounds[hashIndex];
  const onReadingLine = ({ top, bottom }) => top <= readingLine && bottom > readingLine;
  const isVisible = ({ top, bottom, height }) => {
    const visibleHeight = Math.min(bottom, window.innerHeight) - Math.max(top, headerBottom);
    return visibleHeight >= Math.min(height * 0.35, 180);
  };
  const readingIndex = hashSection && onReadingLine(hashSection) ? hashIndex : bounds.findIndex(onReadingLine);
  const visibleIndex = hashSection && isVisible(hashSection) ? hashIndex : bounds.findIndex(isVisible);
  const sectionLink = navigationLinks[readingIndex === -1 ? visibleIndex : readingIndex];
  const currentLink = !location.hash && window.scrollY === 0 ? currentPageLink : sectionLink ?? currentPageLink;

  if (currentLink !== activeLink) {
    activeLink?.removeAttribute("aria-current");
    currentLink?.setAttribute("aria-current", currentLink === currentPageLink ? "page" : "location");
    activeLink = currentLink;
  }

  backTop.hidden = hero
    ? hero.getBoundingClientRect().bottom > headerBottom
    : window.scrollY < window.innerHeight / 2;
}

function scheduleNavigationUpdate() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation);
}

function observeSectionEntrances() {
  if (typeof IntersectionObserver !== "function") return;

  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      if (!target.contains(document.activeElement)) target.classList.add("has-entered");
      observer.unobserve(target);
    }
  });

  for (const section of document.querySelectorAll("[data-entrance]")) {
    if (section.getBoundingClientRect().top >= window.innerHeight) observer.observe(section);
  }
}

menuToggle.hidden = false;
document.body.classList.add("menu-ready");
menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") === "false"));

navigation.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  setMenu(false);
  navigationSections[navigationLinks.indexOf(link)]?.focus({ preventScroll: true });
});

document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;

  const group = navigation.querySelector(".nav-group[open]");
  if (group) {
    const focusWasInside = group.contains(document.activeElement);
    group.open = false;
    if (focusWasInside) group.querySelector("summary").focus();
  } else if (menuToggle.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuToggle.focus();
  }
});

document.addEventListener("click", event => {
  if (header.contains(event.target)) return;

  if (mobile.matches && navigation.contains(document.activeElement)) {
    menuToggle.focus({ preventScroll: true });
  }
  setMenu(false);
});

backTop.addEventListener("click", () => header.querySelector(".brand").focus({ preventScroll: true }));
mobile.addEventListener("change", () => setMenu(false));
window.addEventListener("scroll", scheduleNavigationUpdate, { passive: true });
window.addEventListener("resize", scheduleNavigationUpdate);
window.addEventListener("pageshow", scheduleNavigationUpdate);
window.addEventListener("hashchange", scheduleNavigationUpdate);
document.fonts.ready.then(scheduleNavigationUpdate);
updateNavigation();
observeSectionEntrances();

function enablePqrDraft() {
  const pqrForm = document.querySelector("#pqr-form");
  if (!pqrForm) return;

  const pqrDraft = pqrForm.querySelector(".pqr-draft");
  const draftText = pqrDraft.querySelector("textarea");

  pqrForm.addEventListener("input", event => {
    if (event.target.validity?.customError) event.target.setCustomValidity("");
    pqrDraft.hidden = true;
  });

  pqrForm.addEventListener("submit", event => {
    event.preventDefault();
    const { tipo, correo, asunto, mensaje } = pqrForm.elements;

    for (const field of [asunto, mensaje]) {
      if (field.value.trim()) continue;
      field.setCustomValidity("Completa este campo.");
      field.reportValidity();
      return;
    }

    const lines = [`Tipo: ${tipo.value}`, `Asunto: ${asunto.value.trim()}`];
    if (correo.value) lines.push(`Correo: ${correo.value}`);
    draftText.value = [...lines, "", mensaje.value.trim()].join("\n");
    pqrDraft.hidden = false;
    draftText.focus();
    draftText.select();
  });

  pqrForm.querySelector("fieldset").disabled = false;
}

enablePqrDraft();

function enableHelpSearch() {
  const search = document.querySelector(".help-search");
  if (!search) return;

  const input = search.querySelector("input");
  const clearButton = search.querySelector("button");
  const status = search.querySelector('[role="status"]');
  const grid = document.getElementById(input.getAttribute("aria-controls"));
  const normalize = text => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const groups = Array.from(grid.children, section => ({
    section,
    questions: Array.from(section.querySelectorAll("details"), element => ({
      element,
      text: normalize(`${element.textContent} ${element.dataset.searchTerms ?? ""}`),
    })),
  }));

  function filterQuestions() {
    const query = normalize(input.value).trim();
    const terms = query ? query.split(/\s+/) : [];
    let total = 0;

    for (const { section, questions } of groups) {
      let matches = 0;
      for (const { element, text } of questions) {
        const match = terms.every(term => text.includes(term));
        element.hidden = !match;
        if (match) matches += 1;
      }
      section.hidden = matches === 0;
      total += matches;
    }

    clearButton.hidden = !input.value;
    if (!query) status.textContent = "";
    else if (total === 0) status.textContent = "No encontramos preguntas. Prueba con otras palabras.";
    else status.textContent = total === 1 ? "1 pregunta encontrada." : `${total} preguntas encontradas.`;
    scheduleNavigationUpdate();
  }

  function restoreGroup(hash) {
    const target = document.getElementById(hash.slice(1));
    if (!target?.hidden || !grid.contains(target)) return;

    input.value = "";
    filterQuestions();
    return target;
  }

  input.addEventListener("input", filterQuestions);
  clearButton.addEventListener("click", () => {
    input.value = "";
    filterQuestions();
    input.focus();
  });
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) restoreGroup(link.hash);
  }, { capture: true });
  window.addEventListener("hashchange", () => restoreGroup(location.hash)?.scrollIntoView());
  filterQuestions();
  search.hidden = false;
}

function enableWhatsappLink() {
  const link = document.querySelector("[data-whatsapp-number]");
  const number = link?.dataset.whatsappNumber.replace(/[\s()+-]/g, "");
  if (!number || !/^[1-9]\d{6,14}$/.test(number)) return;

  link.href = `https://wa.me/${number}`;
  link.removeAttribute("aria-disabled");
  link.setAttribute("aria-describedby", "whatsapp-horario");
  document.getElementById("whatsapp-pendiente").hidden = true;
}

enableHelpSearch();
enableWhatsappLink();
