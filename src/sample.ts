import { blankGuide, makeStep, type Guide, type Lang } from './core.ts';
import { canvas, image, picture } from './media.ts';
import sheet from './assets/sallie.webp';

// Source: Eadweard Muybridge, The Horse in Motion (1878), Library of Congress
// LC-DIG-ppmsca-06607. Positions are in the coordinate space of a 1040px proof.
export const plate = sheet;
export function frame(index: number) {
  const column = index % 4,
    row = Math.floor(index / 4);
  const x = [70, 301, 536, 771][column],
    y = [37, 201, 365][row];
  return { x, y, w: 207, h: 134 };
}
export async function example(lang: Lang): Promise<Guide> {
  const img = await image(sheet);
  const t = (en: string, ko: string) => (lang === 'ko' ? ko : en);
  const scale = img.naturalWidth / 1040;
  const sample = [
    {
      title: t('Look at the second frame', '두 번째 사진을 보세요'),
      text: t(
        'In 1878, Eadweard Muybridge photographed a galloping horse. Can you find a moment when all four hooves leave the ground?',
        '1878년, 에드워드 머이브리지는 달리는 말을 연속사진으로 찍었습니다. 네 발이 모두 땅에서 떨어진 순간이 보이나요?',
      ),
      crop: { x: 48, y: 15, w: 950, h: 501 },
      x: 0.379,
      y: 0.188,
    },
    {
      title: t('All four hooves are off the ground', '네 발이 모두 떠 있어요'),
      text: t(
        'The legs are tucked under the body. Look for the gap between the hooves and the shadows below.',
        '말이 다리를 몸 아래로 모은 순간입니다. 발굽과 그 아래 그림자 사이에 틈이 보입니다.',
      ),
      crop: frame(1),
      x: 0.61,
      y: 0.84,
    },
    {
      title: t('Now the legs stretch out', '다리를 쭉 뻗은 순간은요?'),
      text: t(
        'Compare the seventh frame. The horse looks like it is flying, but a hind hoof still touches the track.',
        '일곱 번째 사진입니다. 날아가는 것처럼 보이지만 왼쪽 뒷발은 아직 땅에 닿아 있습니다.',
      ),
      crop: frame(6),
      x: 0.19,
      y: 0.86,
    },
    {
      title: t('Read the sequence', '한 장씩 이어 보세요'),
      text: t(
        'Follow the horse from left to right. The standing portrait at the end is separate from the run.',
        '왼쪽에서 오른쪽으로 발굽을 따라가 보세요. 마지막 사진에서는 말이 가만히 서 있습니다.',
      ),
      crop: { x: 0, y: 0, w: 1040, h: img.naturalHeight / scale },
      x: 0.837,
      y: 0.674,
    },
  ];
  const steps = sample.map(({ title, text, crop, x, y }) => {
    const w = Math.min(1760, Math.round(crop.w * scale)),
      h = Math.round((w * crop.h) / crop.w);
    const ctx = canvas(w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.x * scale, crop.y * scale, crop.w * scale, crop.h * scale, 0, 0, w, h);
    return { ...makeStep(picture(ctx)), title, text, point: { x, y } };
  });
  return {
    ...blankGuide(),
    title: t('The Horse in Motion', '달리는 말은 언제 네 발을 모두 뗄까?'),
    steps,
  };
}
