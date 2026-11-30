// Image de partage (LinkedIn, X, messageries) de chaque article : sa couverture recadrée en 1200 × 630, en JPEG.
// Générée à la construction du site : rien à faire à la main quand on ajoute un article.
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

export const getStaticPaths: GetStaticPaths = async () => {
  const articles = await getCollection('articles', ({ data }) => !data.brouillon && !!data.couverture);
  return articles.map((a) => ({ params: { slug: a.id }, props: { couverture: a.data.couverture } }));
};

export const GET: APIRoute = async ({ props }) => {
  const fichier = fileURLToPath(new URL(`../../../public${props.couverture}`, import.meta.url));
  const jpg = await sharp(fichier).resize(1200, 630, { fit: 'cover', position: 'centre' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(jpg, { headers: { 'Content-Type': 'image/jpeg' } });
};
