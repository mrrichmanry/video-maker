# 연결 순서 (API 키 0개, 추가 비용 0원)

| 일 | 누가 |
|---|---|
| 주제, 자료 조사, 대본, 팩트체크, 사진 고르기 | Claude 예약 작업 (이미 내는 구독) |
| 사진 | 미국 의회도서관, 저작권 제한 없는 것만 |
| 목소리, 콜라주 애니메이션, 효과음, 음악, 렌더링 | GitHub Actions |
| 완성본 내려받기 | 네 컴퓨터가 한 시간마다 자동으로 (GitHub에 2일 보관) |
| 유튜브 업로드 | 너 |

## 한 번만 할 일
1. 자동 내려받기 (약 5분, 안 하면 GitHub의 Actions 탭에서 render 실행을 눌러 맨 아래 Artifacts에서 직접 받는다. GitHub는 2일 동안만 둔다). 로그인 정보는 네 컴퓨터 안에만 저장된다.
   - Mac, 터미널에서 (`brew`가 없으면 https://cli.github.com 에서 설치 파일을 받는다):

         brew install gh
         gh auth login -h github.com -p https -w
         gh api repos/mrrichmanry/video-maker/contents/download/mac.sh -H "Accept: application/vnd.github.raw" | bash

   - Windows, PowerShell에서 (첫 줄을 실행한 뒤 창을 새로 연다):

         winget install GitHub.cli
         gh auth login -h github.com -p https -w
         gh api repos/mrrichmanry/video-maker/contents/download/windows.ps1 -H "Accept: application/vnd.github.raw" | Out-String | iex

   - 새 영상은 사용자 폴더 안의 `YouTube` 폴더에 들어온다. 지우거나 옮긴 영상은 다시 받지 않는다. 지우는 방법은 각 스크립트 맨 위에 있다.
   - 구글 드라이브에도 두고 싶으면 구글의 드라이브 데스크톱 앱에서 그 `YouTube` 폴더를 동기화 폴더로 추가한다.
2. claude.ai/code/routines에서 **New task**를 누른다.
   - Prompt: `Read WRITER.md in the repository and do exactly what it says. Push directly to main.`
   - Trigger: Schedule, 원하는 요일과 시간
   - Repository: `video-maker`
   - Cloud environment: `Default` (의회도서관 주소를 이미 허용해 둠)
   - Advanced settings, Connectors: 전부 뺀다. 대본 쓰는 데 Gmail 같은 건 필요 없다.
3. **Run now**로 한 번 돌려 본다.

## 매번 할 일 (약 5분)
컴퓨터의 `YouTube` 폴더에 새로 들어온 영상을 유튜브에 올린다. 제목, 설명, 태그는 `upload.txt`에서 복사한다. 썸네일은 jpg, 자막은 srt 파일이다.

## 바꾸고 싶을 때
- 주제 지정: `topics.txt`에 한 줄에 하나씩
- 채널 방향, 금지 주제, 말 속도: `channel.json` (`speed` 0.96이 지금 속도, 숫자가 클수록 빠름)
- 목소리: `narrator.py`의 `VOICES`에서 섞는 비율
- 음악: `music/`에 사용권이 있는 mp3를 넣는다. 파일 이름이 `light-`, `tense-`, `slow-`로 시작하면 장면 분위기에 맞춰 고른다. 출처 표시가 필요하면 `music/CREDITS.txt`에 적는다.

## 내 컴퓨터에서 직접 만들 때
    pip install -r requirements.txt && npm ci && npx remotion browser ensure && bash get_model.sh
    python episode.py build episodes/sears.json

## 다시 만들기
Actions 탭, render, Run workflow에서 `episodes` 칸에 파일 이름을 적는다 (예: `sears 2026-12-23`).
