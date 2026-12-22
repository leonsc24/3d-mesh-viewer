<div align="center">

# ◈ 3D Mesh Viewer

**Open. Inspect. Explore.**

A lightweight, browser-based 3D model viewer built for 3D printing enthusiasts, collectors, artists and makers.

[![Launch Web App](https://img.shields.io/badge/LAUNCH_WEB_APP-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white)](https://leonsc24.github.io/3d-mesh-viewer/)
[![STL%20%26%20OBJ](https://img.shields.io/badge/MESH-STL_%26_OBJ-475569?style=for-the-badge)](#supported-formats)
[![ZIP%20%26%20RAR](https://img.shields.io/badge/ARCHIVES-ZIP_%26_RAR-475569?style=for-the-badge)](#supported-formats)

[**Open the viewer →**](https://leonsc24.github.io/3d-mesh-viewer/) · [Features](#features) · [Quick start](#quick-start)

[<img src="preview.png" alt="3D Mesh Viewer interface with the material menu open and an illustrative blue trefoil model" width="100%">](https://leonsc24.github.io/3d-mesh-viewer/)

<sub>Interface preview using an illustrative sample mesh.</sub>

</div>

---

## Your models. Your device.

Inspect 3D geometry without opening a slicer, installing desktop software, or manually extracting every supported archive. Load individual meshes or view multiple model parts contained in one archive, right from your browser.

Model files are parsed and rendered locally on your device; the viewer does not upload them to a processing server. An internet connection may be required to load the web application and its dependencies.

## Features

| | Capability | Description |
| :--: | :-- | :-- |
| 📦 | Archive viewing | Open ZIP and supported RAR archives and display STL/OBJ meshes inside. |
| 🧊 | Interactive 3D rendering | Rotate, pan and zoom around your models using touch or mouse controls. |
| 🎨 | Five material modes | Signature Shimmer, Chrome / Metal, Glass / Transparent, X-Ray / Ghost and Wireframe. |
| 🌈 | Custom tint | Adjust the displayed material color without changing the original file. |
| 📐 | Bounding box | Inspect width, height and depth with millimeter, centimeter or inch display options. |
| 🧭 | Six camera views | Front, back, left, right, top and bottom. |
| 🎯 | Auto-center & fit | Reframe the loaded geometry with a single action. |
| 🔢 | Mesh statistics | Inspect the loaded file name, polygon and vertex counts. |
| 📱 | Mobile-friendly interface | Compact controls for phones, tablets and desktop browsers. |
| 🔒 | Local model processing | Mesh parsing, archive extraction and rendering occur in the browser. |

## Supported formats

| Extension | Type | Behavior |
| :-- | :-- | :-- |
| `.stl` | Stereolithography mesh | Opens directly. |
| `.obj` | Wavefront mesh | Opens directly. |
| `.zip` | ZIP archive | Extracts and displays supported mesh entries. |
| `.rar` | RAR archive (RAR4 / RAR5) | Uses the bundled libarchive WebAssembly extraction engine. |

> RAR support requires the `vendor/libarchive/` resources to be deployed alongside the viewer. Password-protected, multipart and unusually large archives may not work. RAR compatibility can vary with archive features and browser memory.

## Quick start

1. Open the **[3D Mesh Viewer](https://leonsc24.github.io/3d-mesh-viewer/)** in your browser.
2. Select **Open File / ZIP / RAR** and choose a supported file from your device.
3. Drag to rotate, pinch or scroll to zoom, and use two-finger drag or right-mouse drag to pan.
4. Open **Menu** to change materials, tint, grid, bounding box and camera views.

### Add to your home screen

On Android, open the viewer in Chrome and use **⋮ → Add to Home screen** (or **Install app**, if offered). On iOS, open it in Safari and select **Share → Add to Home Screen**. Availability depends on the browser. No Termux or dedicated backend is required to use the hosted viewer.

### Measurement note

STL and OBJ do not reliably encode physical units. Measurements assume the source coordinates are in millimeters; changing the displayed units converts that assumption rather than calibrating the original model. The viewer is intended for visual inspection, not slicing, mesh repair or guaranteed dimensional validation.

## Built with

- [Three.js](https://threejs.org/) — WebGL rendering, mesh loaders and orbit controls
- [JSZip](https://stuk.github.io/jszip/) — ZIP archive extraction
- [libarchive.js](https://github.com/nika-begiashvili/libarchivejs) — WebAssembly archive extraction
- HTML, CSS and JavaScript — lightweight interface with Telegram Mini App integration
- [GitHub Pages](https://pages.github.com/) — static web hosting

## Feedback & issues

Found an archive that will not open, a rendering problem, or an idea for a new feature? [Open an issue](https://github.com/leonsc24/3d-mesh-viewer/issues) with your browser, device, file format and a description of the problem. Avoid posting private or proprietary model files.

---

<div align="center">

**Built for makers. Designed for simplicity.**

[![Open 3D Mesh Viewer](https://img.shields.io/badge/OPEN_3D_MESH_VIEWER-2563EB?style=for-the-badge&logoColor=white)](https://leonsc24.github.io/3d-mesh-viewer/)

</div>
