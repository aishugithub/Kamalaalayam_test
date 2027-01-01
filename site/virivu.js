// Adds the விரிவுரை (detailed notes, for the family's own study) under each verse's தெளிவுரை.
// Text: content/virivu.json, built by tools/virivu_build.py. THE SWITCH for a public version: delete the virivu.js line in index.html;
// then only the short தெளிவுரை shows. Also do not copy virivu.js and content/virivu.json to the public site.
(async () => {
  const page = document.getElementById('page'); let data;
  try { data = await (await fetch('content/virivu.json')).json(); } catch { return; }   // without it the app works as before
  document.head.insertAdjacentHTML('beforeend', `<style>
    .vtag{align-self:center;font-size:12px;color:#8a5a00;background:#fbe7b4;border-radius:9px;padding:1px 9px;margin-right:4px}
    .vbtn{display:block;margin:4px auto 0;font-size:13px;color:var(--red);min-height:34px}
    .vir{margin-top:16px;border-top:2px solid var(--gold);padding-top:10px;font-size:.86em;line-height:1.75;cursor:auto;text-align:left}
    .vir h3{margin:0;color:var(--brown);font-size:1.12em}
    .vir h4{margin:18px 0 4px;color:var(--red);font-size:1em}
    .vir p{margin:6px 0!important;white-space:normal!important}.vir ul{margin:4px 0;padding-left:1.15em}.vir li{margin:6px 0}
    .vir small{color:var(--soft);font-size:.74em}.vir mark{background:#fff3a8}
    .vir .rev{color:#1f5c33}.vir .chk{color:#a3162a;font-size:.86em}.vir .new{background:#e3ecfa;color:#274b86;border-radius:6px;padding:0 6px}
    .vkey{font-size:12.5px;color:var(--soft)!important;border-top:1px dashed var(--gold);padding-top:8px;margin-top:16px!important}</style>`);
  const E = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const rich = s => E(s).replace(/&lt;(\/?)mark&gt;/g, '<$1mark>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/〔(.+?)〕/g, '<span class="rev">〔$1〕</span>').replace(/\[(சரிபார்க்க.*?)\]/g, '<span class="chk">[$1]</span>')
    .replace(/\{(.+?)\}/g, (_, x) => `<small>(${x.replace(/புதிது/g, '<span class="new">புதிது</span>')})</small>`);
  const html = d => d.parts.map(([h, ls]) => {
    let out = `<h4>${E(h)}</h4>`, open = false;
    for (const l of ls) {
      const li = l.startsWith('- ');
      if (li !== open) { out += li ? '<ul>' : '</ul>'; open = li; }
      out += li ? `<li>${rich(l.slice(2))}</li>` : `<p>${rich(l)}</p>`;
    }
    return out + (open ? '</ul>' : '');
  }).join('') + `<p class="vkey">மூலம்: வி = விளக்கவுரை, ஆ = இலக்கிய ஆய்வு, ந = நயவுரை (எண் = தொகுதி), அறி = நூல் அறிமுகம், போ = நூல் போற்றி, தெ = தெளிவுரை, கே. = ஆசிரியரிடம் கேள்வி எண். <span class="new">புதிது</span> = இப்போது எழுதியது; முன் ஆவணங்களில் இல்லை.</p>`;
  const keyOf = v => v.dataset.n || 'u:' + v.querySelector('p')?.textContent;
  const block = d => `<div class="vir"><h3>விரிவான தெளிவுரை</h3>${html(d)}</div>`;
  // one tap opens both: the short தெளிவுரை (app.js), then the விரிவுரை right below it; they also close together
  function dress() {
    page.querySelectorAll('article.v, .blk').forEach(v => {
      const d = data[keyOf(v)]; if (!d) return;
      const tb = v.querySelector('.tb');
      if (!tb) {                                                    // the துணை lines have no short text: one button of their own
        if (!v.querySelector('.vbtn')) v.insertAdjacentHTML('beforeend', '<button class="vbtn" aria-expanded="false">விரிவுரை ⌄</button>');
        return;
      }
      if (!tb.querySelector('.vtag')) tb.insertAdjacentHTML('afterbegin', '<span class="vtag">விரிவுரை உண்டு</span>');
      const tel = v.querySelector('.tel'), vir = v.querySelector('.vir');
      if (tel && !vir) (v.querySelector('.acts') || tel).insertAdjacentHTML('afterend', block(d));
      if (!tel && vir) { vir.remove(); if (v.getBoundingClientRect().top < 0) v.scrollIntoView(); }   // closed from the end of a long text
    });
  }
  page.addEventListener('click', e => {
    const b = e.target.closest('.vbtn');
    if (b) {
      e.stopPropagation(); const vir = b.parentElement.querySelector('.vir');
      vir ? vir.remove() : b.insertAdjacentHTML('beforebegin', block(data[keyOf(b.parentElement)]));
      b.textContent = vir ? 'விரிவுரை ⌄' : 'மூடு ⌃'; b.setAttribute('aria-expanded', !vir);
      if (vir && b.parentElement.getBoundingClientRect().top < 0) b.parentElement.scrollIntoView();
    } else if (e.target.closest('.vir')) e.stopPropagation();       // reading does not close the verse
  }, true);
  new MutationObserver(dress).observe(page, { childList: true, subtree: true }); dress();
})();
