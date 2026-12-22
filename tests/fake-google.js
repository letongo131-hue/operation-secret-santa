/* In-memory stand-ins for the Google services Code.gs uses. Works in Node and in a browser.
 * makeGoogle({ props, url }) -> { globals, sheets }
 */
(function (root) {
  function makeGoogle(opts) {
    opts = opts || {};
    const sheets = {};
    function sheet(name) {
      const s = {
        name, rows: [], hidden: false,
        appendRow(r) { s.rows.push(r.map(x => x)); },
        setFrozenRows() {},
        hideSheet() { s.hidden = true; },
        getLastRow() { return s.rows.length; },
        clearContents() { s.rows = []; },
        getRange(a, b, c, d) {
          if (typeof a === "string") return { setNumberFormat() { return this; } };
          const r0 = a - 1, c0 = b - 1, nr = c || 1, nc = d || 1;
          return {
            setNumberFormat() { return this; },
            getValues() { return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ((s.rows[r0 + i] || [])[c0 + j] ?? ""))); },
            setValues(v) { v.forEach((row, i) => { s.rows[r0 + i] = s.rows[r0 + i] || []; row.forEach((x, j) => { s.rows[r0 + i][c0 + j] = x; }); }); return this; }
          };
        },
        getDataRange() {
          const w = Math.max(0, ...s.rows.map(r => r.length));
          const disp = x => x instanceof Date ? x.toISOString() : String(x ?? "");
          return {
            getValues: () => s.rows.map(r => Array.from({ length: w }, (_, j) => r[j] ?? "")),
            getDisplayValues: () => s.rows.map(r => Array.from({ length: w }, (_, j) => disp(r[j])))
          };
        }
      };
      return s;
    }
    const ss = {
      getSheetByName: n => sheets[n] || null,
      insertSheet: n => (sheets[n] = sheet(n))
    };
    const props = Object.assign({}, opts.props || {});
    const globals = {
      SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
      LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null }) },
      Utilities: { sleep() {} },
      ScriptApp: { getService: () => ({ getUrl: () => opts.url || "https://script.google.com/macros/s/DEMO/exec" }) },
      HtmlService: {
        createHtmlOutput: html => {
          const o = { html, title: "", setTitle(t) { o.title = t; return o; }, addMetaTag() { return o; }, getContent: () => html };
          return o;
        }
      }
    };
    /* Puts a tab-separated table (like the organiser's list) into a sheet. */
    function pasteTsv(name, tsv) {
      const s = sheets[name] || ss.insertSheet(name);
      tsv.trim().split("\n").forEach(l => s.appendRow(l.split("\t")));
      return s;
    }
    return { globals, sheets, props, pasteTsv };
  }
  /* Loads Code.gs source with the fake globals; returns its top-level functions. */
  function loadCode(src, g, names) {
    const keys = Object.keys(g.globals);
    return new Function(...keys, src + "\nreturn {" + names.join(",") + "};")(...keys.map(k => g.globals[k]));
  }
  const api = { makeGoogle, loadCode };
  if (typeof module !== "undefined") module.exports = api; else root.FakeGoogle = api;
})(this);
