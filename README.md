# 말트임 ✈️ — 하루 10분 숏폼 스피킹 (PWA)

바쁜 직장인을 위한 실전 영어 스피킹 앱. 보딩패스 컨셉의 학습 여정으로,
인풋 퀴즈 50% + 아웃풋 스피킹 50%를 매일 10분씩 학습합니다.

## 현재 콘텐츠
- Chapter 1 · GET (Day 1–5) + Chapter 2 · HAVE (Day 6–10)
- 총 100개 학습 아이템 (퀴즈 50 + 스피킹 50)
- 음성인식 발음 채점 (70% 이상 관대 통과, 틀린 단어 빨간 표시)
- 🔇 무음 모드 → 🎤 말하기 대기함 (화장실/회의 중 학습 → 저녁에 입으로 마무리)
- 🛋️ 보너스 라운지 (배운 문장 랜덤 스피드런)
- 🔥 연속 학습 스트릭 (localStorage 저장)
- 발음: TTS(보통/천천히) + YouGlish 실제 원어민 영상 연결

## 실행 방법
```bash
npm install
npm run dev        # http://localhost:5173 (같은 와이파이의 폰에서 --host 주소로 접속 가능)
```

## 배포 (추천: Vercel, 무료)
1. 이 폴더를 GitHub 저장소에 푸시
2. vercel.com → Add New Project → 저장소 선택 → Deploy (설정 그대로)
3. 발급된 https 주소를 폰에서 열기
   - iPhone: 사파리 → 공유 → "홈 화면에 추가"
   - Android: 크롬 → 메뉴 → "홈 화면에 추가"
   → 이후 앱 아이콘으로 전체화면 실행됩니다

⚠️ 마이크(음성인식)는 https에서만 동작하므로, 실사용은 배포 후 https 주소로 하세요.
로컬 개발 중에는 localhost에서만 마이크가 허용됩니다.

## 기기별 음성인식 참고
- Android 크롬: 잘 동작
- iPhone 사파리: Web Speech API 미지원/불안정 → 자동으로 "듣고 따라하기 + 자가 채점" 모드로 전환됩니다.
  근본 해결은 아래 Whisper 업그레이드 참고.

## 다음 단계 로드맵
1. **Whisper STT 서버 연동**: MediaRecorder로 녹음 → 서버(Vercel Functions)에서
   OpenAI Whisper API 호출 → 모든 기기에서 동일한 고품질 채점
2. **원어민 음성 mp3**: OpenAI TTS / ElevenLabs로 문장별 mp3 사전 생성 → /public/audio에 포함
3. **Chapter 3~10**: src/data.js에 같은 구조로 추가하면 자동 반영
4. **간격 복습**: 완료일 기준으로 D+1/D+3/D+7에 다른 유형으로 재출제

## 구조
```
src/data.js   # 커리큘럼 데이터 (여기에 챕터 추가)
src/app.jsx   # 전체 UI/로직
public/       # PWA 매니페스트, 아이콘, 서비스워커
```
