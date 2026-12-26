// Dogfood the Playwright helper. Only the bundled fictional example is used.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyFile, writeFile } from 'node:fs/promises';
import { createGuide } from '../dist/plum-steps.mjs';

const browser = await chromium.launch();
try {
  await copyFile('docs/vista.webm', 'dist/vista.webm');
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
    await page.locator('.screen').waitFor();
    if ((await page.locator('html').getAttribute('lang')) !== lang)
      await page.locator('.lang').click();
    await page.locator('.field input').evaluate(
      (el, expected) => {
        if (el.value !== expected) throw Error('Wrong language');
      },
      t('Save the trip', '여행지 저장하기'),
    );
    if (process.argv.includes('--screenshots')) {
      await page.screenshot({ path: t('docs/editor.png', 'docs/editor-ko.png') });
    }
    await step(
      '.main-actions .new',
      t('Start a new guide', '새 가이드 시작하기'),
      t(
        'Select New guide to replace the example with your own recording.',
        '새 가이드를 선택하면 예제 대신 내 녹화 파일로 시작할 수 있어요.',
      ),
    );
    await page.locator('.main-actions .new').click();
    await step(
      '.picker',
      t('Choose a screen recording', '화면 녹화 파일 선택하기'),
      t(
        'Pick a video of up to five minutes. You can also start from screenshots.',
        '5분 이내의 영상을 선택하세요. 스크린샷 여러 장으로 시작해도 됩니다.',
      ),
    );
    await page.locator('input[data-import]').setInputFiles('docs/vista.webm');
    await page.locator('.film button').nth(3).waitFor();
    if ((await page.locator('.film button').count()) !== 4)
      throw Error('The Vista demo should contain four distinct screens');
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
      .fill(t('Save a trip in Vista', '비스타에서 여행지 저장하기'));
    await page.locator('.field input').fill(t('Save the trip', '여행지 저장하기'));
    await page
      .locator('textarea')
      .fill(t('Click Save on the Dolomites page.', '돌로미티 페이지에서 저장을 누르세요.'));
    await page.locator('textarea').blur();
    const r = await page.locator('.screen').boundingBox();
    const action = { x: r.x + r.width * 0.844, y: r.y + r.height * 0.767 };
    await guide.step(page, {
      title: t('Mark where to click', '클릭할 위치 표시하기'),
      description: t(
        'Write the title and instruction, then click the image to add a hotspot. Here we want the heart inside Save.',
        '제목과 설명을 적고 이미지에서 클릭할 위치를 누르세요. 여기에서는 저장 버튼의 하트를 표시합니다.',
      ),
      target: await targetAt(page, action),
    });
    await page.mouse.click(action.x, action.y);
    await step(
      '.toolbox button:nth-child(2)',
      t('Cover private details', '민감한 정보 가리기'),
      t(
        'Choose Redact and drag across the detail to hide. We will cover the profile circle in the top right.',
        '가리기를 선택하고 숨길 영역을 드래그하세요. 예시에서는 오른쪽 위 프로필을 가립니다.',
      ),
    );
    await page.locator('.toolbox button:nth-child(2)').click();
    await page.mouse.move(r.x + r.width * 0.899, r.y + r.height * 0.015);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.979, r.y + r.height * 0.123, { steps: 8 });
    await page.mouse.up();
    await step(
      '.redactions button:last-of-type',
      t('Apply the cover to matching layouts', '같은 위치를 한 번에 가리기'),
      t(
        'Copy the cover to all steps when the same private field stays in place. Always inspect each screen before sharing.',
        '같은 자리에 있는 정보라면 모든 단계에 복사할 수 있어요. 위치가 맞는지 한 장씩 확인하세요.',
      ),
    );
    await page.locator('.redactions button:last-of-type').click();
    await page.locator('.toast button').click();
    await page.locator('.toolbox button:first-child').click();
    await step(
      '.main-actions .secondary',
      t('Preview your guide', '가이드 미리 보기'),
      t(
        'Repeat for the other steps. Preview opens the same player your readers will use.',
        '나머지 단계도 편집한 후 미리 보기를 누르세요. 받는 사람과 같은 화면을 볼 수 있어요.',
      ),
    );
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
