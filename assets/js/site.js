/* Property Rent Hub: navigation, office enquiry form (to WhatsApp), click tracking and
   small interface motion (header on scroll, smooth answers, phone bar).
   No dependencies. Works without analytics; when GA4 (gtag) or Google Tag Manager
   (dataLayer) is installed, WhatsApp, phone and form events are sent.
   Personal details typed into the form are never sent to analytics. */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var header = doc.querySelector(".site-header");
  var reduceMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  /* ---------------------------------------------------------------- menu */
  var toggle = doc.querySelector(".menu-toggle");
  if (toggle && header) {
    toggle.addEventListener("click", function () {
      var open = header.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      root.classList.toggle("menu-open", open);
    });
  }

  function closeMenus(except) {
    doc.querySelectorAll(".primary-nav details[open]").forEach(function (d) {
      if (d !== except) d.removeAttribute("open");
    });
  }
  doc.addEventListener("click", function (e) {
    var inside = e.target.closest && e.target.closest(".primary-nav details");
    closeMenus(inside);
  });
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeMenus(null);
      if (header && header.classList.contains("nav-open") && toggle) {
        header.classList.remove("nav-open");
        root.classList.remove("menu-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    }
  });

  /* ------------------------------------------------------ header on scroll */
  // Slim header with a shadow after the first bit of scrolling. Two thresholds stop it
  // flickering when someone rests near the top of the page.
  if (header) {
    var slim = false, ticking = false;
    var setSlim = function () {
      ticking = false;
      var y = window.pageYOffset || root.scrollTop || 0;
      if (!slim && y > 24) { slim = true; header.classList.add("is-scrolled"); }
      else if (slim && y < 8) { slim = false; header.classList.remove("is-scrolled"); }
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(setSlim); }
    }, { passive: true });
    setSlim();
  }

  /* ------------------------------------------- smooth FAQ and form details */
  // Answers slide open and closed instead of jumping. Without animation support, or when the
  // device asks for reduced motion, the normal open and close behaviour is left alone.
  doc.querySelectorAll(".faq details, details.more").forEach(function (d) {
    var summary = d.querySelector("summary");
    if (!summary) return;
    var anim = null;
    summary.addEventListener("click", function (e) {
      if (reduceMotion.matches || typeof d.animate !== "function") return;
      e.preventDefault();
      var opening = d.classList.contains("is-closing") || (!d.open && !d.classList.contains("is-opening"));
      var start = d.getBoundingClientRect().height;
      if (anim) { anim.cancel(); anim = null; }
      d.style.overflow = "hidden";
      var end;
      if (opening) {
        d.open = true;
        end = d.getBoundingClientRect().height;
      } else {
        d.open = false;
        end = d.getBoundingClientRect().height;
        d.open = true;
      }
      d.classList.remove("is-opening", "is-closing");
      d.classList.add(opening ? "is-opening" : "is-closing");
      anim = d.animate({ height: [start + "px", end + "px"] }, { duration: 280, easing: "cubic-bezier(.2, .7, .2, 1)" });
      anim.onfinish = function () {
        anim = null;
        d.open = opening;
        d.classList.remove("is-opening", "is-closing");
        d.style.overflow = "";
      };
    });
  });

  /* ------------------------------------------------- phone bar while typing */
  // The Call and WhatsApp bar slides away while a form field has focus, so it never sits
  // over the field or the on-screen keyboard.
  var isField = function (el) {
    return !!el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|submit|button)$/.test(el.type || "");
  };
  doc.addEventListener("focusin", function (e) { if (isField(e.target)) root.classList.add("typing"); });
  doc.addEventListener("focusout", function () {
    window.setTimeout(function () { if (!isField(doc.activeElement)) root.classList.remove("typing"); }, 60);
  });

  /* ------------------------------------------------------------ tracking */
  function track(name, params) {
    try {
      var clean = {};
      for (var k in params) { if (params[k]) clean[k] = params[k]; }
      window.dataLayer = window.dataLayer || [];
      var payload = { event: name };
      for (var j in clean) payload[j] = clean[j];
      window.dataLayer.push(payload);
      if (typeof window.gtag === "function") window.gtag("event", name, clean);
    } catch (err) { /* tracking must never block the visitor */ }
  }
  var pageType = doc.body.getAttribute("data-page-type") || "";

  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a");
    if (!a) return;
    if (a.hasAttribute("data-wa")) {
      track("whatsapp_click", {
        link_placement: a.getAttribute("data-wa"),
        office_area: a.getAttribute("data-area"),
        property_ref: a.getAttribute("data-ref"),
        page_type: pageType
      });
    } else if ((a.getAttribute("href") || "").indexOf("tel:") === 0) {
      track("phone_click", { link_placement: a.getAttribute("data-place"), page_type: pageType });
    } else if ((a.getAttribute("data-place") || "").indexOf("reviews") === 0) {
      track("reviews_click", { link_placement: a.getAttribute("data-place"), page_type: pageType });
    } else if (a.hasAttribute("data-social")) {
      track("social_click", { network: a.getAttribute("data-social"), page_type: pageType });
    }
  });

  /* ------------------------------------------------- enquiry form → WhatsApp */
  function fieldValue(form, el) {
    if (el.tagName === "SELECT") {
      var opt = el.options[el.selectedIndex];
      return el.value ? (opt.getAttribute("data-text") || opt.text) : "";
    }
    return (el.value || "").trim();
  }

  doc.querySelectorAll("form[data-enquiry]").forEach(function (form) {
    var number = form.getAttribute("data-number");
    var source = form.getAttribute("data-source") || "Website";
    var status = form.querySelector("[data-status]");
    var phone = form.elements.phone;

    // A phone number needs at least 7 digits; spaces, +, brackets and dashes are fine.
    function checkPhone() {
      if (!phone) return;
      var digits = (phone.value.match(/[0-9]/g) || []).length;
      phone.setCustomValidity(phone.value && digits < 7 ? "Enter a phone number with the country code, for example +971 50 123 4567" : "");
    }
    if (phone) phone.addEventListener("input", checkPhone);

    function message() {
      var lines = ["*Office enquiry from the Property Rent Hub website*"];
      var office = form.getAttribute("data-office");
      if (office) lines.push("*Office:* " + office);
      form.querySelectorAll("[data-label]").forEach(function (el) {
        var v = fieldValue(form, el);
        if (v) lines.push("*" + el.getAttribute("data-label") + ":* " + v.replace(/\s+/g, " "));
      });
      lines.push("Sent from: " + source);
      lines.push("Ref: " + (form.getAttribute("data-ref") || "WEB-FORM"));
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      checkPhone();
      if (form.checkValidity && !form.checkValidity()) {
        if (form.reportValidity) form.reportValidity();
        return;
      }
      var url = "https://wa.me/" + number + "?text=" + encodeURIComponent(message());
      var area = form.elements.location ? form.elements.location.value : "";
      track("generate_lead", {
        form_name: "office_enquiry",
        link_placement: form.getAttribute("data-placement"),
        office_area: area,
        team_size: form.elements.people ? form.elements.people.value : "",
        office_type: form.elements.type ? form.elements.type.value : "",
        property_ref: form.getAttribute("data-ref-code"),
        page_type: pageType
      });
      track("whatsapp_click", { link_placement: "enquiry-form", office_area: area, page_type: pageType });
      if (status) {
        status.innerHTML = "";
        var p = doc.createElement("p");
        p.style.margin = "0";
        p.appendChild(doc.createTextNode("WhatsApp is opening with your enquiry. Tap Send in WhatsApp so it reaches us. If it did not open, "));
        var a = doc.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "open WhatsApp here";
        p.appendChild(a);
        p.appendChild(doc.createTextNode("."));
        status.appendChild(p);
      }
      // window.open returns null when a pop-up is blocked; then use this tab instead.
      var w = null;
      try { w = window.open(url, "_blank"); } catch (err) { w = null; }
      if (w) {
        try { w.opener = null; } catch (err3) { /* ignore */ }
      } else {
        try { window.location.href = url; } catch (err2) { /* the link in the status message still works */ }
      }
    });
  });
  /* ------------------------------------------- find-an-office bar → WhatsApp */
  doc.querySelectorAll("form[data-find]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var area = form.elements.area;
      var people = form.elements.people;
      var areaText = area && area.value ? area.options[area.selectedIndex].text : "Dubai";
      var peopleText = people && people.value ? people.options[people.selectedIndex].text.toLowerCase() : "";
      var text = "Hello Property Rent Hub, I'm looking for an office in " + areaText +
        (peopleText ? " for " + peopleText : "") + ". Please share the available options.\nRef: WEB-FINDBAR";
      var url = "https://wa.me/" + form.getAttribute("data-number") + "?text=" + encodeURIComponent(text);
      track("generate_lead", {
        form_name: "find_bar", link_placement: "find-bar",
        office_area: area ? area.value : "", team_size: people ? people.value : "", page_type: pageType
      });
      track("whatsapp_click", { link_placement: "find-bar", office_area: area ? area.value : "", page_type: pageType });
      var w = null;
      try { w = window.open(url, "_blank"); } catch (err) { w = null; }
      if (w) {
        try { w.opener = null; } catch (err3) { /* ignore */ }
      } else {
        try { window.location.href = url; } catch (err2) { /* nothing else to try */ }
      }
    });
  });
})();
