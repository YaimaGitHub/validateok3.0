/**
 * Marco HUD fijo sobre toda la aplicación: esquinas de consola, viñeta CRT,
 * barrido vertical tenue y etiqueta de sesión. Puramente decorativo.
 */
export function HudFrame() {
  return (
    <div className="hud-frame" aria-hidden="true">
      <span className="hud-roll" />
      <span className="hud-corner hud-corner-tl" />
      <span className="hud-corner hud-corner-tr" />
      <span className="hud-corner hud-corner-bl" />
      <span className="hud-corner hud-corner-br" />
      <span className="hud-tag">SHELL v3.0 · SESIÓN CIFRADA · NODE 7F</span>
    </div>
  )
}
