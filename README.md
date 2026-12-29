<p align="center">
  <img src="docs/images/hero.webp" alt="낮, 저녁, 밤의 Orbit 홈 화면" width="100%">
</p>

<h1 align="center">Orbit</h1>

<p align="center">
  <b>가까운 알림일수록 더 가까이.</b><br>
  시간을 깊이로 보여주는 글래스 3D 리마인더 앱
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo_SDK-58-0E2A35?logo=expo&logoColor=white" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/React_Native-0.88-3B7A99?logo=react&logoColor=white" alt="React Native 0.88">
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0">
</p>

## 움직이는 모습

<table>
  <tr>
    <td width="300">
      <img src="docs/images/demo.webp" alt="시간 막대로 저녁 알림까지 이동했다가 돌아와, 알림을 완료하고 되돌리는 모습" width="280">
    </td>
    <td>
      <h3>시간은 깊이</h3>
      곧 울릴 알림은 맨 앞에 크게, 나중 알림은 뒤에 작게 보입니다.
      <h3>하늘은 시간대</h3>
      알림을 넘기면 하늘이 그 알림의 시간에 맞춰 낮, 저녁, 밤으로 바뀝니다.
      <h3>모양은 종류</h3>
      캡슐은 건강, 큐브는 일, 고리는 생활, 구슬은 사람입니다.
      <h3>실수해도 괜찮게</h3>
      완료를 잘못 눌러도 바로 <b>되돌리기</b>로 복구합니다.
    </td>
  </tr>
</table>

## 화면

<table>
  <tr>
    <td align="center"><img src="docs/images/ring.webp" alt="알림이 울리는 화면"></td>
    <td align="center"><img src="docs/images/add.webp" alt="새 알림을 추가하는 화면"></td>
    <td align="center"><img src="docs/images/snooze.webp" alt="알림을 미루는 화면"></td>
    <td align="center"><img src="docs/images/list.webp" alt="전체 알림 목록 화면"></td>
  </tr>
  <tr>
    <td align="center"><b>울림</b><br>완료하거나 다시 알리기</td>
    <td align="center"><b>추가</b><br>자주 쓰는 시간은 한 번에</td>
    <td align="center"><b>미루기</b><br>다시 울릴 시각을 미리 확인</td>
    <td align="center"><b>목록</b><br>시간대별로 한눈에</td>
  </tr>
</table>

## 사용법

| 하고 싶은 일 | 방법 |
| --- | --- |
| 다음 알림 보기 | 카드를 위아래로 밀거나, 뒤쪽 카드를 누르기 |
| 원하는 시간으로 이동 | 아래 시간 막대를 누르거나 끌기 |
| 알림 추가 | 오른쪽 아래 **+** |
| 알림 수정 | 맨 앞 카드의 제목 누르기 |
| 반복 | 추가 화면에서 한 번 / 매일 / 매주 선택 |

알림은 서버 없이 휴대폰 안에만 저장됩니다.

## 실행하기

```sh
npm install
npx expo start
```

아이폰에 [Expo Go](https://expo.dev/go)를 설치하고 카메라로 QR을 찍으면 열립니다. 알림이 울리려면 알림 권한을 허용해야 합니다.

```sh
npm test            # 로직 테스트
npm run typecheck   # 타입 검사
npm run lint        # 코드 검사
```

## 구조

```
src/
├── app/          화면: 홈, 추가/수정, 울림
├── components/   카드 더미, 시간 막대, 하늘, 3D 오브젝트, 다이얼
└── lib/
    ├── reminders.ts   시간 계산, 완료와 미루기, 반복
    ├── notify.ts      휴대폰 알림 예약
    └── store.tsx      상태와 저장
```

**만든 도구:** Expo Router, Reanimated, Gesture Handler, Expo Notifications, React Native SVG

**디자인:** [Figma에서 보기](https://www.figma.com/design/9JEuuZtdQP60tJ3jiRMDSb)

<sub>화면 이미지는 앱의 웹 빌드를 아이폰 크기로 촬영한 것으로, 실제 아이폰에서는 유리 질감이 조금 다르게 보일 수 있습니다.</sub>
