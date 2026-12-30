# Mesh Studio preview (phase 1)

Independent development workspace in the existing 3d-mesh-viewer repository. The root viewer is unchanged. No painting, AI, slicing, or production deployment.

## Build
```sh
cd studio
npm install
npm run check
npm run build
```
The build fetches the MIT-licensed Printproof parser at commit 89be547cb79a2e766c42ad84378e4fa55af6a423, bundles it with Three.js, and copies the existing libarchive WASM vendor files. It produces static files in studio/dist. Build-time internet is required; model processing is local in the browser. Third-party license notices are shipped with the build. To test locally, serve the dist directory over loopback (for example Python's http.server), or deploy dist to a static preview host.

## Features
- Bambu/Orca-family and Prusa project parsing via Printproof; per-plate selection and filament palette. Standard 3MF via ThreeMFLoader. The exact decoder can reduce very dense paint subdivisions according to its face-budget safeguard; universal vendor compatibility is not claimed.
- ZIP/RAR/7z model selection, STL/OBJ/GLB/FBX imports. No nested archives or external texture resource resolution promised.
- Touch orbit, model fit and front view, 90-degree orientation, perspective/orthographic cameras.
- Original color, clay, wireframe and unlit styles; adjustable background, floor, light, roughness, shadows.
- PNG/JPEG/WebP stills, optional transparent PNG/WebP, up to 4096px subject to device limits; 512px looping turntable GIF; colored GLB; original 3MF package download (no slicer profile edits).
- No original file modifications. GLB is a display mesh, not a replacement slicer project.

## Validation required before merge
Run real Bambu, Orca, Prusa, standard-color and multiplate examples; compare paint boundaries and placement with the originating slicer. Verify archive handling, exported images, animation, and large-model memory on the user's Android device. Generic formats that omit physical units (OBJ/FBX) have unverified scale; STL assumes mm. This is not a universal 3MF editor or a slicer.

## Browser smoke tests
After building, run `npx playwright install chromium` and `npm run test:browser`. The test uses the upstream MIT-licensed 3MF examples, tests a standard-color 3MF, a real multipalette Bambu/Orca-family file and a Prusa file, verifies PNG, GIF, GLB and unchanged original 3MF downloads, and records screenshots. It does not replace Android device testing.
