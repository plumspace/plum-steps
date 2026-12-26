<h1><img src="./src/assets/logo.svg" width="32" alt=""> Plum Steps</h1>

화면 녹화를 따라 할 수 있는 가이드로 바꿔 **HTML 파일 하나**로 전달하세요. 나중에 화면이 바뀌면 그 파일을 편집기에 다시 넣어 수정할 수 있어요.

**[편집기 열기](https://plumspace.github.io/plum-steps/)** · [클릭하면서 배우기](https://plumspace.github.io/plum-steps/guide-ko.html) · [오프라인 편집기 다운로드](https://github.com/plumspace/plum-steps/releases/latest/download/plum-steps.html) · [English](README.md)

[![달리는 말의 연속사진 위에 클릭할 지점을 표시한 편집 화면. 오른쪽에 설명이, 아래에는 네 단계가 보입니다.](docs/editor-ko.png)](https://plumspace.github.io/plum-steps/)

## 처음 써 보기

1. [첫 화면](docs/start-ko.png)에서 사진 아래 재생 버튼을 눌러 보세요. **예제 편집하기 → 미리 보기**로 들어가면 다른 사람이 받을 화면이 열립니다. 언어는 첫 화면 오른쪽 위에서 바꿀 수 있어요.
2. 첫 화면에서는 **파일 열기**, 편집기에서는 **새 가이드**를 눌러 녹화 파일이나 스크린샷을 가져오세요. 이미지를 붙여넣거나 소리 없이 화면을 녹화할 수도 있어요. 준비된 파일이 없다면 [8초짜리 예제 영상](docs/motion.webm)을 써 보세요.
3. 자동으로 찾은 장면 중 필요 없는 것은 빼고 빠진 장면은 영상을 멈춰 추가하세요. 단계별로 제목과 설명을 적은 뒤 화면에서 클릭할 곳을 누르세요.
4. **가리기**를 선택하고 숨길 정보를 드래그하세요. 모든 단계를 확인한 뒤 **내보내기 → 클릭형 HTML**로 저장하세요. 저장한 파일을 브라우저에서 열면 직접 따라 해 보고 확대하거나 인쇄할 수 있어요.

가입이나 확장 프로그램, API 키가 필요 없습니다. 인터넷 없이 사용하려면 오프라인 편집기 HTML을 내려받아 브라우저에서 여세요.

## 용도에 맞춰 내보내기

| 파일 | 추천 용도 | 구성 |
| --- | --- | --- |
| 클릭형 HTML | 사용법 안내, 인수인계, 고객 지원 | 클릭 위치, 방향키 이동, 자동 재생, 확대, 인쇄 및 PDF 저장 |
| Markdown ZIP | GitHub, 사내 위키 | README와 번호가 찍힌 PNG 이미지 |
| GIF | 프로젝트 소개, 업데이트 공지 | 단계별 화면, 번호, 짧은 제목을 지정한 간격으로 반복 |

녹화에서 바뀐 화면이 잠시 멈추는 구간을 찾습니다. 클릭 기록을 추출하거나 설명을 자동으로 쓰지는 않아요. 작은 메뉴가 빠졌다면 감지를 **더 많이**로 바꾸거나 해당 장면을 직접 추가하세요.

## 공유 전 확인

- 영상과 스크린샷을 브라우저에서 처리합니다. 서버에 미디어를 올리지 않으며 분석 도구를 사용하지 않습니다.
- **자동 저장되지 않습니다.** 탭을 닫기 전에 HTML을 내려받으세요. 저장한 HTML은 편집기에 다시 넣어 수정할 수 있습니다.
- 내보낼 때 가린 부분은 해당 이미지의 픽셀에서 지워집니다. 같은 정보가 다른 단계나 설명에 남지 않았는지 확인하세요. 내보낸 파일에는 원본 영상과 파일명, 작업 기록이 들어가지 않습니다.
- 가이드는 최대 48단계, 영상은 최대 5분·512MiB입니다. PNG, JPEG, WebP는 장당 최대 32MiB이고 긴 쪽을 최대 1,920px로 맞춥니다.
- 영상 재생과 녹화 지원은 브라우저에 따라 다릅니다. 녹화에는 데스크톱 Chromium 계열을 권장합니다. 신뢰하는 사람이 보낸 HTML만 여세요. HTML 첨부가 차단된 곳에서는 PDF나 Markdown 묶음을 사용하세요.

## 개발과 자동화

기존 Playwright 테스트에서 [연동 파일](https://github.com/plumspace/plum-steps/releases/latest/download/plum-steps.mjs)을 불러와 화면을 캡처하고 버튼 위치를 표시할 수 있습니다. [사용 예제](README.md#build-from-a-playwright-test)와 [실제 가이드 생성 코드](scripts/tour.mjs)를 참고하세요.

Node.js 24와 npm을 사용합니다.

```sh
git clone https://github.com/plumspace/plum-steps.git
cd plum-steps
npm ci --ignore-scripts
npm run build
```

`dist/index.html`을 열면 됩니다. [개발 및 테스트 안내](CONTRIBUTING.md) · [파일 형식과 처리 방식](docs/format.md)

[Plum](https://github.com/plumspace)이 OpenAI Codex의 도움을 받아 만들었습니다. 예제 사진은 미국 의회도서관이 소장한 에드워드 머이브리지의 [*The Horse in Motion* (1878)](https://www.loc.gov/item/97502309/)입니다. 첫 화면에서는 말이 서 있는 마지막 사진을 제외하고 11장을 재생합니다. [MIT 라이선스](LICENSE).
