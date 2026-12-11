import { News } from './schemas/news.schema';

// Заглушка превʼю, яку ставить адмінка, коли редактор не обрав картинку
const EMPTY_PREVIEW = 'src="/preview/qwerty.jpeg"';

export type NewsCard = {
  _id: string;
  slug: string;
  title: string;
  previewText: string;
  publishDate: Date | null;
  sections: string[];
  status: string;
  cover: string | null;
};

// Документ списку: поля картки + перша картинка з тексту (її вибирає сама MongoDB,
// щоб повний текст новини не їхав у Node).
export type NewsCardSource = Pick<
  News,
  | '_id'
  | 'slug'
  | 'title'
  | 'previewText'
  | 'publishDate'
  | 'sections'
  | 'status'
  | 'previewImg'
> & { firstImg?: string | null };

// Адреса першої картинки у фрагменті тексту (обрізана base64 без закритої лапки не знайдеться)
export function firstImageSrc(html?: string): string | null {
  return html?.match(/<img\s[^>]*?src="([^"]*)"/i)?.[1] ?? null;
}

// Обкладинка: превʼю новини, інакше перша картинка з тексту. base64 і шляхи
// на кшталт «../../../» не беремо — вони не відкриваються на сайті.
export function coverOf(
  news: Partial<Pick<NewsCardSource, 'previewImg' | 'firstImg'>>,
  baseUrl: string,
): string | null {
  if (news.previewImg && news.previewImg !== EMPTY_PREVIEW) {
    return `${baseUrl}${news.previewImg}`;
  }
  const first = news.firstImg;
  if (!first || first.startsWith('data:') || /^(\.\.\/){3,}/.test(first)) {
    return null;
  }
  return first.startsWith('/uploads/') ? `${baseUrl}${first}` : first;
}

export function toNewsCard(news: NewsCardSource, baseUrl: string): NewsCard {
  return {
    _id: String(news._id),
    slug: news.slug,
    title: news.title,
    previewText: news.previewText || '',
    publishDate: news.publishDate || null,
    sections: news.sections || [],
    status: news.status,
    cover: coverOf(news, baseUrl),
  };
}
