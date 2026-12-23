# 연결 순서 (API 키 0개, 추가 비용 0원)

| 일 | 누가 |
|---|---|
| 주제, 자료 조사, 대본, 팩트체크, 사진 고르기 | Claude 예약 작업 (이미 내는 구독) |
| 사진 | 미국 의회도서관, 저작권 제한 없는 것만 |
| 목소리, 콜라주 애니메이션, 효과음, 음악, 렌더링 | GitHub Actions |
| 구글 드라이브로 보내기 | GitHub Actions |
| 유튜브 업로드 | 너 |

## 한 번만 할 일
1. 구글 드라이브 연결 (약 5분, 안 하면 완성본은 GitHub의 Releases에만 생긴다)
   - 내 컴퓨터에 rclone을 깐다: https://rclone.org/downloads/
   - 터미널에서 `rclone config create drive drive scope=drive.file`을 실행하고, 열리는 브라우저에서 구글 계정으로 허용한다. 이 권한으로는 rclone이 직접 올린 파일만 볼 수 있다.
   - `rclone config show drive`가 보여 주는 내용을 `[drive]` 줄까지 전부 복사한다. 비밀번호와 같으니 다른 데 붙이지 않는다.
   - GitHub 저장소의 Settings, Secrets and variables, Actions, New repository secret에 이름 `RCLONE_CONF`로 붙여 넣는다.
   - 저장소의 Actions, `send to drive`, Run workflow를 누르면 이미 만들어 둔 영상이 드라이브의 `YouTube` 폴더로 간다. 새 영상은 알아서 간다.
2. claude.ai/code/routines에서 **New task**를 누른다.
   - Prompt: `Read WRITER.md in the repository and do exactly what it says. Push directly to main.`
   - Trigger: Schedule, 원하는 요일과 시간
   - Repository: `video-maker`
   - Cloud environment: `Default` (의회도서관 주소를 이미 허용해 둠)
   - Advanced settings, Connectors: 전부 뺀다. 대본 쓰는 데 Gmail이나 Drive는 필요 없다.
3. **Run now**로 한 번 돌려 본다.

## 매번 할 일 (약 5분)
구글 드라이브의 `YouTube` 폴더에서 새 영상을 유튜브에 올린다. 제목, 설명, 태그는 `upload.txt`에서 복사한다. 썸네일은 jpg, 자막은 srt 파일이다.

## 바꾸고 싶을 때
- 주제 지정: `topics.txt`에 한 줄에 하나씩
- 채널 방향, 금지 주제, 말 속도: `channel.json` (`speed` 0.96이 지금 속도, 숫자가 클수록 빠름)
- 목소리: `narrator.py`의 `VOICES`에서 섞는 비율
- 음악: `music/`에 사용권이 있는 mp3를 넣는다. 파일 이름이 `light-`, `tense-`, `slow-`로 시작하면 장면 분위기에 맞춰 고른다. 출처 표시가 필요하면 `music/CREDITS.txt`에 적는다.

## 내 컴퓨터에서 직접 만들 때
    pip install -r requirements.txt && npm ci && npx remotion browser ensure && bash get_model.sh
    python episode.py build episodes/sears.json
