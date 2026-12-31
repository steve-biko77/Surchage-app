const EVT = "journal:agent";
/** Ouvre l'acolyte depuis n'importe où, avec un texte déjà écrit si besoin. */
export function ouvrirAgent(texte?: string) { window.dispatchEvent(new CustomEvent(EVT, { detail: texte })); }
export function surOuverture(f: (texte?: string) => void) { const g = (e: Event) => f((e as CustomEvent<string | undefined>).detail); window.addEventListener(EVT, g); return () => window.removeEventListener(EVT, g); }
