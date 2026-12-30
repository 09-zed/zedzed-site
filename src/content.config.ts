import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Un projet = un fichier .md dans src/content/projets/.
// Pour en ajouter un : copier un fichier existant, changer les champs, déposer l'image dans public/img/.
const projets = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projets' }),
  schema: z.object({
    nom: z.string(),
    secteur: z.string(),
    image: z.string(),          // chemin dans public/, ex. /img/proj-coverlys-mockup.webp — prévoir aussi les versions -640, -1000 et -1400.webp
    alt: z.string(),
    largeur: z.number(),
    hauteur: z.number(),
    lien: z.string().url().optional(),   // site en ligne, si on veut rendre la carte cliquable
    vignetteHero: z.string().optional(), // petite image du hero, si le projet y apparaît
    concept: z.boolean().optional(),
    etiquette: z.string().optional(),  // remplace « Concept » / « Secteur » devant le secteur, ex. « Projet perso »   // projet concept (marque fictive) : affiché « Concept » au lieu de « Secteur »
    accueil: z.boolean().optional(),   // affiché sur la page d'accueil (2 projets max) ; tous sont sur /realisations/
    ordre: z.number(),         // 1 = tout en haut ; le dernier projet passe en 1 et les autres descendent
    // Page du projet (/realisations/<nom du fichier>/)
    type: z.string().optional(),              // ce qu'on a livré, ex. « Site vitrine », « App mobile »
    travail: z.array(z.string()).optional(),  // ce qu'on a fait, une ligne par point
    contexte: z.string().optional(),          // le point de départ du client, en quelques lignes
    resultat: z.string().optional(),          // ce que ça a changé (seulement si c'est vérifié)
    couverture: z.object({ src: z.string(), largeur: z.number(), hauteur: z.number() }).optional(), // image d'ouverture bord à bord (versions -800 et -1600), à la place de l'image encadrée
    // traduction anglaise : la page /en/work/<nom>/ n'existe que si ce champ est rempli ; galerie dans le même ordre
    en: z.object({
      secteur: z.string(), alt: z.string(), description: z.string(), type: z.string().optional(), etiquette: z.string().optional(),
      travail: z.array(z.string()).optional(), contexte: z.string().optional(), resultat: z.string().optional(),
      galerie: z.array(z.object({ alt: z.string(), texte: z.string().optional() })).optional(),
    }).optional(),
    sombre: z.boolean().optional(),           // toute la page projet sur fond noir, pour les projets aux visuels sombres
    galerie: z.array(z.object({               // visuels du projet, dans public/img/projets/ (versions 1600 et -800.webp)
      src: z.string(), alt: z.string(), largeur: z.number(), hauteur: z.number(),
      video: z.string().optional(),           // vidéo muette en boucle (/video/….mp4) ; src sert alors d'image d'attente
      // mise en page « récit » : dès qu'un visuel a un bloc, la galerie passe en grands visuels décalés avec textes
      // droite / inverse = grand visuel qui sort de l'écran, texte à côté ; gauche + decale = une paire ; plein = bord à bord
      bloc: z.enum(['droite', 'inverse', 'gauche', 'decale', 'plein']).optional(),
      texte: z.string().optional(),           // court texte posé à côté du visuel (récit)
      large: z.boolean().optional(),          // sur toute la largeur (sinon deux par ligne)
    })).optional(),
  }),
});

// Un article = un fichier .md dans src/content/articles/ ; le nom du fichier donne l'adresse (/blog/<nom>/).
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    titre: z.string(),               // titre affiché (h1)
    seo: z.string().optional(),      // balise <title> si différente du titre (50–60 caractères)
    description: z.string(),         // meta description (140–160 caractères)
    extrait: z.string(),             // résumé affiché dans la liste du blog
    date: z.coerce.date(),
    maj: z.coerce.date().optional(), // date de mise à jour
    categorie: z.enum(['Sites', 'Référencement', 'Web apps', 'Outils']),
    couverture: z.string().optional(),     // /img/blog/<nom>.webp en 16:10, avec ses versions -640 et -1000.webp
    couvertureAlt: z.string().optional(),
    icone: z.string().optional(),          // icône de la couverture de secours (clé de src/data/icones.ts), si pas d'illustration
    faq: z.array(z.object({ q: z.string(), r: z.string() })).optional(), // questions affichées en fin d'article
    brouillon: z.boolean().optional(),
  }),
});

export const collections = { projets, articles };
