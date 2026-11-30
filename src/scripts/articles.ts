// Outils partagés du blog.
export const lecture = (texte = '') => Math.max(1, Math.round(texte.split(/\s+/).filter(Boolean).length / 220));
export const dateFr = (d: Date) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
