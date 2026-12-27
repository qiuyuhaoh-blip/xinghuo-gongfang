"""Build a read-only drag-install image from a clean staging directory."""
import platform
import shutil
import subprocess

GUIDE = '安装说明 · Read Me.txt'
HDIUTIL = '/usr/bin/hdiutil'


def layout(folder, app_name):
    # Optional build dependency. Do not copy Finder metadata from the host.
    try:
        from ds_store import DSStore
    except ModuleNotFoundError as exc:
        if exc.name != 'ds_store':
            raise
        print('使用默认图标布局。自定义布局可在构建环境安装 ds-store 1.3.1。')
        return None
    path = folder / '.DS_Store'
    with DSStore.open(str(path), 'w+') as store:
        store['.']['vSrn'] = ('long', 1)
        store['.']['vstl'] = ('type', b'icnv')
        store['.']['bwsp'] = {
            'ShowSidebar': False, 'ShowStatusBar': False, 'ShowToolbar': False,
            'ShowTabView': False, 'ShowPathbar': False, 'ShowPreviewPane': False,
            'WindowBounds': '{{160, 180}, {600, 270}}',
        }
        store['.']['icvp'] = {
            'viewOptionsVersion': 1, 'arrangeBy': 'none', 'iconSize': 88.0,
            'gridSpacing': 128.0, 'gridOffsetX': 0.0, 'gridOffsetY': 0.0,
            'showIconPreview': True, 'showItemInfo': False, 'labelOnBottom': True,
            'scrollPositionX': 0.0, 'scrollPositionY': 0.0, 'textSize': 13.0,
            'backgroundType': 0,
        }
        for name, x in ((app_name, 108), (GUIDE, 300), ('Applications', 492)):
            store[name]['Iloc'] = (x, 115)
    return path.read_bytes()


def check_layout(image, mount, expected):
    # A valid UDIF checksum does not guarantee that the source files survived.
    subprocess.run([HDIUTIL, 'attach', '-quiet', '-nobrowse', '-readonly',
                    '-mountpoint', mount, image], check=True)
    try:
        path = mount / '.DS_Store'
        if path.is_symlink() or not path.is_file() or path.read_bytes() != expected:
            raise SystemExit('安装镜像中的 Finder 布局缺失或与生成内容不一致。')
    finally:
        subprocess.run([HDIUTIL, 'detach', '-quiet', mount], check=True)


def make_image(work, app, filename, version, minimum):
    folder = work / 'image'
    folder.mkdir()
    # Only the previously checked bundle belongs here. Never add the build
    # directory itself, a developer's home folder or a host-specific alias.
    shutil.copytree(app, folder / app.name, symlinks=True, copy_function=shutil.copy)
    (folder / 'Applications').symlink_to('/Applications', target_is_directory=True)
    (folder / GUIDE).write_text(f'''星火工坊  {version}    ·    macOS {minimum}+    ·    {platform.machine()}

1. 将「星火工坊」拖到「应用程序」。已有同名应用时，请先保留原件，再选择其他目录。
2. 推出这个磁盘映像。从安装目录双击「星火工坊」。应用会在浏览器中打开，已内置 Node.js。
3. 资料保存在本机的 ~/Library/Application Support/星火工坊/。关闭浏览器页面不会停止本机服务。

此版本仅做本地临时签名，尚未通过 Apple 公证。如果 macOS 阻止启动，请使用受信任的本机构建或离线 HTML 版。无需更改系统安全设置。

1. Drag the app to Applications. If an app with this name already exists, preserve it and choose a different folder.
2. Eject the disk image and open the installed app. Your browser will open automatically. Node.js is included.
3. Local data stays in ~/Library/Application Support/星火工坊/. Closing the browser tab leaves the local service running.

This build has an ad hoc signature and has not been notarized by Apple. If macOS blocks it, use a trusted local build or the offline HTML edition. Leave system security settings enabled.
''', encoding='utf-8')
    expected_layout = layout(folder, app.name)
    image = work / filename
    volume = f'{app.stem} {version} · 拖入应用程序 · Drag to Applications'
    # On macOS 27.2 diskutil image create from a folder omits .DS_Store.
    # Use it only for the default layout. hdiutil -srcfolder retains the file.
    if expected_layout is None and int(platform.mac_ver()[0].split('.')[0]) >= 27:
        subprocess.run(['/usr/sbin/diskutil', 'image', 'create', 'from', '--format', 'UDZO',
                        '--volumeName', volume, folder, image], check=True)
    else:
        subprocess.run([HDIUTIL, 'create', '-quiet', '-format', 'UDZO', '-fs', 'APFS',
                        '-volname', volume, '-srcfolder', folder, image], check=True)
    subprocess.run([HDIUTIL, 'verify', '-quiet', image], check=True)
    if expected_layout is not None:
        check_layout(image, work / 'check-layout', expected_layout)
    return image
