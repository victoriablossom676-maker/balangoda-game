# Balangoda Game

බලංගොඩ නගරය ඇත්ත තැන්වලම තියෙන විදිහට හදන, browser එකේ play කරන්න පුළුවන් 3D web game එකක්.
Step by step හදනවා: එක step එකක් ඉවර කරලා, play කරලා, හරි කියලා තහවුරු වුණාට පස්සේ විතරයි ඊළඟ step එකට යන්නේ.

A browser-playable 3D game of Balangoda town, Sri Lanka, built step by step.
Each step is finished, played and approved before the next one starts.

## Live play

GitHub Pages link එක repo එකේ About එකේ තියෙනවා. (Live link is in the repository About section.)

## Current status

- **Code එක delete කරලා තියෙන්නේ** (2026-12-31, Amishka ගේ තීරණය). Folder එකයි repo එකයි විතරයි තියෙන්නේ.
- අලුත් build එක පටන් ගන්නේ Amishka එවන map point එකෙන්: ඒ point එකේ 360 Street View එකයි satellite එකයි analyze කරලා, එතන ඉඳන් complete වෙනකම් හදාගෙන යනවා.
- ඒ වෙනකම් live link එකේ game එකක් නෑ.

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| ඇවිදින්න / Walk | WASD + mouse | Joystick + drag |
| දුවන්න / Run | Shift | — |
| වටේ බලන්න / Orbit camera | C | වටේ button |
| Quality | Ultra / Smooth toggle | Ultra / Smooth toggle |

## Project structure

```
balangoda-game/
├── index.html          # playable build (single-file, GitHub Pages entry)
├── README.md
├── CHANGELOG.md
├── docs/
│   ├── REFERENCE.md    # real-place references the build follows
│   ├── BUGS.md         # bug checklist, fixed one by one
│   ├── MODELS.md       # 3D model sources and licences
│   └── TECH-STACK.md   # latest technology stack (React + TypeScript + Vite + Babylon.js/WebGPU)
├── assets/
│   ├── models/         # GLB models
│   ├── textures/       # PBR textures
│   └── sounds/         # sound pack
└── src/                # source modules as the game grows
```

## Roadmap

- [ ] අලුත් ආරම්භය — Amishka එවන map point එක (awaiting the point)

## Notes

- Graphics: browser එකේ උපරිම practical quality එක (PBR materials, soft shadows, bloom, fog). Literal CryEngine/GTA V photoreal නෙවෙයි.
- හැම build එකකම loading screen එකේ build stamp එක පේනවා (උදා: Step 1 v1), cache එකක්ද අලුත් එකක්ද කියලා බලන්න.
