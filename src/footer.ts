// The page footer, shared by the presenter and help pages.

const FOOTER = `
      <div class="site-footer-inner footer-cols">
        <section>
          <h2>Your data</h2>
          <p>
            Everything happens in your browser. Files you open are shown straight from this laptop: nothing you open
            is uploaded, and the page only loads its own files from this server.
          </p>
          <p>
            Your settings (layout, theme, the chosen display) are kept in this browser's local storage. The queue
            isn't: it empties when you reload or close the page.
          </p>
          <p class="footer-help">
            <a href="help.html" target="_blank" rel="noopener">Help and PowerPoint template</a>
          </p>
        </section>
        <section>
          <h2>About</h2>
          <p>
            Written in <a href="https://www.typescriptlang.org/" target="_blank" rel="noopener">TypeScript</a> and built with <a href="https://vite.dev/" target="_blank" rel="noopener">Vite</a>.
            PDFs are drawn with <a href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noopener">pdf.js</a>. PowerPoint files are drawn with
            <a href="https://github.com/aiden0z/pptx-renderer" target="_blank" rel="noopener">pptx-renderer</a>, which uses <a href="https://stuk.github.io/jszip/" target="_blank" rel="noopener">JSZip</a>,
            <a href="https://echarts.apache.org/" target="_blank" rel="noopener">ECharts</a> for charts and
            <a href="https://github.com/ChristopherVR/mtx-decompressor" target="_blank" rel="noopener">mtx-decompressor</a> for embedded fonts; speaker notes
            are read with <a href="https://github.com/101arrowz/fflate" target="_blank" rel="noopener">fflate</a>. Office fonts are stood in for by
            <a href="https://fonts.google.com/specimen/Carlito" target="_blank" rel="noopener">Carlito</a>, <a href="https://fonts.google.com/specimen/Caladea" target="_blank" rel="noopener">Caladea</a>,
            <a href="https://fonts.google.com/specimen/Arimo" target="_blank" rel="noopener">Arimo</a>, <a href="https://fonts.google.com/specimen/Tinos" target="_blank" rel="noopener">Tinos</a> and
            <a href="https://fonts.google.com/specimen/Cousine" target="_blank" rel="noopener">Cousine</a>; headings are in
            <a href="https://fonts.google.com/specimen/Roboto+Slab" target="_blank" rel="noopener">Roboto Slab</a> and the clock in
            <a href="https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next" target="_blank" rel="noopener">Atkinson Hyperlegible Next</a>, all from
            <a href="https://fontsource.org/" target="_blank" rel="noopener">Fontsource</a>.
          </p>
          <p>
            A CI/CD pipeline tests each change with <a href="https://vitest.dev/" target="_blank" rel="noopener">Vitest</a> and builds a
            <a href="https://www.docker.com/" target="_blank" rel="noopener">Docker</a> image that serves the site from <a href="https://nginx.org/" target="_blank" rel="noopener">nginx</a>.
          </p>
        </section>
      </div>
      <div class="site-footer-inner footer-meta">
        <span>Maintained by <strong>SCC-SYSTEMS</strong> · School of Computing &amp; Communications, Lancaster University</span>
        <span class="footer-right">
          <span>Version <code id="version"></code>, commit <code id="commit"></code></span>
          <a href="https://github.com/scc-systems/container_skylounge_videowall" target="_blank" rel="noopener">Source code</a>
          <span class="theme-switch" role="group" aria-label="Theme">
            <span>Theme</span>
            <button type="button" class="small" data-theme-choice="auto">Auto</button>
            <button type="button" class="small" data-theme-choice="light">Light</button>
            <button type="button" class="small" data-theme-choice="dark">Dark</button>
          </span>
        </span>
      </div>
`;

/** Fill the page's <footer id="site-footer"> and its version line. */
export function mountFooter(): void {
  const el = document.getElementById('site-footer');
  if (!el) return;
  el.innerHTML = FOOTER;
  el.querySelector('#version')!.textContent = __VERSION__;
  el.querySelector('#commit')!.textContent = __COMMIT__;
}
