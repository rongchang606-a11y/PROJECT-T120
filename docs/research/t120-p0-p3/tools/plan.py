"""Generate an evidence diagram from the runtime maps and P0 measured viewports."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

study = Path(__file__).resolve().parent.parent
repo = study.parents[2]
maps = json.loads(
    subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import {SPACES} from './src/spaces.js'; console.log(JSON.stringify(SPACES))"],
        cwd=repo,
    )
)
samples = {s["name"]: s["space"] for s in json.loads((study / "data/p0.json").read_text())["studies"]}
image = Image.new("RGB", (1536, 724), "#e8ecea")
draw = ImageDraw.Draw(image)
font_path = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
def font(size):
    return ImageFont.truetype(font_path, size, index=2)

ink, muted = "#20343b", "#496470"
draw.text((34, 18), "战斗空间结构对照", fill=ink, font=font(33))
draw.text((35, 70), "同一米制比例   ·   858 × 396 横屏   ·   虚线为 CT 出生首采样位的手机镜头", fill=muted, font=font(20))
for idx, key in enumerate("ABC"):
    m, stats = maps[key], samples[key]
    left, top, scale = 34 + idx * 498, 176, 6.14
    def xy(p):
        return left + scale * p["x"], top + scale * p["y"]
    def rectangle(shape, fill, outline=None):
        x, y = xy(shape)
        draw.rectangle((x, y, x + scale * shape["w"], y + scale * shape["h"]),
                       fill=fill, outline=outline, width=2)
    draw.text((left, 121), f'{key}   {m["name"]}', fill=ink, font=font(23))
    rectangle({"x": 0, "y": 0, "w": m["w"], "h": m["h"]}, "#c7d3d0")
    for floor in m["floors"][-3:] if key == "C" else []:
        if floor["kind"] == "dock":
            rectangle(floor, "#a5c9bd")
    for site, shape in m["sites"].items():
        rectangle(shape, "#e0b670", "#8f5527")
        x, y = xy(shape["pin"])
        draw.text((x, y), site, anchor="mm", fill="#583519", font=font(19))
    for wall in m["walls"]:
        rectangle(wall, {"wall": "#39515a", "roof": "#61737a", "crate": "#8a6e4e"}.get(wall["kind"], "#677660"))
    for site, groups in m["routes"].items():
        for i, group in enumerate(groups):
            draw.line([xy(q) for q in group], fill=("#8b4a24" if i == 0 else "#216758"), width=2)
    for side, points in m["spawn"].items():
        for p in points:
            x, y = xy(p)
            draw.ellipse((x - 3, y - 3, x + 3, y + 3), fill=("#24739c" if side == "CT" else "#a6382e"))
    x, y = xy(stats["view"])
    w, h = stats["view"]["w"] * scale, stats["view"]["h"] * scale
    for edge, end in [(y, x + w), (y + h, x + w)]:
        for val in range(int(x), int(end), 12):
            draw.line((val, edge, min(val+7, end), edge), fill="#fcfbef", width=2)
    for edge in (x, x+w):
        for val in range(int(y), int(y+h), 12):
            draw.line((edge, val, edge, min(val+7, y+h)), fill="#fcfbef", width=2)
    caption = f'{m["w"]:g} × {m["h"]:g} m   /   {stats["viewArea"]:.0f} m² 镜头'
    draw.text((left, 582), caption, fill=muted, font=font(18))
draw.line((35, 628, 35 + 61.4, 628), fill=ink, width=4)
draw.text((105, 614), "10 m", fill=ink, font=font(18))
draw.text((188, 614), "蓝点 CT  ·  红点 T  ·  A / B 植弹区  ·  色线为 T 战术路标序列", fill=ink, font=font(18))
draw.text((35, 663), "平面取自运行地图几何。色线连接路标，实际可走路径由 A* 绕开障碍。", fill=muted, font=font(18))
image.save(study / "media" / "p0-geometry.png", optimize=True)
