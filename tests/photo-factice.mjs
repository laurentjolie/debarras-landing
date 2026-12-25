// Ce que la page utilise pour réduire une photo (Image, canvas, URL), en faux, pour les tests
// qui exécutent le vrai script sans navigateur. Largeur nulle : la photo ne s'ouvre pas.
export const REDUITE = 'data:image/jpeg;base64,AAAA';
export function photoFactice({ largeur = 4000, hauteur = 3000 } = {}) {
  const toiles = [];
  class Image {
    set src(v) { this.naturalWidth = largeur; this.naturalHeight = hauteur; setImmediate(() => (largeur ? this.onload() : this.onerror())); }
  }
  const URL_ = Object.assign(function (u) { return new URL(u); }, { createObjectURL: () => 'blob:x', revokeObjectURL() {} });
  const canvas = () => { const c = { getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => REDUITE }; toiles.push(c); return c; };
  return { Image, URL: URL_, canvas, toiles };
}
export const IDS_PHOTO = ['depot', 'depot-apercu', 'depot-titre', 'estimation-net'];
