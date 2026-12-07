"""Render review figures only from the archived JSON measurements."""
import json
from math import pi
from pathlib import Path
import subprocess

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties, fontManager
from matplotlib.ticker import PercentFormatter

root = Path(__file__).resolve().parents[1]
data = root / "data"
media = root / "media"
model = json.loads((data / "simulation-summary.json").read_text())
rays = json.loads((data / "view-rays.json").read_text())
browser = json.loads((data / "browser-samples.json").read_text())
font_path = subprocess.check_output(
    ["fc-match", "-f", "%{file}", "Noto Sans CJK SC"], text=True
)
fontManager.addfont(font_path)

plt.rcParams.update({
    "font.family": FontProperties(fname=font_path).get_name(),
    "font.size": 10,
    "axes.spines.right": False,
    "axes.spines.top": False,
    "axes.labelcolor": "#26343d",
    "axes.titlecolor": "#162832",
    "text.color": "#162832",
    "figure.facecolor": "#f6f8fa",
    "axes.facecolor": "#f6f8fa",
})

teal = "#147b7a"
amber = "#b76124"
navy = "#193848"

fig = plt.figure(figsize=(12.1, 5.7))
fig.subplots_adjust(top=.81, bottom=.18, left=.115, right=.96, wspace=.26)
left = fig.add_subplot(121)
right = fig.add_subplot(122, projection="polar")
fig.text(.075, .944, "T120 V0.1   战斗基准测量", weight="bold", fontsize=23)
fig.text(.075, .884, "B 预设 · 冻结生产代码 · 结果仅代表记录中的控制条件", color=navy, fontsize=11)

names = ["P12 手枪", "VX-9 冲锋枪", "AR-34 步枪", "SG-8 霰弹枪", "SR-100 狙击枪"]
positions = list(range(len(names)))
for offset, i, color, label in [(-.19, 0, teal, "静止"), (.19, 1, amber, "横移")]:
    y = [p+offset for p in positions]
    values = [r["cases"][i]["firstShotWithDamage"]/r["cases"][i]["n"] for r in model["weapons"]]
    left.barh(y, values, height=.33, color=color, label=label)
    for row, v in zip(y, values):
        left.text(v+.022,row,f"{v:.0%}",va="center",fontsize=9,color=navy)
left.set_yticks(positions,names)
left.set_xlim(0,1.17)
left.set_xticks([0,.25,.5,.75,1])
left.xaxis.set_major_formatter(PercentFormatter(1))
left.set_axisbelow(True)
left.grid(axis="x",color="#d9e1e6",linewidth=.55)
left.invert_yaxis()
left.set_title("8 m 首发造成伤害的比例",loc="left",weight="bold",pad=11)
left.legend(frameon=False,loc="lower right",bbox_to_anchor=(.99,-.24),ncol=2)
left.text(0,-.13,"每武器 × 状态 40 个种子，固定靶中心",transform=left.transAxes,color=navy,fontsize=9)

right.set_theta_zero_location("E")
right.set_theta_direction(-1)
for site, color, style in [
    ("开阔试验中心",navy,"--"),("A 点标记",teal,"-"),("B 点标记",amber,"-")
]:
    samples=[r for r in rays if r["site"]==site]
    angles=[r["heading"]*pi/180 for r in samples]
    values=[r["visibleM"] for r in samples]
    right.plot(angles+angles[:1],values+values[:1],color=color,linestyle=style,marker="o",markersize=3,label=site)
right.set_ylim(0,30)
right.set_yticks([5,10,15,20,25,30],["5","10","15","20","25","30 m"])
right.set_xticks([i*pi/4 for i in range(8)])
right.set_xticklabels([str(45*i)+"°" for i in range(8)])
right.set_title("沿瞄准方向可见的距离",weight="bold",pad=23)
right.legend(loc="lower center",bbox_to_anchor=(.5,-.27),frameon=False,ncol=3,fontsize=9)
fig.text(.075,.03,"极坐标为十个离散采样角；地图墙体和镜头均可截断视线。SR-100 的逻辑射程为 52 m。",fontsize=9,color=navy)
fig.savefig(media/"measurement-overview.png",dpi=150)
plt.close(fig)

fig,ax=plt.subplots(figsize=(10.7,4))
fig.subplots_adjust(top=.75,left=.24,bottom=.21,right=.94)
fig.text(.09,.92,"浏览器输入响应观测",fontsize=22,weight="bold")
fig.text(.09,.83,"DOM 事件 → 首个采到状态变化的动画帧回调",fontsize=11,color=navy)
groups=[("移动键", "move"),("鼠标转向","aim"),("开火键","shot")]
for i,(label,kind) in enumerate(groups):
    samples=sorted(r["elapsedMs"] for r in browser["samples"] if r["kind"]==kind)
    median=samples[round((len(samples)-1)*.5)]
    ax.hlines(i,samples[0],samples[-1],color="#8aa2ae",linewidth=1.2)
    ax.scatter(samples,[i]*len(samples),s=20,color=teal,alpha=.65)
    ax.scatter(median,i,s=62,marker="D",color=amber,zorder=3)
    ax.text(samples[-1]+.5,i,f"中位 {median:.1f} ms",va="center",fontsize=9,color=navy)
ax.set_yticks(range(len(groups)),[p[0] for p in groups])
ax.set_ylim(-.58,len(groups)-.42)
ax.invert_yaxis()
ax.set_xlim(0,34)
ax.set_xlabel("毫秒")
ax.set_axisbelow(True)
ax.grid(axis="x",color="#d9e1e6",linewidth=.55)
fig.text(.09,.04,"每类 12 次 · Chromium 无头浏览器 · 不含实体外设、合成呈现与显示器扫描",fontsize=9,color=navy)
fig.savefig(media/"browser-response.png",dpi=150)
