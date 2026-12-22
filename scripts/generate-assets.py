#!/usr/bin/env python3
"""독서 퀘스트 앱 아이콘/스플래시 자산을 생성한다.

GitHub 스냅샷 푸시는 텍스트 파일만 올릴 수 있어 PNG 자산은 저장소에
포함되지 않는다. 저장소를 받은 뒤 이 스크립트를 한 번 실행하면
assets/ 아래 PNG 6개가 복원된다.

사용법: pip install pillow && python3 scripts/generate-assets.py
"""

import math
import os

from PIL import Image, ImageDraw

SIZE = 1024
CREAM = (255, 248, 236, 255)
PURPLE = (108, 76, 241, 255)
ORANGE = (255, 138, 91, 255)
TEAL = (20, 184, 166, 255)
YELLOW = (251, 191, 36, 255)
LAVENDER = (196, 181, 253, 255)
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")


def star(draw, cx, cy, r, fill):
    points = []
    for i in range(10):
        radius = r if i % 2 == 0 else r * 0.45
        angle = -math.pi / 2 + i * math.pi / 5
        points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    draw.polygon(points, fill=fill)


def draw_book(draw, scale=1.0, monochrome=False):
    """열린 책 + 새싹 + 별을 그린다. 좌표는 1024 기준, 중심 (512, 512)."""
    def s(v):
        return 512 + (v - 512) * scale

    cover = WHITE if monochrome else ORANGE
    page = WHITE
    line = WHITE if monochrome else LAVENDER
    sprout = WHITE if monochrome else TEAL
    star_fill = WHITE if monochrome else YELLOW

    # 책 표지
    draw.rounded_rectangle([s(190), s(360), s(834), s(800)], radius=48 * scale, fill=cover)
    # 왼쪽/오른쪽 페이지
    draw.polygon(
        [(s(230), s(415)), (s(495), s(395)), (s(495), s(745)), (s(230), s(725))], fill=page
    )
    draw.polygon(
        [(s(529), s(395)), (s(794), s(415)), (s(794), s(725)), (s(529), s(745))], fill=page
    )
    # 글줄
    for y in (470, 560, 650):
        draw.line([(s(285), s(y)), (s(445), s(y - 12))], fill=line, width=max(2, int(16 * scale)))
        draw.line([(s(579), s(y - 12)), (s(739), s(y))], fill=line, width=max(2, int(16 * scale)))
    # 새싹
    draw.rectangle([s(500), s(225), s(524), s(385)], fill=sprout)
    draw.ellipse([s(375), s(185), s(495), s(270)], fill=sprout)
    draw.ellipse([s(529), s(185), s(649), s(270)], fill=sprout)
    # 별
    star(draw, s(200), s(260), 48 * scale, star_fill)
    star(draw, s(800), s(225), 72 * scale, star_fill)


def save(img, name):
    os.makedirs(ASSETS, exist_ok=True)
    img.save(os.path.join(ASSETS, name))
    print("wrote", name, img.size)


def main():
    # icon.png: 크림 배경 + 보라 원 + 책
    icon = Image.new("RGBA", (SIZE, SIZE), CREAM)
    d = ImageDraw.Draw(icon)
    d.ellipse([90, 90, SIZE - 90, SIZE - 90], fill=PURPLE)
    draw_book(d)
    save(icon.convert("RGB"), "icon.png")

    # favicon.png: 아이콘 축소본
    save(icon.resize((196, 196), Image.LANCZOS), "favicon.png")

    # splash-icon.png: 투명 배경 책만
    splash = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    draw_book(ImageDraw.Draw(splash))
    save(splash, "splash-icon.png")

    # android adaptive icon: 배경(보라 단색) + 전경(안전 영역 안 책)
    save(Image.new("RGBA", (SIZE, SIZE), PURPLE), "android-icon-background.png")
    foreground = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    draw_book(ImageDraw.Draw(foreground), scale=0.72)
    save(foreground, "android-icon-foreground.png")

    # monochrome: 흰색 실루엣
    mono = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    draw_book(ImageDraw.Draw(mono), scale=0.72, monochrome=True)
    save(mono, "android-icon-monochrome.png")


if __name__ == "__main__":
    main()
