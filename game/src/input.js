// Keyboard and mouse, translated into one small intent object per frame.
export function makeInput(canvas, handlers) {
  const keys = new Set();
  const intent = { x: 0, y: 0, sprint: false };
  const held = (...codes) => codes.some((c) => keys.has(c));

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) event.preventDefault();
    if (!event.repeat) handlers.key(code);
    keys.add(code);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    handlers.click(
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    );
  });

  return {
    poll() {
      intent.x = (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0);
      intent.y = (held("KeyS", "ArrowDown") ? 1 : 0) - (held("KeyW", "ArrowUp") ? 1 : 0);
      intent.sprint = held("ShiftLeft", "ShiftRight");
      return intent;
    },
  };
}
