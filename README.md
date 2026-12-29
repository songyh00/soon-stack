# SoonStack

A glass-style 3D reminder app for iPhone that shows time as depth.

SoonStack stacks reminders like sheets of glass: the sooner a reminder is due, the closer and larger it appears. The sky behind the cards follows the time of day of the reminder in front.

![SoonStack home screen in the day, evening, and night](docs/images/hero.webp)

---

## Overview & Key Features

- **Time as Depth**: Browse upcoming reminders as a 3D card stack, by swiping the cards or dragging the timeline below them.
- **Time-Aware Sky**: The background shifts between day, dusk, and night to match the selected reminder.
- **Shape-Coded Categories**: Recognize a reminder at a glance by its 3D object: capsule (health), cube (work), ring (daily life), and sphere (people).
- **Quick Add & Snooze**: Set a reminder with one-tap presets or a time wheel, repeat it daily or weekly, and see the exact time before snoozing.
- **On-Device by Design**: Store data with AsyncStorage and schedule local notifications, with no server or account.

---

## Demo

<p align="center">
  <img src="docs/images/demo.webp" alt="Moving to an evening reminder, completing one, and undoing it" width="280">
</p>

| Alert | Add | Snooze | List |
| --- | --- | --- | --- |
| ![Alert screen for a due reminder](docs/images/ring.webp) | ![Screen for adding a reminder](docs/images/add.webp) | ![Snooze options with exact times](docs/images/snooze.webp) | ![All reminders grouped by time of day](docs/images/list.webp) |

Captured from the web build at iPhone size, with a device frame and status bar added. The app interface is in Korean.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **App** | React Native, Expo SDK 58, TypeScript, Expo Router |
| **Motion & Interaction** | Reanimated, Gesture Handler, Expo Haptics |
| **Visuals** | Expo Glass Effect, Expo Blur, Expo Linear Gradient, React Native SVG |
| **Data & Notifications** | AsyncStorage, Expo Notifications (local) |
| **Design** | [Figma](https://www.figma.com/design/9JEuuZtdQP60tJ3jiRMDSb) |

---

## Project Structure

```text
soon-stack/
├── assets/                    # App icons and splash image
├── docs/images/               # README screenshots and demo
├── src/
│   ├── app/                   # Screens: home, add/edit, alert
│   ├── components/            # Card stack, timeline, sky, 3D objects, time wheel
│   ├── lib/
│   │   ├── reminders.ts       # Due times, completion, snooze, and repeat logic
│   │   ├── notify.ts          # Local notification scheduling
│   │   ├── store.tsx          # App state and persistence
│   │   └── curve.ts           # Interpolation helpers for the timeline
│   └── theme.ts               # Day, dusk, and night colors
├── tests/                     # Reminder logic tests
├── app.json
├── package.json
└── README.md
```

---

## Quick Start

Install dependencies and start the development server:

```bash
npm install
npx expo start
```

Scan the QR code with an iPhone that has [Expo Go](https://expo.dev/go) installed, and allow notifications to receive alerts.

### Run Checks
```bash
npm test
npm run typecheck
npm run lint
```
