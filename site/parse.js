// Reads one content file (content/<section>.md). Shared by the reader (app.js) and the audio tap tool.
// Format (see NOTES.md): front matter between --- lines; "## " / "### " headings; "> " lines = a verse
// ("> 17. first line" + its other lines) or unnumbered lines; plain lines after a block = its தெளிவுரை,
// "சொற்பொருள்:" and "ஐயம்:"; "![caption](../images/x.jpg)" = a drawing from the book; <!-- --> = notes.
const KParse = (() => {
  function section(text) {
    text = text.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const meta = {}; let body = text;
    const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (fm) {
      fm[1].split('\n').forEach(l => { const m = l.match(/^(\w+):\s*(.*)$/); if (m) meta[m[1]] = m[2].trim(); });
      body = text.slice(fm[0].length);
    }
    const items = []; let block = null, last = null, u = 0;
    const close = () => {
      if (!block) return;
      const m = block[0].match(/^(\d+)\.\s+(?:\[அச்சில்:\s*(\d+)\]\s*)?(.*)$/);
      last = m ? { t: 'verse', n: +m[1], printed: m[2] ? +m[2] : null, lines: [m[3], ...block.slice(1)] }
               : { t: 'block', id: 'u' + (++u), lines: block };
      last.id = last.id || String(last.n);
      items.push(last); block = null;
    };
    for (const raw of body.split('\n')) {
      const s = raw.replace(/\s+$/, '');
      if (s.startsWith('>')) { (block = block || []).push(s.replace(/^> ?/, '')); continue; }
      close();
      let m;
      if ((m = s.match(/^(#{2,3})\s+(.*)$/))) { items.push({ t: 'head', level: m[1].length, text: m[2] }); last = null; continue; }
      if ((m = s.match(/^!\[(.*?)\]\((.*?)\)/))) { items.push({ t: 'pic', alt: m[1], src: m[2].replace(/^\.\.\//, '') }); last = null; continue; }
      if (!s || !last) continue;
      if (s.startsWith('சொற்பொருள்:')) last.words = s.slice(11).trim();
      else if (s.startsWith('ஐயம்:')) last.doubt = s.slice(5).trim();
      else last.meaning = ((last.meaning || '') + ' ' + s).trim();
    }
    close();
    return { meta, items };
  }
  // What the audio steps through: each verse and each group of unnumbered lines.
  // Headings and drawings just before a unit belong to it (so the page scrolls to them first).
  function units(items) {
    const out = []; let pend = [];
    items.forEach((it, i) => {
      if (it.t === 'head' || it.t === 'pic') { pend.push(i); return; }
      out.push({ id: it.id, n: it.t === 'verse' ? it.n : null, idx: [...pend, i], lines: it.lines.length });
      pend = [];
    });
    return out;
  }
  // Book rule: going to a verse lands on the unnumbered lines and headings right before it.
  function anchor(items, n) {
    let i = items.findIndex(x => x.t === 'verse' && x.n === n);
    if (i < 0) return -1;
    while (i > 0 && items[i - 1].t !== 'verse') i--;
    return i;
  }
  return { section, units, anchor };
})();
