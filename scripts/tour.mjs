// Build both tutorials from real interactions using the bundled example.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyFile, writeFile } from 'node:fs/promises';
import { createGuide } from '../dist/plum-steps.mjs';

const browser = await chromium.launch();
try {
  await copyFile('docs/motion.webm', 'dist/motion.webm');
  for (const lang of ['en', 'ko']) {
    const t = (a, b) => (lang === 'ko' ? b : a);
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: t('en-US', 'ko-KR'),
      reducedMotion: 'reduce',
    });
    const guide = createGuide({
      title: t('Make an interactive guide with Plum Steps', 'Plum Steps로 클릭형 가이드 만들기'),
      lang,
    });
    async function step(selector, title, description) {
      const target = page.locator(selector);
      await target.waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (i) => i.decode()));
      });
      await guide.step(page, { title, description, target });
    }
    await page.goto(pathToFileURL(resolve('dist/index.html')).href);
    await page.locator('.choose').waitFor();
    if ((await page.locator('html').getAttribute('lang')) !== lang)
      await page.locator('.lang').click();
    await step(
      '.choose',
      t('Open your recording', '녹화 파일을 여세요'),
      t(
        'Choose a video up to five minutes long, or drop screenshots here. You can also try the example below the photo.',
        '5분 이내의 영상이나 스크린샷을 선택하세요. 파일이 없다면 사진 아래에서 예제를 열어 보세요.',
      ),
    );
    if (process.argv.includes('--screenshots')) {
      await page.screenshot({ path: t('docs/start.png', 'docs/start-ko.png') });
      await page.locator('.try-sample').click();
      await page.locator('.screen').waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (i) => i.decode()));
      });
      await page.screenshot({ path: t('docs/editor.png', 'docs/editor-ko.png') });
      await page.locator('.bar h1 button').click();
    }
    await page.locator('input[data-import]').setInputFiles('docs/motion.webm');
    await page.locator('.film button').nth(3).waitFor();
    if ((await page.locator('.film button').count()) !== 4)
      throw Error('The motion example should contain four distinct screens');
    await step(
      '.video-dialog .primary',
      t('Review the detected screens', '자동으로 찾은 장면 확인하기'),
      t(
        'Uncheck frames you do not need. Pause the video to add any missing steps, then confirm.',
        '필요 없는 장면을 빼고 영상에서 빠진 장면을 찾아 추가한 뒤 확정하세요.',
      ),
    );
    await page.locator('.video-dialog .primary').click();
    await page.locator('.video-dialog').waitFor({ state: 'detached' });
    await page
      .getByLabel(t('Guide title', '가이드 제목'))
      .fill(t('The Horse in Motion', '달리는 말은 언제 네 발을 모두 뗄까?'));
    await step(
      '.step-title',
      t('Name the first step', '제목을 입력하세요'),
      t(
        'Click the large title and type. Press Enter to move on to the instruction.',
        '오른쪽 제목을 눌러 첫 단계를 적으세요. Enter를 누르면 아래 설명으로 이동합니다.',
      ),
    );
    await page.locator('.step-title').fill(t('Look at the second frame', '두 번째 사진을 보세요'));
    await page.locator('.step-title').press('Enter');
    await page
      .locator('.step-description')
      .fill(
        t(
          'Can you spot the gap between the hooves and the shadows?',
          '발굽과 그 아래 그림자 사이에 틈이 보이나요?',
        ),
      );
    await page.locator('.step-description').blur();
    const r = await page.locator('.screen').boundingBox();
    const action = { x: r.x + r.width * 0.379, y: r.y + r.height * 0.238 };
    await guide.step(page, {
      title: t('Mark where to click', '클릭할 위치 표시하기'),
      description: t(
        'Click the image to place the number. Drag to adjust it, or use the arrow keys for precision.',
        '이미지를 누른 자리에 번호가 생깁니다. 드래그하거나 방향키로 조금씩 옮길 수 있어요.',
      ),
      target: await targetAt(page, action),
    });
    await page.mouse.click(action.x, action.y);
    await step(
      '.toolbox button:nth-child(2)',
      t('Cover private details', '민감한 정보 가리기'),
      t(
        'Drag a rectangle over anything you want to remove. Here we will cover a small number in the photo.',
        '가리기를 누르고 숨길 영역을 드래그하세요. 여기서는 예시로 사진 위쪽의 숫자를 가려 볼게요.',
      ),
    );
    await page.locator('.toolbox button:nth-child(2)').click();
    await page.mouse.move(r.x + r.width * 0.84, r.y + r.height * 0.093);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.954, r.y + r.height * 0.145, { steps: 8 });
    await page.mouse.up();
    await step(
      '.redactions button:first-of-type',
      t('Check the cover', '가린 영역을 확인하세요'),
      t(
        'Use Remove last cover to try again. If a private field stays in the same place on all screens, apply the cover to all steps.',
        '방금 그린 영역은 이 버튼으로 지울 수 있어요. 같은 정보가 매번 같은 위치에 나온다면 전체에 적용하세요.',
      ),
    );
    await page.locator('.redactions button:first-of-type').click();
    await page.locator('.toolbox button:first-child').click();
    await step(
      '.main-actions .secondary',
      t('Preview your guide', '가이드 미리 보기'),
      t(
        'Repeat for the other steps. Preview opens the same player your readers will use.',
        '나머지 단계도 편집한 후 미리 보기를 누르세요. 받는 사람과 같은 화면을 볼 수 있어요.',
      ),
    );
    await page.locator('.main-actions .secondary').click();
    await page.frameLocator('iframe').locator('#photo').waitFor();
    await page.locator('.modal-head button').click();
    await step(
      '.main-actions .primary',
      t('Export', '내보내기'),
      t(
        'Click Export to choose a portable guide, Markdown ZIP or looping GIF.',
        '내보내기에서 클릭형 가이드, Markdown 묶음, GIF를 선택할 수 있어요.',
      ),
    );
    await page.locator('.main-actions .primary').click();
    await step(
      'dialog .primary',
      t('Save one editable HTML file', '다시 편집할 수 있는 HTML 저장하기'),
      t(
        'Download HTML. Open it directly to read, or drop it back into Plum Steps to update it. Covered pixels stay hidden.',
        'HTML을 내려받으세요. 직접 열어 보거나 편집기에 다시 넣어 수정할 수 있어요. 가린 부분은 파일에서 지워집니다.',
      ),
    );
    const path = t('dist/guide.html', 'dist/guide-ko.html');
    await writeFile(path, guide.html());
    await page.goto(pathToFileURL(resolve(path)).href);
    await page.locator('#pin').waitFor();
    console.log(path, await page.locator('#count').textContent());
    await page.close();
  }
} finally {
  await browser.close();
}

// Locate a precise point on a bitmap using an invisible, non-interactive anchor.
async function targetAt(page, { x, y }) {
  await page.evaluate(
    ({ x, y }) => {
      const anchor = document.createElement('span');
      anchor.id = 'tour-anchor';
      anchor.style.cssText =
        'position:fixed;pointer-events:none;width:2px;height:2px;left:' +
        (x - 1) +
        'px;top:' +
        (y - 1) +
        'px';
      document.body.append(anchor);
    },
    { x, y },
  );
  return page.locator('#tour-anchor');
}
