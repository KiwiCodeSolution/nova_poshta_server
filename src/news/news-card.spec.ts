import { coverOf } from './news-card';

const BASE = 'https://site.test';

describe('coverOf', () => {
  it('бере превʼю новини з адресою сайту', () => {
    expect(coverOf({ previewImg: '/uploads/a.jpg' }, BASE)).toBe(
      `${BASE}/uploads/a.jpg`,
    );
  });

  it('заглушка превʼю → перша картинка з тексту', () => {
    expect(
      coverOf(
        {
          previewImg: 'src="/preview/qwerty.jpeg"',
          firstImg: { captures: ['/uploads/b.jpg'] },
        },
        BASE,
      ),
    ).toBe(`${BASE}/uploads/b.jpg`);
  });

  it('зовнішню адресу з тексту лишає як є', () => {
    expect(
      coverOf({ firstImg: { captures: ['https://cdn.test/x.png'] } }, BASE),
    ).toBe('https://cdn.test/x.png');
  });

  it('base64, відносний шлях і відсутня картинка → null', () => {
    expect(
      coverOf({ firstImg: { captures: ['data:image/png;base64,AA'] } }, BASE),
    ).toBeNull();
    expect(
      coverOf({ firstImg: { captures: ['../../../x.png'] } }, BASE),
    ).toBeNull();
    expect(coverOf({ firstImg: null }, BASE)).toBeNull();
    expect(coverOf({}, BASE)).toBeNull();
  });
});
