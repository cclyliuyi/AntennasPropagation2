# 电磁图志与写给读者 · 卷首插画

两张底图由内置 image_gen 生成，使用 FFmpeg 编为 WebP。标题、按钮、读数和物理图形都由教材绘制，图片中没有排版文字。无需连接图像服务即可使用教材。

| 用途 | 文件 | 像素尺寸 | WebP 质量 |
| --- | --- | --- | --- |
| 电磁图志 | [夜山与发射塔](../public/frontispieces/field-atlas-night.webp) | 2172 × 724 | 91 |
| 写给读者 | [桌上的收音机](../public/frontispieces/preface-radio.webp) | 1536 × 1024 | 89 |

发射塔上方的波纹由 [AtlasCover](../src/components/field/AtlasCover.tsx) 叠加，仅作插画。进入图版后，图形与读数来自 [物理模型](../src/components/field/models.ts) 和各章计算函数。收音机的拉杆、刻度盘和读数由 [PolarizationPrelude](../src/publication/PolarizationPrelude.tsx) 生成，插图中的收音机本体不参与计算。换图时需校准铰链位置和拨动区域。

## 电磁图志生成提示词

```text
Use case: illustration-story
Asset type: wide, full-bleed horizontal panorama for the NIGHT frontispiece of an exquisite Chinese university textbook on radio propagation. Art only. Landscape aspect ratio 3:1 (as wide as possible).
Make an extraordinary nocturne in the form of a finely engraved Chinese shanshui landscape printed on midnight petrol teal paper. An elegant, very tall, slender tapered steel lattice radio broadcast mast with precise cross bracing, a tiny warm copper beacon at its very tip and a tiny transmission hut at its base, standing on a craggy pine-clad summit centered at 66 percent of the width. The peak and spire are the focal point. Put the tip about a quarter of the way down the image and the foot at 72 percent down. Behind this, multiple receding silhouettes of finely etched, jagged and wooded Chinese mountain ridges part to reveal a luminous silver celadon winding river fading into distant atmospheric mist, a few glints of tiny copper lights twinkling in a far riverside village on the right. A striking engraved pine branch frames the lower right edge, giving scale and depth. Sparse pinprick stars overhead. A small coppery textured full moon low towards the far right above a ridge. Quiet, expansive, a sense of listening at great distance.
IMPORTANT for composition: the entire LEFT 43 percent of the canvas should be almost blank, smooth very dark midnight teal sky, only very faint shadowy misty mountain silhouettes at the very bottom there. Concentrate the exquisite detail and light on the RIGHT HALF. Essential subjects must fit within the middle 68% of the image height for a panoramic crop. Keep the sky around the tower open and dark, radio wave curves will be drawn programmatically later. NO graphic or curving lines in the sky. No text anywhere.
Style: sumptuous hand-engraved intaglio print, extraordinary hairline hatching and stippling as in a nineteenth century scientific atlas or a finely illustrated banknote, elegant modern Chinese printmaking, precise linear textures. Limited inks: deep dark blue-green, light dusty turquoise, warm ivory highlights, very sparse burnished orange copper. No purple, no neon, no big glow, no photo, no flat vector, no satellite dish, no second tower, no labels or letters, no border, no symbols, no watermark, no UI.
```

## 写给读者生成提示词

```text
Use case: illustration-story
Asset type: warm, intimate horizontal editorial illustration for the frontispiece of a letter to readers of a beautifully printed science book. Landscape aspect ratio 3:2. Artwork only.
An extraordinarily fine vintage copperplate engraving of a single stylish 1960s portable transistor radio on the desk of a radio enthusiast, on warm pale ivory book paper. The radio is a handsome compact horizontal rectangle with rounded corners, a luxurious finely crosshatched muted pine-teal case, elegant cream trim, a realistic circular perforated speaker grille to the left on the front, an analog tuner scale with fine ticks and a tiny burnt orange needle, two small tactile silver knobs to the right. No lettering. The radio is the star, near front view looking slightly down to show a sliver of its top and right side. An open cream notebook and a single beautiful dark fountain pen lie in the lower LEFT foreground on the warmly lit desk, a fine little hand-drawn sinusoid on the page. In the far background along the extreme RIGHT edge only, a window jamb, a small pine branch from outside the window, lightly etched, pale misty distant mountains. The wooden desktop and everything else fades softly into unprinted ivory paper on left edge. Beautiful side lighting, exceptional stillness.
ESSENTIAL LAYOUT for the interactive book: Place radio in LOWER RIGHT half, radio body spans x=34% to 87%, and y=51% to 89% of the whole image. NO antenna sticking out anywhere, no rod, no handle on top of radio, plain flat clear top edge. We will attach a movable telescoping rod at the upper left corner of the radio later in code. All the area ABOVE the radio and to its LEFT must be empty pale cream paper. The upper half is mostly entirely blank ivory with subtle printed paper texture. Do not fill this negative space. Keep complete radio, including both ends, fully in frame.
Style: Chinese literary hand-illustrated natural science volume, refined nineteenth century scientific engraving meets elegant Chinese ink painting. Stunning fine hairline linework, banknote-like intaglio hatching, stippling, calm and luminous. Restricted ink on off-white ivory paper: rich dark pine teal #133f40, soft desaturated verdigris and sparse tiny copper orange accents. No heavy black shadows, no sepia wash, no cartoon, no flat vector, no photography or 3D. No people or hands. No visible antenna. No text, no numbers, no lettering, no branding, no formulas, no borders, no UI.
```
