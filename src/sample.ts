import { colors, makeStep, type Guide, type Lang } from './core.ts';
import { canvas, image, picture } from './media.ts';
import lake from './assets/dolomites.webp';

// Original, fictional travel UI. Generate four screens from a single illustration.
export async function example(lang: Lang): Promise<Guide> {
  const t = (a: string, b: string) => (lang === 'ko' ? b : a);
  const photo = await image(lake);
  await document.fonts.ready;
  const screens = [
    [
      t('Save the trip', '여행지 저장하기'),
      t('Click Save on the Dolomites page.', '돌로미티 페이지에서 저장을 누르세요.'),
      0.844,
      0.767,
    ],
    [
      t('Create a collection', '컬렉션 만들기'),
      t(
        'Choose New collection to start a list for your trip.',
        '새 컬렉션을 선택해 여행 목록을 만드세요.',
      ),
      0.354,
      0.632,
    ],
    [
      t('Name your collection', '컬렉션 이름 정하기'),
      t(
        'Enter “Summer in Italy” and click Create.',
        '‘이탈리아의 여름’을 입력하고 만들기를 누르세요.',
      ),
      0.665,
      0.646,
    ],
    [
      t('Find your saved trip', '저장한 여행지 확인하기'),
      t(
        'Open Collections any time to find the trips you saved.',
        '컬렉션을 열면 저장한 여행지를 다시 볼 수 있어요.',
      ),
      0.645,
      0.071,
    ],
  ] as const;
  const steps = screens.map(([title, detail, x, y], i) => {
    const c = canvas(1600, 1000);
    const ink = '#1b2929',
      dark = '#173f35',
      muted = '#566160',
      paper = '#fffefa';
    function rect(x: number, y: number, w: number, h: number, r: number, fill: string) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = fill;
      c.fill();
    }
    function label(
      s: string,
      x: number,
      y: number,
      size: number,
      weight = 500,
      color = ink,
      align: CanvasTextAlign = 'left',
      serif = false,
    ) {
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.font =
        weight + ' ' + size + 'px ' + (serif ? 'Georgia, serif' : 'Inter, system-ui, sans-serif');
      c.fillStyle = color;
      c.fillText(s, x, y);
    }
    function icon(path: string, x: number, y: number, size: number, color: string, fill = false) {
      c.save();
      c.translate(x, y);
      c.scale(size / 24, size / 24);
      const p = new Path2D(path);
      c.strokeStyle = c.fillStyle = color;
      c.lineWidth = 1.9;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (fill) c.fill(p);
      c.stroke(p);
      c.restore();
    }
    const heart = 'M12 21L3.8 13C-2 6.8 6.1 -0.1 12 6.1C17.9 -0.1 26 6.8 20.2 13Z';
    const pin = 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0';
    rect(0, 0, 1600, 1000, 0, paper);
    icon('M2 20L10 4l8 16H2M12.5 9L16 5l6 15h-4M7 11l4 2 3-2', 66, 41, 54, dark);
    label('Vista', 136, 70, 44, 760, dark);
    label(t('Explore', '둘러보기'), 690, 70, 28, 650, dark, 'center');
    label(t('Collections', '컬렉션'), 920, 70, 28, 500, muted, 'center');
    rect(645, 101, 90, 4, 2, dark);
    rect(1466, 36, 68, 68, 34, '#f9ddaf');
    label('M', 1500, 71, 28, 670, '#583623', 'center');
    c.save();
    c.beginPath();
    c.roundRect(60, 132, 1480, 510, 28);
    c.clip();
    c.drawImage(photo, 60, 101, 1480, 592);
    c.restore();
    label(
      t('The Dolomites', '이탈리아 돌로미티'),
      65,
      737,
      84,
      lang === 'en' ? 500 : 700,
      ink,
      'left',
      lang === 'en',
    );
    icon(pin, 68, 817, 35, muted);
    label(t('South Tyrol, Italy', '이탈리아 남티롤'), 115, 837, 30, 500, muted);
    rect(65, 899, 275, 61, 31, '#eef2e7');
    label(t('Mountain lakes', '산속 호수'), 202, 931, 26, 550, dark, 'center');
    rect(357, 899, 203, 61, 31, '#f6ebdd');
    label(t('4-day trip', '3박 4일'), 457, 931, 26, 550, '#704522', 'center');
    rect(1280, 714, 250, 106, 53, i === 3 ? '#e8f0e9' : dark);
    icon(heart, 1330, 747, 39, i === 3 ? dark : '#fff', i === 3);
    label(
      i === 3 ? t('Saved', '저장됨') : t('Save', '저장'),
      1438,
      771,
      32,
      630,
      i === 3 ? dark : '#fff',
      'center',
    );
    if (i === 1 || i === 2) {
      rect(0, 0, 1600, 1000, 0, 'rgba(5,22,31,.35)');
      c.shadowColor = 'rgba(16,30,32,.25)';
      c.shadowBlur = 45;
      c.shadowOffsetY = 16;
      rect(448, 254, 704, 497, 38, paper);
      c.shadowColor = 'transparent';
      label(
        i === 1 ? t('Save to collection', '컬렉션에 저장') : t('New collection', '새 컬렉션'),
        508,
        346,
        46,
        680,
      );
      icon('M6 6l12 12M6 18L18 6', 1058, 326, 40, muted);
      if (i === 1) {
        c.save();
        c.beginPath();
        c.roundRect(508, 425, 105, 95, 14);
        c.clip();
        c.drawImage(photo, 0, 0, 654, 594, 508, 425, 105, 95);
        c.restore();
        label(t('Weekend ideas', '주말 여행'), 650, 474, 32, 570);
        rect(508, 580, 584, 108, 26, '#eef2e7');
        icon('M12 4v16M4 12h16', 546, 612, 40, dark);
        label(t('New collection', '새 컬렉션'), 622, 636, 34, 610, dark);
      } else {
        rect(508, 420, 584, 104, 16, dark);
        rect(511, 423, 578, 98, 13, paper);
        label(t('Summer in Italy', '이탈리아의 여름'), 537, 474, 34);
        rect(864, 592, 228, 104, 52, dark);
        label(t('Create', '만들기'), 978, 646, 32, 630, 'white', 'center');
        label(t('Cancel', '취소'), 746, 646, 31, 580, muted, 'center');
      }
    } else if (i === 3) {
      rect(452, 483, 696, 108, 16, dark);
      icon('M4 12l5 5L20 6', 497, 514, 46, 'white');
      label(
        t('Saved to Summer in Italy', '이탈리아의 여름에 저장했어요'),
        570,
        539,
        35,
        580,
        'white',
      );
    }
    return { ...makeStep(picture(c)), title, text: detail, point: { x, y } };
  });
  return {
    title: t('Save a trip in Vista', '비스타에서 여행지 저장하기'),
    steps,
    accent: colors[0],
  };
}
