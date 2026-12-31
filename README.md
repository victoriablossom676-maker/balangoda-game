# Balangoda Game

බලංගොඩ නගරය ඇත්ත තැන්වලම තියෙන විදිහට හදන, browser එකේ play කරන්න පුළුවන් 3D web game එකක්.
Step by step හදනවා: එක step එකක් ඉවර කරලා, play කරලා, හරි කියලා තහවුරු වුණාට පස්සේ විතරයි ඊළඟ step එකට යන්නේ.

A browser-playable 3D game of Balangoda town, Sri Lanka, built step by step.
Each step is finished, played and approved before the next one starts.

## Live play

GitHub Pages link එක repo එකේ About එකේ තියෙනවා. (Live link is in the repository About section.)

## Current build

- **Step 1 v1 — Clock Tower junction** (2026-12-31)
- බලංගොඩ ඔරලෝසු කණුව: සුදු කණු 4, කොළ diagonal cladding, පැති 4ටම live වෙලාව පෙන්වන LED clock, කොළ උළු pyramidal වහලය
- Roundabout එකයි පාරවල් 4යි: A4 (උතුර/දකුණ), Barnes Rathwaththa Mawatha, AB7 Balangoda Bypass
- Zebra crossings, splitter islands, කඩ සාප්පු, තල් ගස්, දිශා පුවරු (බණ්ඩාරවෙල, කොළඹ 143 km)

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
│   └── MODELS.md       # 3D model sources and licences
├── assets/
│   ├── models/         # GLB models
│   ├── textures/       # PBR textures
│   └── sounds/         # sound pack
└── src/                # source modules as the game grows
```

## Roadmap

- [x] Step 1 — Clock Tower junction
- [ ] Step 2 — (Amishka තෝරන ඊළඟ කෑල්ල / next piece, chosen after Step 1 approval)

## Notes

- Graphics: browser එකේ උපරිම practical quality එක (PBR materials, soft shadows, bloom, fog). Literal CryEngine/GTA V photoreal නෙවෙයි.
- හැම build එකකම loading screen එකේ build stamp එක පේනවා (උදා: Step 1 v1), cache එකක්ද අලුත් එකක්ද කියලා බලන්න.
