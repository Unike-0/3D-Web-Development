/**
 * Safely checks whether WebGL rendering is available in the current browser.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl && typeof (gl as WebGLRenderingContext).getParameter === 'function');
  } catch {
    return false;
  }
}
