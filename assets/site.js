// Amber House India website: light/dark switch, things appearing as you scroll, and the photo viewer.
(() => {
  const root = document.documentElement;

  // Light or dark: dark unless the visitor chose light (remembered on this device).
  const toggle = document.querySelector(".theme-toggle");
  const paint = () => {
    const dark = root.dataset.theme !== "light";
    if (toggle) {
      toggle.textContent = dark ? "☀" : "☾";
      toggle.setAttribute("aria-label", dark ? "Switch to the light version" : "Switch to the dark version");
    }
  };
  paint();
  toggle?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
    paint();
  });

  // Each picture and its information come into view as you scroll to them.
  const reveal = document.querySelectorAll(".reveal, .story-pic");
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          seen.unobserve(entry.target);
        }
      }
    }, { threshold: 0.15 });
    reveal.forEach((el) => seen.observe(el));
  } else {
    reveal.forEach((el) => el.classList.add("in"));
  }

  // Newsletter: the email is sent to newsletter.php, which keeps it in a private list.
  for (const form of document.querySelectorAll(".newsletter-form")) {
    const message = form.parentElement.querySelector(".newsletter-msg");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.mailto) {
        // no sign-up program on this hosting: the visitor's email app opens with the request ready to send
        const email = form.elements.email.value.trim();
        const body = `Please add me to the Amber House India newsletter.\n\nMy email: ${email}`;
        window.location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent("Newsletter sign-up")}&body=${encodeURIComponent(body)}`;
        message.textContent = "Your email app is opening: press Send and you are on our list. Thank you!";
        return;
      }
      const button = form.querySelector("button");
      button.disabled = true;
      message.textContent = "Sending…";
      try {
        const response = await fetch(form.action, { method: "POST", body: new FormData(form) });
        const result = await response.json();
        message.textContent = result.message;
        if (result.ok) form.reset();
      } catch {
        message.textContent = "Couldn't send just now. Please try again, or message us on WhatsApp.";
      } finally {
        button.disabled = false;
      }
    });
  }

  // Photo viewer: tap a photo to see it large with its code; arrows, keys or a swipe for the next one.
  const list = document.getElementById("photos");
  const box = document.querySelector(".lightbox");
  if (!list || !box) return;
  const photos = JSON.parse(list.textContent);
  const wa = box.dataset.wa;
  const img = box.querySelector("img");
  const caption = box.querySelector("figcaption");
  let current = 0;
  let startX = null;

  const show = (i) => {
    current = (i + photos.length) % photos.length;
    const p = photos[current];
    img.src = p.src;
    img.alt = p.caption;
    caption.replaceChildren();
    const code = document.createElement("b");
    code.textContent = p.code;
    const text = document.createElement("span");
    text.textContent = `${p.caption} · ${current + 1} / ${photos.length}`;
    caption.append(code, text);
    if (wa) {
      const ask = document.createElement("a");
      ask.className = "lb-ask";
      ask.href = `https://wa.me/${wa}?text=${encodeURIComponent(`Hello Amber House India, I would like to ask about photo ${p.code} (${p.caption}). Dates: , Guests: `)}`;
      ask.target = "_blank";
      ask.rel = "noopener";
      ask.textContent = `Ask about ${p.code} on WhatsApp`;
      caption.append(ask);
    }
    new Image().src = photos[(current + 1) % photos.length].src;
  };

  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-photo]");
    if (!opener) return;
    show(Number(opener.dataset.photo));
    box.showModal();
  });
  box.querySelector(".lb-close").addEventListener("click", () => box.close());
  box.querySelector(".lb-prev").addEventListener("click", () => show(current - 1));
  box.querySelector(".lb-next").addEventListener("click", () => show(current + 1));
  box.addEventListener("click", (event) => {
    if (event.target === box) box.close();
  });
  box.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
  box.addEventListener("touchstart", (event) => { startX = event.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (event) => {
    if (startX === null) return;
    const moved = event.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(moved) > 50) show(current + (moved < 0 ? 1 : -1));
  });
})();
