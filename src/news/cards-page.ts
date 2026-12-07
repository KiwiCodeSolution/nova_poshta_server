import { Model } from 'mongoose';
import { NewsCard, NewsCardSource, toNewsCard } from './news-card';

export type CardsPage = {
  items: NewsCard[];
  total: number;
  page: number;
  limit: number;
};

// Спільний список карток для новин і фотозвітів (схеми однакові): лише
// опубліковані, від нових до старих, одна сторінка, без повного тексту.
export async function findCardsPage(
  model: Model<any>,
  baseUrl: string,
  page: number,
  limit: number,
  section?: string,
): Promise<CardsPage> {
  const filter: Record<string, unknown> = { status: 'published' };
  if (section) filter.sections = section;

  const [total, ids] = await Promise.all([
    model.countDocuments(filter),
    model
      .find(filter)
      .sort({ publishDate: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('_id')
      .lean(),
  ]);

  // Повний текст до Node не їде: першу картинку з нього шукає сама MongoDB у перших
  // 20 000 символах (довший шматок — це base64, який нам не потрібен, і регулярка на ньому
  // падає з «match limit exceeded»).
  const docs: NewsCardSource[] = await model.aggregate([
    { $match: { _id: { $in: ids.map((doc) => doc._id) } } },
    {
      $project: {
        slug: 1,
        title: 1,
        previewText: 1,
        publishDate: 1,
        sections: 1,
        status: 1,
        previewImg: 1,
        firstImg: {
          $regexFind: {
            input: { $substrCP: ['$content', 0, 20000] },
            regex: '<imgs[^>]*src="([^"]*)"',
            options: 'i',
          },
        },
      },
    },
  ]);

  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  const items = ids
    .map((doc) => byId.get(String(doc._id)))
    .filter((doc): doc is NewsCardSource => Boolean(doc))
    .map((doc) => toNewsCard(doc, baseUrl));

  return { items, total, page, limit };
}
