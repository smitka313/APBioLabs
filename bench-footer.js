/* Shared site branding and privacy copy. Reports and printable directions keep their layout. */
(function () {
  'use strict';
  var script = document.currentScript;
  if (!script || !script.src) return;
  var base = new URL('.', script.src);

  function linkTo(path) { return new URL(path, base).href; }
  // The course bar shrinks a little once the page is scrolled (style.css uses html[data-scrolled]).
  function trackScroll() {
    var root = document.documentElement, ticking = false;
    // Shrink after 64 px, grow back below 16 px. The bar changes height by about 12 px, and the browser's scroll
    // anchoring moves the page by that much, so a single threshold flipped back and forth every frame (visible
    // jitter, and buttons that never stop moving). A 48 px dead zone is wider than the shift, so it settles.
    function update() {
      ticking = false;
      var y = window.scrollY, on = root.hasAttribute('data-scrolled');
      if (!on && y > 64) root.setAttribute('data-scrolled', '');
      else if (on && y < 16) root.removeAttribute('data-scrolled');
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
  trackScroll();
  function activityMasthead() {
    var slug = location.pathname.split('/').filter(Boolean).pop() || '';
    var ap = /^lab(?:0[1-9]|1[0-3])(?:\.html)?$/i.test(slug);
    var ose = slug.match(/^openscied-b([1-5])-[a-z0-9-]+(?:\.html)?$/i);
    if ((!ap && !ose) || document.querySelector('.bench-activity-bar')) return;
    var header = document.createElement('header');
    header.className = 'bench-activity-bar';
    header.setAttribute('aria-label', 'Biology Lab Bench');
    var wrap = document.createElement('div');
    wrap.className = 'bench-activity-inner';
    var home = document.createElement('a');
    home.className = 'bench-activity-home';
    home.href = linkTo('index.html');
    home.setAttribute('aria-label', 'Biology Lab Bench home');
    ['light', 'dark'].forEach(function (theme) {
      var logo = document.createElement('img');
      logo.className = 'bench-footer-' + theme;
      logo.src = linkTo('assets/biology-lab-bench-logo' + (theme === 'dark' ? '-dark' : '') + '.svg');
      logo.alt = '';
      logo.width = 550;
      logo.height = 144;
      home.appendChild(logo);
    });
    var course = document.createElement('a');
    course.href = linkTo(ap ? 'ap-biology.html' : 'openscied-dashboard.html');
    course.className = 'bench-activity-course';
    course.textContent = ap ? 'AP Biology labs' : 'Biology Companion Activities · Unit ' + ose[1];
    var help = document.createElement('a');
    help.className = 'bench-activity-course';
    help.textContent = 'Saving & help';
    help.href = linkTo('privacy-help.html#saving');
    wrap.append(home, course, help);
    header.appendChild(wrap);
    // Keep the existing skip link the first keyboard stop.
    var skip = Array.from(document.body.children).find(function (el) {
      return el.matches('a.skip-link, a[class$="-skip"]');
    });
    if (skip) skip.after(header); else document.body.prepend(header);
  }

  function privacyCopy(wrap) {
    if (!document.querySelector('script[data-goatcounter]')) return;
    var standard = 'This site counts page visits without cookies. Student names and answers stay in this browser unless you choose to share them.';
    var found = false;
    var variants = /This site counts anonymous page visits (?:with GoatCounter \(no cookies\)|without cookies)\. Nothing you type, including your name and answers, is sent anywhere\.|(?:Analytics count page visits only|Anonymous page visits (?:only|are counted without cookies))\./gi;
    wrap.querySelectorAll('p').forEach(function (p) {
      // Update copy without replacing credits, links or other footer markup.
      var nodes = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (var node = nodes.nextNode(); node; node = nodes.nextNode()) {
        node.nodeValue = node.nodeValue.replace(variants, function () {
          if (found) return '';
          found = true;
          return standard;
        });
      }
      if (!p.textContent.trim() && !p.children.length) p.remove();
    });
    if (!found && !wrap.textContent.includes(standard)) {
      var line = document.createElement('p');
      line.textContent = standard;
      wrap.appendChild(line);
    }
  }

  // Keep source and trademark copy intact; add only site-wide links that a page lacks.
  function footerLinks(wrap) {
    var licenseUrl = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
    if (!wrap.querySelector('a[href^="' + licenseUrl + '"]')) {
      var legal = document.createElement('p');
      var license = document.createElement('a');
      license.href = licenseUrl;
      license.rel = 'license';
      license.textContent = 'CC BY-NC-SA 4.0';
      legal.append('Original Biology Lab Bench content is licensed under ', license, '.');
      wrap.appendChild(legal);
    }
    if (!wrap.querySelector('a[href$="privacy-help.html"], a[href$="/privacy-help"]')) {
      var support = document.createElement('p');
      support.className = 'bench-footer-support';
      var help = document.createElement('a');
      help.href = linkTo('privacy-help.html');
      help.textContent = 'Privacy & Help';
      support.appendChild(help);
      wrap.appendChild(support);
    }
  }

  function signature() {
    activityMasthead();
    if (document.querySelector('.bench-footer-home')) return;
    // A nested article or report footer is not the site-wide footer.
    var footer = document.querySelector('footer.site-footer') || document.querySelector('body > footer') || document.querySelector('body > main > footer');
    if (!footer) {
      footer = document.createElement('footer');
      footer.className = 'bench-footer-created';
      var credit = document.createElement('p');
      credit.textContent = 'Created by Robert Smitka. Licensed under ';
      var license = document.createElement('a');
      license.href = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
      license.rel = 'license';
      license.textContent = 'CC BY-NC-SA 4.0';
      credit.append(license, '.');
      footer.appendChild(credit);
      document.body.appendChild(footer);
    }

    // Self-contained for worksheet and teacher pages that do not use style.css.
    var styles = document.createElement('style');
    styles.textContent = [
      // Apply the same screen layout to native, legacy, and generated footers, not to reports.
      '@media screen{footer[data-bench-site-footer]{--bench-footer-bg:#f5f4eb;--bench-footer-ink:#35564a;--bench-footer-link:#154d3c;--bench-footer-border:#cdd5c6;--bench-footer-focus:#397c5c;box-sizing:border-box;width:100%;max-width:none;margin:1.5rem 0 0;padding:1.4rem max(clamp(16px,4vw,32px),calc((100% - 1088px)/2)) 1.65rem;background:var(--bench-footer-bg);border-top:1px solid var(--bench-footer-border);color:var(--bench-footer-ink);font:normal .875rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}',
      'footer[data-bench-site-footer] > [data-bench-footer-inner]{display:grid;gap:.35rem;min-width:0;width:100%;max-width:none;margin:0;padding:0}',
      'footer[data-bench-site-footer] p{margin:.35rem 0 0;padding:0;color:inherit;font:inherit}',
      'footer[data-bench-site-footer] > [data-bench-footer-inner] > p{margin:0}',
      'footer[data-bench-site-footer] a:not(.bench-footer-home){color:var(--bench-footer-link);text-decoration:underline;text-underline-offset:.14em}',
      'footer[data-bench-site-footer] a:focus-visible{outline:3px solid var(--bench-footer-focus);outline-offset:3px}',
      'footer[data-bench-site-footer] .bench-footer-support a{display:inline-flex;align-items:center;min-height:24px}',
      ':root[data-theme=dark] footer[data-bench-site-footer]{--bench-footer-bg:#162821;--bench-footer-ink:#c2d5cc;--bench-footer-link:#ade0c6;--bench-footer-border:#3e554a;--bench-footer-focus:#9bd0b6}',
      '@media(prefers-color-scheme:dark){:root:not([data-theme=light]) footer[data-bench-site-footer]{--bench-footer-bg:#162821;--bench-footer-ink:#c2d5cc;--bench-footer-link:#ade0c6;--bench-footer-border:#3e554a;--bench-footer-focus:#9bd0b6}}}',
      'a.bench-footer-home{display:block;width:min(196px,100%);min-height:35px;margin-block:0 .65rem;line-height:0}',
      'a.bench-footer-home:focus-visible{outline:3px solid var(--accent,#397c5c);outline-offset:3px}',
      '.bench-footer-home img{display:block;width:100%;height:auto;max-width:100%;margin:0;padding:0;border:0}',
      '.bench-footer-home .bench-footer-dark,:root[data-theme=dark] .bench-footer-home .bench-footer-light{display:none}',
      ':root[data-theme=dark] .bench-footer-home .bench-footer-dark{display:block}',
      '@media(prefers-color-scheme:dark){:root:not([data-theme=light]) footer[data-bench-site-footer] .bench-footer-light{display:none}:root:not([data-theme=light]) footer[data-bench-site-footer] .bench-footer-dark{display:block}}',
      '@media print{.bench-footer-home,.bench-footer-support,.bench-footer-created{display:none!important}}'
    ].join('\n');
    document.head.appendChild(styles);

    var home = document.createElement('a');
    home.className = 'bench-footer-home';
    home.href = linkTo('index.html');
    home.setAttribute('aria-label', 'Return to the Biology Lab Bench welcome page');
    ['light', 'dark'].forEach(function (theme) {
      var mark = document.createElement('img');
      mark.className = 'bench-footer-' + theme;
      mark.src = linkTo('assets/biology-lab-bench-logo' + (theme === 'dark' ? '-dark' : '') + '.svg');
      mark.alt = '';
      mark.width = 550;
      mark.height = 144;
      mark.loading = 'lazy';
      mark.decoding = 'async';
      home.appendChild(mark);
    });
    footer.setAttribute('data-bench-site-footer', '');
    var wrap = footer.querySelector('.wrap') || footer;
    if (wrap !== footer) wrap.setAttribute('data-bench-footer-inner', '');
    wrap.prepend(home);
    privacyCopy(wrap);
    footerLinks(wrap);

    var address = 'hello@biologylabbench.com';
    if (!wrap.querySelector('a[href^="mailto:' + address + '"]')) {
      var contactLine = document.createElement('p');
      var contact = document.createElement('a');
      contact.href = 'mailto:' + address;
      contact.textContent = 'Contact: ' + address;
      contactLine.appendChild(contact);
      wrap.appendChild(contactLine);
    }

    // Keep reply guidance beside the footer and any feedback or teacher-access address.
    var contactParagraphs = new Set();
    document.querySelectorAll('p > a[href^="mailto:' + address + '"]').forEach(function (link) {
      var paragraph = link.parentElement;
      if (contactParagraphs.has(paragraph) || (paragraph.nextElementSibling && paragraph.nextElementSibling.classList.contains('bench-contact-note'))) return;
      contactParagraphs.add(paragraph);
      var note = document.createElement('p');
      note.className = 'bench-contact-note';
      note.textContent = 'Waiting for a reply? Please check your spam or junk folder for a message from ' + address + '.';
      paragraph.after(note);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', signature, { once: true });
  else signature();
}());
