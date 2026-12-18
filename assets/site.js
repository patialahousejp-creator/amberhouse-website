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

  // The menu on phones and tablets: the button opens it under the header; a choice, Escape or a tap elsewhere closes it.
  const header = document.querySelector(".site-header");
  const menuButton = document.querySelector(".menu-toggle");
  const setMenu = (open) => {
    header.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
  };
  if (header && menuButton) {
    menuButton.addEventListener("click", () => setMenu(!header.classList.contains("open")));
    header.querySelectorAll(".nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && header.classList.contains("open")) { setMenu(false); menuButton.focus(); }
    });
    document.addEventListener("click", (event) => {
      if (header.classList.contains("open") && !header.contains(event.target)) setMenu(false);
    });
  }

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

  // Contact page: the enquiry opens WhatsApp with the guest's message already written; nothing is sent or saved
  // by this website.
  const enquiry = document.querySelector(".enquiry");
  if (enquiry) {
    const f = enquiry.elements;
    const note = enquiry.querySelector(".rv-msg");
    const today = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    f.from.min = iso(today);
    f.to.min = iso(today);
    f.from.addEventListener("change", () => {
      f.to.min = f.from.value || iso(today);
      if (f.to.value && f.to.value < f.to.min) f.to.value = "";
    });
    const long = (value) => new Date(`${value}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    enquiry.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = f.name.value.trim();
      if (!name) {
        note.textContent = "Please write your name.";
        f.name.focus();
        return;
      }
      note.textContent = "";
      const lines = ["Hello Amber House India, I would like to book a farm stay.", `Name: ${name}`,
        `Farm: ${f.farm.value || "Not sure yet"}`];
      if (f.from.value) lines.push(`Dates: ${long(f.from.value)}${f.to.value ? ` to ${long(f.to.value)}` : ""}`);
      if (f.stay.value) lines.push(`Guests staying the night: ${f.stay.value}`);
      if (f.party.value) lines.push(`Party guests: ${f.party.value}`);
      if (f.occasion.value) lines.push(`Occasion: ${f.occasion.value}`);
      if (f.note.value.trim()) lines.push(f.note.value.trim());
      window.open(`https://wa.me/${enquiry.dataset.wa}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
    });
  }

  // Guest reviews, from AmberHouse OS: the saved copy first (at once), then the newest from the app, which can
  // take up to a minute to wake up. A review's text is only ever put on the page as text.
  const reviewBox = document.querySelector(".review-box");
  const reviewSections = document.querySelectorAll(".reviews");
  if (reviewBox) {
    const API = reviewBox.dataset.api;
    const farmKeys = JSON.parse(document.getElementById("farm-keys")?.textContent || "{}");
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
      "October", "November", "December"];
    const stars = (n) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);
    const monthName = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1].slice(0, 3)} ${ym.slice(0, 4)}`;
    const make = (tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text) el.textContent = text;
      return el;
    };
    let latest = null;
    let fromApp = false;

    const card = (r, withFarm) => {
      const el = make("article", "rv-card");
      const top = make("div", "rv-top");
      const shown = make("span", "rv-stars-show", stars(r.rating));
      shown.setAttribute("role", "img");
      shown.setAttribute("aria-label", `${r.rating} out of 5 stars`);
      top.append(shown);
      if (r.verified) top.append(make("span", "rv-badge", "✓ Verified stay"));
      const by = make("p", "rv-by");
      by.append(make("b", "", r.name));
      const bits = [r.place, r.stayMonth ? `stayed ${monthName(r.stayMonth)}` : ""].filter(Boolean);
      if (bits.length) by.append(` · ${bits.join(" · ")}`);
      const farm = farmKeys[r.farm];
      if (withFarm && farm) {
        const link = make("a", "", farm.name);
        link.href = farm.url;
        by.append(" · ", link);
      }
      el.append(top, make("p", "rv-body", r.body), by);
      return el;
    };

    const render = () => {
      if (!latest || !Array.isArray(latest.reviews)) return;
      for (const section of reviewSections) {
        const farm = section.dataset.farm;
        const list = latest.reviews.filter((r) => (farm ? r.farm === farm : farmKeys[r.farm]));
        const count = list.length;
        const average = count ? list.reduce((sum, r) => sum + r.rating, 0) / count : 0;
        const summary = section.querySelector(".rv-summary");
        summary.hidden = count === 0;
        summary.textContent = count
          ? `${stars(Math.round(average))}   ${average.toFixed(1)} out of 5 · ${count} review${count === 1 ? "" : "s"}`
          : "";
        section.querySelector(".rv-empty").hidden = count > 0;
        const all = section.dataset.all === "1";
        const more = section.querySelector(".rv-more");
        more.hidden = all || count <= 6;
        more.textContent = `Show all ${count} reviews`;
        section.querySelector(".rv-list").replaceChildren(...list.slice(0, all ? count : 6).map((r) => card(r, !farm)));
      }
    };

    const loadFromApp = (fresh) =>
      fetch(API, fresh ? { cache: "no-cache" } : {})
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.reviews)) {
            fromApp = true;
            latest = data;
            render();
          }
        })
        .catch(() => {});

    if (reviewSections.length) {
      fetch(reviewBox.dataset.saved, { cache: "no-cache" })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data && !fromApp) {
            latest = data;
            render();
          }
        })
        .catch(() => {});
      for (const section of reviewSections) {
        section.querySelector(".rv-more").addEventListener("click", () => {
          section.dataset.all = "1";
          render();
        });
        // the Reviews page: one farm at a time (its "Write a review" then starts with that farm chosen)
        const filters = section.querySelectorAll("[data-filter]");
        for (const button of filters) {
          button.addEventListener("click", () => {
            section.dataset.farm = button.dataset.filter;
            for (const other of filters) other.setAttribute("aria-pressed", String(other === button));
            const write = section.querySelector("[data-review]");
            if (write) write.dataset.review = button.dataset.filter;
            render();
          });
        }
      }
    }
    // Asking for the reviews also wakes the app, so a review written now is sent quickly.
    loadFromApp(false);

    const form = reviewBox.querySelector("form");
    const f = form.elements;
    const message = reviewBox.querySelector(".rv-msg");
    const word = reviewBox.querySelector(".rv-star-word");
    const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
    const today = new Date();
    for (let i = 0; i < 36; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      f.stayMonth.append(new Option(`${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`));
    }
    form.addEventListener("change", (event) => {
      if (event.target.name === "rating") word.textContent = WORDS[Number(event.target.value)];
    });
    document.addEventListener("click", (event) => {
      const opener = event.target.closest("[data-review]");
      if (!opener) return;
      if (opener.dataset.review) f.farm.value = opener.dataset.review;
      message.textContent = "";
      reviewBox.showModal();
    });
    reviewBox.querySelector(".rv-close").addEventListener("click", () => reviewBox.close());
    // amberhouseindia.com/review (or #write-review) opens the form straight away.
    if (location.hash === "#write-review") reviewBox.showModal();
    reviewBox.addEventListener("close", () => {
      if (location.hash === "#write-review") history.replaceState(null, "", location.pathname + location.search);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const rating = form.querySelector('input[name="rating"]:checked');
      const problem =
        (!f.farm.value && [f.farm, "Please choose the farm you stayed at."]) ||
        (!rating && [form.querySelector('input[name="rating"]'), "Please give 1 to 5 stars."]) ||
        (f.body.value.trim().length < 20 && [f.body, "Please write at least a few lines (20 letters or more)."]) ||
        (f.name.value.trim().length < 2 && [f.name, "Please write your name."]) ||
        (f.phone.value.replace(/\D/g, "").length < 10 && [f.phone, "Please enter the phone number you booked with."]) ||
        (!f.consent.checked && [f.consent, "Please tick the box so we may show your review."]);
      if (problem) {
        message.textContent = problem[1];
        problem[0].focus();
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      message.textContent = "Sending… This can take up to a minute if our booking system was resting.";
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 100000);
      try {
        const response = await fetch(API, {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: stop.signal,
          body: JSON.stringify({
            farm: f.farm.value,
            rating: Number(rating.value),
            body: f.body.value,
            name: f.name.value,
            place: f.place.value,
            stayMonth: f.stayMonth.value,
            phone: f.phone.value,
            consent: f.consent.checked,
            website: f.leave_empty.value,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.ok) {
          form.reset();
          word.textContent = "";
          if (result.status === "PUBLISHED") {
            message.textContent = "Thank you! We found your stay, so your review is on the website now, marked ✓ Verified stay.";
            loadFromApp(true);
          } else {
            message.textContent = "Thank you! Your review will appear once we have read it. (The phone number didn't match a stay at this farm.)";
          }
        } else {
          const field = result.error?.details?.fields?.[0];
          message.textContent = field?.message || result.error?.message || "Couldn't send just now. Please try again in a minute.";
          if (field && f[field.field]?.focus) f[field.field].focus();
        }
      } catch {
        message.textContent = "Couldn't send just now. Please try again in a minute, or send us your review on WhatsApp.";
      } finally {
        clearTimeout(timer);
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
