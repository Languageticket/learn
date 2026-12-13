/* LanguageTicket Learn — Accessible TOC & Navigation Helper */
(function () {
  const tocList = document.getElementById('lt-toc-list');
  const mobileSelect = document.getElementById('lt-mobile-toc-select');
  const headings = Array.from(document.querySelectorAll('.lt-prose h2'));

  if (!headings.length) {
    const tocCard = document.querySelector('.lt-side-card--toc');
    if (tocCard) tocCard.style.display = 'none';
    const mobileToc = document.querySelector('.lt-mobile-toc');
    if (mobileToc) mobileToc.style.display = 'none';
    return;
  }

  headings.forEach((h2, idx) => {
    if (!h2.id) {
      h2.id = 'section-' + (idx + 1) + '-' + h2.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    if (tocList) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '#' + h2.id;
      a.textContent = h2.textContent;
      li.appendChild(a);
      tocList.appendChild(li);
    }
    if (mobileSelect) {
      const opt = document.createElement('option');
      opt.value = '#' + h2.id;
      opt.textContent = h2.textContent;
      mobileSelect.appendChild(opt);
    }
  });

  if (mobileSelect) {
    mobileSelect.addEventListener('change', function () {
      if (this.value) {
        const target = document.querySelector(this.value);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }
})();
