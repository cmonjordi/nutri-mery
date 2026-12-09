// Modo claro/oscuro: respeta la preferencia del sistema hasta que se pulsa el botón sol/luna.
// Se carga en el <head> (sin defer) para aplicar el tema antes de pintar y evitar el parpadeo.
(function () {
  const raiz = document.documentElement;
  const CLAVE = "tema";
  const guardado = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
  const sistema = window.matchMedia("(prefers-color-scheme: dark)");
  const actual = () => { const g = guardado(); return g === "dark" || g === "light" ? g : (sistema.matches ? "dark" : "light"); };
  const aplicar = () => {
    raiz.dataset.theme = actual();
    const b = document.getElementById("tema");
    if (b) {
      const oscuro = raiz.dataset.theme === "dark";
      b.setAttribute("aria-pressed", String(oscuro));
      b.title = b.ariaLabel = oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
    }
  };
  aplicar();
  sistema.addEventListener("change", aplicar); // solo afecta si no hay elección guardada

  document.addEventListener("DOMContentLoaded", () => {
    const cab = document.querySelector("header");
    if (!cab) return;
    const b = document.createElement("button");
    b.type = "button"; b.id = "tema"; b.className = "tema-btn";
    b.innerHTML =
      '<svg class="sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg class="luna" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    b.addEventListener("click", () => {
      try { localStorage.setItem(CLAVE, actual() === "dark" ? "light" : "dark"); } catch {}
      aplicar();
    });
    // En la web de Eya va junto a «Web del cliente»; en la del cliente, al final de la cabecera.
    const enlace = cab.querySelector("a.btn");
    if (enlace) enlace.after(b); else (cab.querySelector(".dentro") || cab).appendChild(b);
    aplicar();
  });
})();
