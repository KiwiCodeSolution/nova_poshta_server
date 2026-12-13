import { coverOf, firstImageSrc } from './news-card';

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
          firstImg: '/uploads/b.jpg',
        },
        BASE,
      ),
    ).toBe(`${BASE}/uploads/b.jpg`);
  });

  it('зовнішню адресу з тексту лишає як є', () => {
    expect(coverOf({ firstImg: 'https://cdn.test/x.png' }, BASE)).toBe(
      'https://cdn.test/x.png',
    );
  });

  it('base64, відносний шлях і відсутня картинка → null', () => {
    expect(coverOf({ firstImg: 'data:image/png;base64,AA' }, BASE)).toBeNull();
    expect(coverOf({ firstImg: '../../../x.png' }, BASE)).toBeNull();
    expect(coverOf({ firstImg: null }, BASE)).toBeNull();
    expect(coverOf({}, BASE)).toBeNull();
  });
});

describe('firstImageSrc', () => {
  it('знаходить першу картинку', () => {
    expect(
      firstImageSrc(
        '<p>a</p><img class="x" src="/uploads/a.jpg"><img src="b">',
      ),
    ).toBe('/uploads/a.jpg');
  });

  it('обрізана base64 (без закритої лапки) і текст без картинок → null', () => {
    expect(firstImageSrc('<img src="data:image/png;base64,AAAA')).toBeNull();
    expect(firstImageSrc('<p>без картинок</p>')).toBeNull();
    expect(firstImageSrc(undefined)).toBeNull();
  });
});
