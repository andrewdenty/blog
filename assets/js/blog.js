/* Thoughts on design — the blog's own interactions, loaded after the
   portfolio's site.js (the light/dark switch, the footer's sky, the pointer
   badge) and before its lightbox.js.
   - Pictures: one that only links to itself is handed to the lightbox.
   - Code: each block gets a quiet Copy in its corner.
   - Comments: Disqus loads as the reader gets near it, not with the page.
   Every page reads and works without any of it. (The list of posts needs
   none: its pictures are all blog.css.)
*/
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- Pictures ---------- */

  // The lightbox leaves a picture inside a link to its link. Some posts wrap
  // a picture in a link to the same file, the old way to open it larger, so
  // take that link away and let the lightbox open it. A picture that links
  // somewhere else keeps its link.
  function sameFile(a, b) {
    try {
      return new URL(a, window.location.href).pathname === new URL(b, window.location.href).pathname;
    } catch (error) {
      return false;
    }
  }

  document.querySelectorAll('.post-body a > img').forEach(function (img) {
    var link = img.parentNode;
    if (link.childNodes.length === 1 && sameFile(link.getAttribute('href'), img.getAttribute('src'))) {
      link.parentNode.replaceChild(img, link);
    }
  });

  /* ---------- Copy code ---------- */

  // Older API, but it still works in places the async clipboard is blocked
  // (some in-app browsers).
  function legacyCopy(text) {
    var field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '0';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    var copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(field);
    return copied;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        if (!legacyCopy(text)) throw new Error('Copy failed');
      });
    }
    return legacyCopy(text) ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
  }

  // "Copy" becomes "Copied" in place, as in the portfolio's pointer badge:
  // "Cop" stays still and only the ending is rewritten. It stays 2 seconds,
  // then turns back only once the pointer has left the block, so it never
  // flips in front of you.
  document.querySelectorAll('.post-body div.highlighter-rouge').forEach(function (block) {
    var code = block.querySelector('code');
    if (!code) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.innerHTML = 'Cop<span class="code-copy-end">y</span>';

    var status = document.createElement('span');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');

    var ending = button.querySelector('.code-copy-end');
    var timer = null;
    var done = false; // "Copied" has had its 2 seconds

    function reset() {
      done = false;
      status.textContent = '';
      ending.classList.remove('is-writing');
      ending.textContent = 'y';
      button.classList.remove('is-copied');
    }

    button.addEventListener('click', function () {
      copyText(code.textContent.replace(/\n$/, '')).then(function () {
        status.textContent = 'Code copied';
        button.classList.add('is-copied');
        ending.textContent = 'ied';
        ending.classList.remove('is-writing');
        void ending.offsetWidth; // start again if it's still writing
        ending.classList.add('is-writing');
        done = false;
        clearTimeout(timer);
        timer = setTimeout(function () {
          done = true;
          if (!block.matches(':hover') && document.activeElement !== button) reset();
        }, 2000);
      }, function () {});
    });

    ending.addEventListener('animationend', function () {
      ending.classList.remove('is-writing');
    });

    block.addEventListener('pointerleave', function () {
      if (done && document.activeElement !== button) reset();
    });

    button.addEventListener('blur', function () {
      if (done && !block.matches(':hover')) reset();
    });

    block.appendChild(button);
    block.appendChild(status);
  });

  /* ---------- Comments ---------- */

  // Disqus is a lot to load, so it waits until the reader is within a screen
  // or so of it (or has followed a link straight to a comment). It picks its
  // own light or dark from the page as it loads, so it's reloaded when the
  // appearance changes.
  (function () {
    var thread = document.getElementById('disqus_thread');
    if (!thread) return;

    var shortname = thread.getAttribute('data-shortname');
    var loaded = false;

    function load() {
      if (loaded || !shortname) return;
      loaded = true;
      var script = document.createElement('script');
      script.src = 'https://' + shortname + '.disqus.com/embed.js';
      script.setAttribute('data-timestamp', String(+new Date()));
      (document.head || document.body).appendChild(script);
    }

    function retheme() {
      if (loaded && window.DISQUS) window.DISQUS.reset({ reload: true });
    }

    if (/^#(comment|disqus)/.test(window.location.hash) || !('IntersectionObserver' in window)) {
      load();
    } else {
      var watcher = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) {
          watcher.disconnect();
          load();
        }
      }, { rootMargin: '800px 0px' });
      watcher.observe(thread);
    }

    if ('MutationObserver' in window) {
      new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    if (dark.addEventListener) dark.addEventListener('change', retheme);
  })();
})();
