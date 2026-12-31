# Tech stack — latest technology

Amishka ගේ තීරණය (2026-12-31): මේ game එක හදනකොට latest technology use කරන්න,
React වගේ latest ඒවා.

## Stack

| Layer | Technology | ඇයි / Why |
| --- | --- | --- |
| UI / HUD / menus | **React** (latest) + **TypeScript** | Professional component structure, type safety |
| Build tool | **Vite** (latest) | Fast dev server + live preview, optimised production build |
| 3D engine | **Babylon.js** (latest), **WebGPU** with WebGL2 fallback | Full game engine එකක්: PBR, shadows, bloom, fog, clustered lighting, large-world support. Amishka තෝරගත්තේ Three.js වෙනුවට (2026-12-31) |
| React + engine | React canvas එක වටේ UI layer එක, Babylon scene එක direct | HUD/menus React, 3D world එක Babylon — frame එකට React re-render නෑ |
| State | **Zustand** | HUD/game state, React re-render නැතුව fast |
| Physics | **Havok** (Babylon built-in) | AAA games වල use කරන physics engine එක, Babylon එකටම built-in |
| Models | GLB (glTF 2.0), Draco/Meshopt compression | Small download, fast load |
| Textures | PBR (albedo/normal/roughness), KTX2 compression | Realistic surfaces, small size |
| Post-processing | Bloom, SSAO, FXAA/MSAA, ACES tone mapping | AAA look එක |
| Hosting | GitHub Pages (static build) | Live link එක refresh කරලා බලන්න |

## Rules

- React එක UI/HUD/menus වලට විතරයි. 3D scene එක හැම frame එකේම React
  re-render කරන්නේ නෑ — renderer එක direct දුවනවා, නැත්නම් FPS බහිනවා.
- WebGPU නැති device එකක WebGL2 fallback එක auto වැඩ කරන්න ඕනේ.
- Quality auto-scale: Ultra / Smooth, FPS එක බලලා.
- Build එක static files විදිහට GitHub Pages එකට යනවා.
  හැම build එකකම loading screen එකේ build stamp එක පේන්න ඕනේ.
- Code එක `src/` ඇතුළේ modules විදිහට: components, scene, world, controls, hud.
  එක ලොකු file එකක් නෙවෙයි.

## High-quality latest technology (quality එක වැඩි කරන ඒවා)

- **WebGPU compute shaders** — GPU එකෙන්ම particles, grass, culling වගේ වැඩ.
- **Clustered lighting** (Babylon 9) — lights සිය ගාණක් වුණත් FPS නොබැහැ: street lights, කඩ lights, වාහන headlights.
- **Volumetric lighting** — උදේ මීදුම මැදින් එන sunlight shafts, බලංගොඩ උදේ look එකට.
- **Gaussian Splatting** — ඇත්ත තැනක් photo වලින් 3D scan එකක් වගේ දාන්න පුළුවන් latest tech එක. Landmark එකකට හොඳයි, හැබැයි collision/edit කරන්න අමාරුයි, ඒ නිසා main world එක mesh වලින්, splat එක විශේෂ තැන්වලට විතරක්.
- **PBR + IBL/HDRI lighting** — ඇත්ත ලෝකේ ආලෝකය වගේ materials උඩ වැටෙන විදිහ.
- **TAA + post-processing** — bloom, SSAO, depth of field, motion blur, ACES tone mapping.
- **LOD + GPU instancing + occlusion culling** — ඈත දේවල් සරලව, ලඟ දේවල් detail එකට; ගස්/කණු දාස් ගාණක් FPS නොබැහැ.
- **Streaming world (tiles)** — මුළු town එකම එකපාර load නොකර, යන යන පැත්ත load වෙන විදිහ.
- **KTX2/Basis textures + Draco/Meshopt models** — quality එක එහෙමම, download size එක පොඩියි.
- **WebAssembly + Web Workers** — physics/AI වැඩ main thread එකෙන් වෙන් කරලා, FPS එක රැකගන්න.
- **Animation retargeting** — එක animation එකක් වෙනස් චරිතවලට දාන්න.
- **Spatial audio (Web Audio)** — වාහන, කුරුල්ලෝ, පාරේ සද්දේ direction එකත් එක්ක.
- **PWA + OPFS cache** — දෙවෙනි පාර load වෙන්නේ ඉක්මනට, offline වුණත් වැඩ.

නෑ කියන්න ඕනේ ඒවා: DLSS/ray tracing වගේ AAA tech browser එකේ තාම practical නෑ.
Quality එක එන්නේ engine එකෙන් විතරක් නෙවෙයි — හොඳ models, textures, lighting එකෙන්.
