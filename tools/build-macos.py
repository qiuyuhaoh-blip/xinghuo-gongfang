#!/usr/bin/env python3
"""构建可独立移动的星火工坊 macOS 应用，只包含列出的运行文件，不覆盖已有应用。"""
import argparse
import ctypes
import json
import os
from pathlib import Path
import plistlib
import re
import struct
import subprocess
import sys
import tempfile
import zlib

NAME = '星火工坊'
ROOT = Path(__file__).resolve().parents[1]
APP_ID = 'local.xinghuo.gongfang'
ENTRY = '启动星火工坊.command'
# Never package whole directories. Local files, especially materials and archives,
# must remain outside the signed application.
RUNTIME = {
    'package.json', ENTRY, 'launch.mjs', 'server.mjs', 'guild.mjs',
    'sources.mjs', 'runner.mjs', 'catalog.mjs', 'plugin-cards.mjs',
    'autoplay.mjs', 'local-evidence.mjs', 'engine-report.mjs',
    'firecrawl-evidence.mjs', 'semrush-evidence.mjs',
} | {'public/' + name for name in (
    'index.html', 'favicon.svg', 'styles.css', 'enchanted.css', 'deck.css',
    'app.mjs', 'art.mjs', 'familiar.mjs', 'fringe.mjs', 'grimoire.mjs',
    'icons.mjs', 'intent.mjs', 'lab.mjs', 'markdown.mjs', 'material-match.mjs',
    'relics.mjs', 'routes.mjs', 'table.mjs', 'theater.mjs', 'weather.mjs',
    'world.mjs', 'workflow.mjs', 'workflow-ui.mjs', 'workflow.css',
    'i18n.mjs', 'i18n-shell.mjs', 'i18n-catalog.mjs', 'i18n-table.mjs',
    'i18n-workflow.mjs', 'workflow-input.mjs', 'workflow-report.mjs',
    'batch.mjs', 'comparison.mjs', 'comparison-view.mjs', 'opportunities.mjs',
    'outcomes.mjs', 'citation-evidence.mjs', 'marketing-report.mjs',
    'business.mjs', 'product-facts.mjs', 'journey.mjs', 'diagnostics.mjs', 'diagnostic-editor.mjs',
    'i18n-business.mjs', 'i18n-product-facts.mjs', 'i18n-journey.mjs', 'i18n-diagnostics.mjs',
    'i18n-queries.mjs', 'i18n-citations.mjs', 'i18n-outcomes.mjs', 'i18n.css',
)}
NOTICES = {'LICENSE', 'THIRD_PARTY_NOTICES.md'}


def copy_runtime(destination):
    for name in sorted(RUNTIME | NOTICES):
        source = ROOT / name
        if name in NOTICES and not os.path.lexists(source):
            continue
        if source.resolve() != source or not source.is_file():
            raise SystemExit(f'缺少运行文件或遇到符号链接 {name}')
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes())
        target.chmod(0o755 if name == ENTRY else 0o644)


def icon_pixels():
    # Original 32-pixel drawing. Each glyph represents a single opaque facet.
    palette = {
        ' ': (0, 0, 0, 0), '#': (14, 14, 39, 255),
        'r': (137, 45, 46, 255), 't': (189, 67, 38, 255),
        'a': (229, 99, 24, 255), 'b': (253, 146, 33, 255),
        'c': (255, 193, 66, 255), 'd': (255, 227, 120, 255),
        'e': (255, 250, 182, 255), 'w': (255, 255, 244, 255),
        'u': (102, 243, 222, 255), 'p': (201, 153, 255, 255),
    }
    grid = [[palette[' '] for _ in range(32)] for _ in range(32)]
    for y in range(1, 31):
        inset = [6, 4, 3, 2, 2][min(y-1, 30-y)] if min(y-1, 30-y) < 5 else 1
        for x in range(inset, 32-inset):
            border = x in (inset, 31-inset) or y in (1, 30)
            glow = max(0, 14-abs(x-15)-abs(y-16))
            grid[y][x] = ((78, 73, 118, 255) if y<15 else (26, 23, 57, 255)) if border else (
                31+glow*4, 24+(30-y)//2+glow, 62+(30-y)+glow*2, 255)
    gem = [
        '       ############       ',
        '     ##eeeddddccccc##     ',
        '    #eeedddccccccccbb#    ',
        '   #eeddccdeeeeeedcbbb#   ',
        '  #eedcccdeeeeedddccbbb#  ',
        ' #eddcccdeeeedddddcccbaa# ',
        '#edccccdeeeddddddcccccbaa#',
        '#eeeeddddddddwwddddddccca#',
        ' #bbaaaaacceeeedcbbbaaat# ',
        '  #bbbaaaacdeeddcbbaaat#  ',
        '   #cbbaaacdeeddcbaatt#   ',
        '    #cbbaabdeedcbaatt#    ',
        '     #cbbabdeedcbatt#     ',
        '      #cbbabddcbatt#      ',
        '       #cbaaddcatt#       ',
        '        #bbaccatt#        ',
        '         #baacat#         ',
        '          #baat#          ',
        '           #bt#           ',
        '            ##            ',
    ]
    for y, row in enumerate(gem, 7):
        assert len(row)==26
        for x, glyph in enumerate(row, 3):
            if glyph!=' ':
                grid[y][x]=palette[glyph]
    def star(x,y,radius,color):
        for i in range(-radius,radius+1):
            grid[y+i][x]=grid[y][x+i]=palette[color]
        grid[y][x]=palette['w']
    star(9,9,3,'e')
    star(23,6,2,'d')
    star(25,22,2,'u')
    star(6,21,1,'p')
    star(12,15,1,'w')
    return grid


def png(grid,size):
    def chunk(tag,body):
        return struct.pack('>I',len(body))+tag+body+struct.pack('>I',zlib.crc32(tag+body))
    strip=[b'\0'+b''.join(bytes(row[x*32//size]) for x in range(size)) for row in grid]
    raw=b''.join(strip[y*32//size] for y in range(size))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0))
            +chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))


def checked(*args, **kwargs):
    return subprocess.run(args,check=True,**kwargs)


def build(work):
    app = work / (NAME + '.app')
    contents = app / 'Contents'
    binary = contents / 'MacOS' / 'Xinghuo'
    icon = contents / 'Resources' / 'Xinghuo.icns'
    binary.parent.mkdir(parents=True)
    runtime = icon.parent / 'workbench'
    copy_runtime(runtime)
    version = json.loads((runtime / 'package.json').read_text(encoding='utf-8'))['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise SystemExit('package.json 需要三段数字版本号。')
    metadata = {
        'CFBundleName': NAME, 'CFBundleDisplayName': NAME, 'CFBundleIdentifier': APP_ID,
        'CFBundlePackageType': 'APPL', 'CFBundleVersion': version,
        'CFBundleShortVersionString': version, 'CFBundleInfoDictionaryVersion': '6.0',
        'CFBundleExecutable': binary.name, 'CFBundleIconFile': icon.name, 'LSUIElement': True,
    }
    (contents / 'Info.plist').write_bytes(plistlib.dumps(metadata))
    images = work / 'Xinghuo.iconset'
    images.mkdir()
    grid = icon_pixels()
    for edge in (16, 32, 128, 256, 512):
        for scale in (1, 2):
            suffix = '@2x' if scale == 2 else ''
            (images / f'icon_{edge}x{edge}{suffix}.png').write_bytes(png(grid, edge * scale))
    checked('/usr/bin/iconutil', '-c', 'icns', images, '-o', icon)
    checked('/usr/bin/clang', '-Os', '-fobjc-arc', '-fno-modules', '-framework', 'AppKit',
            '-x', 'objective-c', '-', '-o', binary,
            input=(ROOT / 'tools/mac-launcher.m').read_bytes(), env={**os.environ, 'TMPDIR': str(work)})
    checked('/usr/bin/codesign', '--sign', '-', '--force', '--timestamp=none', app)
    return app


def verify(app):
    if app.is_symlink() or not app.is_dir() or any(p.is_symlink() for p in app.rglob('*')):
        raise SystemExit('未找到应用包或遇到符号链接。')
    contents = app / 'Contents'
    info = contents / 'Info.plist'
    checked('/usr/bin/plutil', '-lint', info)
    checked('/usr/bin/codesign', '--verify', '--deep', '--strict', app)
    metadata = plistlib.loads(info.read_bytes())
    resources = contents / 'Resources'
    runtime = resources / 'workbench'
    files = {str(p.relative_to(runtime)) for p in runtime.rglob('*') if p.is_file()}
    if not RUNTIME <= files <= RUNTIME | NOTICES:
        raise SystemExit('应用包内的文件与运行清单不一致。')
    if (metadata.get('CFBundleIdentifier') != APP_ID or metadata.get('CFBundleExecutable') != 'Xinghuo'
            or metadata.get('CFBundleIconFile') != 'Xinghuo.icns'
            or not os.access(contents / 'MacOS' / 'Xinghuo', os.X_OK)
            or not os.access(runtime / ENTRY, os.X_OK)
            or (resources / 'Xinghuo.icns').read_bytes()[:4] != b'icns'):
        raise SystemExit('应用入口、可执行文件或图标未通过校验。')
    print('已验证签名、图标、运行清单与入口', app)


def install_exclusive(source, dest):
    # RENAME_EXCL prevents a concurrent build from overwriting an existing app.
    rename = ctypes.CDLL(None, use_errno=True).renamex_np
    rename.argtypes = (ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint)
    rename.restype = ctypes.c_int
    if rename(os.fsencode(source), os.fsencode(dest), 0x00000004):
        code = ctypes.get_errno()
        raise OSError(code, os.strerror(code), str(dest))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument('--check', action='store_true', help='在临时目录构建并验证')
    actions.add_argument('--verify', type=Path, metavar='APP', help='只验证已有应用包')
    actions.add_argument('--output-dir', type=Path, metavar='DIR', help='构建到指定目录，默认为 dist')
    args = parser.parse_args()
    if sys.platform != 'darwin':
        raise SystemExit('构建应用包需要 macOS。其他平台可使用 node server.mjs 启动。')
    if args.verify:
        verify(args.verify)
        return
    directory = None
    if not args.check:
        directory = (args.output_dir or ROOT / 'dist').resolve()
        directory.mkdir(parents=True, exist_ok=True)
        target = directory / (NAME + '.app')
        if os.path.lexists(target):
            raise SystemExit('输出目录中已有同名项目，请指定其他 --output-dir。')
    with tempfile.TemporaryDirectory(prefix='xinghuo-', dir=directory) as tmp:
        app = build(Path(tmp))
        verify(app)
        if not args.check:
            install_exclusive(app, target)
            verify(target)


if __name__ == '__main__':
    main()
