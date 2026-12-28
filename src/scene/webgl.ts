/** Einmal beim Start geprüft; der Testkontext wird gleich wieder freigegeben. */
export const hasWebGL = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
})();
