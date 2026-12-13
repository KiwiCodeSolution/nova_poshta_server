import { Model } from 'mongoose';
import {
  firstImageSrc,
  NewsCard,
  NewsCardSource,
  toNewsCard,
} from './news-card';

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

  // Повний текст до Node не їде: MongoDB віддає лише перші 20 000 символів (довший шматок — це
  // base64, який нам не потрібен). `$substrCP` є з MongoDB 3.4, тож новішої версії не вимагаємо.
  const docs: (Omit<NewsCardSource, 'firstImg'> & { head?: string })[] =
    await model.aggregate([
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
          head: { $substrCP: ['$content', 0, 20000] },
        },
      },
    ]);

  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  const items = ids
    .map((doc) => byId.get(String(doc._id)))
    .filter((doc) => Boolean(doc))
    .map((doc) =>
      toNewsCard({ ...doc, firstImg: firstImageSrc(doc.head) }, baseUrl),
    );

  return { items, total, page, limit };
}
