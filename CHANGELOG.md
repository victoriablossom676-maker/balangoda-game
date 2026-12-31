# Changelog

## Code removed — 2026-12-31

- Amishka ගේ තීරණයෙන් Step 1 v1 code එක delete කළා. Folder එකයි repo එකයි තියාගත්තා.
- අලුත් build එක Amishka එවන map point එකෙන්, 360 view එක analyze කරලා පටන් ගන්නවා.

## Step 1 v1 — 2026-12-31

- අලුත් project එක මුල ඉඳන් පටන් ගත්තා (පරණ balangoda-town project එක අතහැරලා).
- Step 1: බලංගොඩ ඔරලෝසු කණුව custom model එකක් විදිහට — සුදු කණු 4,
  කොළ diagonal cladding, live LED clock පැති 4ටම, කොළ උළු වහලය + finial.
- Roundabout එක, පාරවල් 4 (A4 උතුර/දකුණ, Barnes Rathwaththa, AB7 bypass),
  splitter islands, zebra/give-way markings, කඩ, තල් ගස්, street lights,
  දිශා පුවරු, ඈත කඳු.
- First-person ඇවිදීම (WASD + mouse, Shift දුවන්න, phone joystick),
  orbit camera (C), FPS counter, Ultra/Smooth quality toggle.
- වෙනම professional project folder එකක් හැදුවා, GitHub repo එකයි live link එකයි එක්ක.

## 2026-12-31 — Point 1 v1
- Babylon.js chosen over Three.js; latest-tech stack docs.
- Starting point received (Kaltota Rd / AMCC), 360 Street View (Jun 2022) + satellite analysed (docs/REFERENCE-POINT-1.md).
- Step 1 scene: road + zebra, college gate/wall/grounds, NE shop frontage, poles/wires, hills; free third-party GLB vehicles/palms/trees/poles (docs/MODELS.md).
- GitHub Actions Pages deploy.

## 2026-12-31 — 500 m rebuild v2
- Fixed model centring: light/utility poles no longer in carriageway; poles/lamps/vehicles offset from real road centreline.
- 500 m radius from OSM geometry: 180 building footprints, 33 roads; real SRTM/Terrarium elevation terrain (datum 541.5 m, -73..+37 m) with road flattening, terrain-following player collision, building colliders.
- Name boards at POIs, schools, depot, roads. 240 trees avoiding roads/buildings.
- Optimisation: lazy engine chunk, frozen static meshes, shared materials, auto quality drop under 28 FPS, shadow follows player.

## 2026-12-31 — Exact map v3
- Roads/buildings verified against satellite overlay: OSM centreline + footprints align with imagery.
- Curbs, NE sidewalk, junction aprons; facade window textures; bigger name boards from Google Maps label audit (24 named places).
- Removed unnecessary/dated items: billboards, posters, old buses, ambulance/police/lorry, bench.
- Higher-quality vehicle models (1024 textures, 85% geometry retained).
