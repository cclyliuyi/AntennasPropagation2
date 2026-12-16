# 电磁空间大作战 · 场景素材说明

## 生成与使用

海岸和云层由内置 image_gen 工具生成。场景为虚构地貌，不代表某一地区的实际地理或气象观测。海岸全景存为 [panorama.webp](../public/spectrum/panorama.webp)，透明云层存为 [cloud.webp](../public/spectrum/cloud.webp)。用 FFmpeg 编码 WebP，质量分别为 88 和 87，云层宽度缩至 768 像素。小尺寸的云层便于离线加载。

九个平台均由教材自有 Three.js 几何生成。预览来自同一几何的 Blender 5.2 Cycles 透明渲染，重新生成方式见 [项目说明](../README.md)。屏幕位置、地形高度、平台间距与运动时间均为讲解做了压缩。实际使用的仪器数据见 [来源清单](../src/components/spectrum/sources.ts)。

## 海岸全景生成提示词

```text
Use case: photorealistic-natural
Asset type: panoramic empty background environment for a premium interactive science textbook, 16:10 landscape, edge-to-edge.
Create an extraordinarily beautiful, physically detailed, cinematic aerial photograph from very high above a rugged lush forested mountainous Pacific coastal region. Very wide establishing view, camera looking obliquely out over the sea. A cobalt navy upper sky fading to azure with a faint pale cyan atmospheric rim on a gently curved horizon about 39 percent down the picture, deep enough blue up top for space objects to be placed later. Soft small banks of intensely sunlit cumulus along the distant horizon. The LEFT HALF below this is terrestrial: majestic steep green ridged mountains with some bare rock peaks rise at left midground out of layered misty valleys. A winding silver-blue river snakes in s-curves out of the lush lower left valley, through a small detailed village and coastal plain at center and out into a turquoise estuary. Roads and tiny detailed building clusters. The lower left foreground has a high grassy ridge with a winding paved mountain road. The RIGHT HALF below horizon is luxurious, textured deep sapphire and teal open ocean, small rocky islands near the distant shore, soft rippling, white surf against cliffs, luminous sun glints toward far right on the water. The main coastline sweeps diagonally from center near horizon to bottom slightly right of center. Airy clear visibility, early morning warm sunlight grazing the mountain peaks from upper right off-frame, cool shadows, subtle wisps of mist localized in the river valley. Fresh, atmospheric, vivid and believable colors, meticulous satellite photography level of detail, realistic natural depth. No foreground elements obstructing the view, no airplanes, vehicles, boats, satellites, antennas, words, text, graphics, lines, diagrams, labels, borders, HUD, stars or icons. A single seamless landscape, not a map graphic.
```

## 透明云层生成提示词

```text
Use case: photorealistic-natural. Asset type: a transparent foreground layer for a realistic aerial landscape photograph. A single isolated small summer thundercloud bank seen a little from above with full fluffy three-dimensional cauliflower-shaped bright sunlit billows at the top, cool very dark bluish slate gray stormy underside, dark dense center, and wispy fraying edges. Sunlight from upper right side, silver rim. Atmospheric photographic realism. Wide horizontal distribution about 2.5 to 1, a single connected cloud, compact but organically uneven, lower at the sides. The entire cloud should fit with a slim clear margin on all sides, softly dissolving into real alpha transparency along the edges. JUST THE CLOUD floating in isolation. NO background, no horizon, no sky between clouds, no landscape, no rain, no lightning, no text or drawn elements, no bokeh. True transparent background.
```
