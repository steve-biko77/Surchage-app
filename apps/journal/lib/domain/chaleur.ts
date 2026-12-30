/**
 * La chaleur du jour : 0,12 (braise, rien de validé) à 1 (blanc, tout est fait).
 * Montée un peu rapide au début : le premier geste de la journée doit se voir.
 */
export function chaleurDuJour(faites: number, total: number): number {
  if (total <= 0) return 0.12;
  const part = Math.max(0, Math.min(1, faites / total));
  return 0.12 + 0.88 * Math.pow(part, 0.8);
}

/** Échelle de teinte partagée par toutes les scènes (GLSL) : braise, ambre, blanc chaud. */
export const TEINTE_CHALEUR = /* glsl */ `
vec3 teinte(float h){ h=clamp(h,0.,1.); vec3 a=vec3(.95,.20,.045),b=vec3(1.,.42,.10),c=vec3(1.,.60,.26);
  return h<.45?mix(a,b,h/.45):mix(b,c,(h-.45)/.55); }`;
