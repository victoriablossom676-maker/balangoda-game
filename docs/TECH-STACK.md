# Tech stack — latest technology

Amishka ගේ තීරණය (2026-12-31): මේ game එක හදනකොට latest technology use කරන්න,
React වගේ latest ඒවා.

## Stack

| Layer | Technology | ඇයි / Why |
| --- | --- | --- |
| UI / HUD / menus | **React** (latest) + **TypeScript** | Professional component structure, type safety |
| Build tool | **Vite** (latest) | Fast dev server + live preview, optimised production build |
| 3D renderer | **Three.js** (latest) with **WebGPU** renderer, WebGL2 fallback | CryEngine-like look එකට browser එකේ උපරිම: PBR, shadows, bloom, fog |
| 3D in React | **React Three Fiber** + **drei** | React components විදිහට scene එක, models load කරන්න ලේසියි |
| State | **Zustand** | HUD/game state, React re-render නැතුව fast |
| Physics | **Rapier** (WASM) — ඕනේ වුණොත් | Realistic physics, fast |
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
