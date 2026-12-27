"""End-to-end Mac package test with an already verified Node distribution."""
import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
from importlib.util import find_spec
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import tempfile
import threading

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'tools/build-macos.py'
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
NAME = '星火工坊.app'
GUIDE = '安装说明 · Read Me.txt'


def build(*args, reject=False):
    result = subprocess.run([sys.executable, BUILD, *args], capture_output=True, text=True)
    if reject:
        assert result.returncode != 0, 'Expected the build to reject the input'
    elif result.returncode:
        raise RuntimeError(result.stderr)
    return result


class Reuse(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/health':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'name':'xinghuo-gongfang','version':4,'edition':VERSION}).encode())
        self.server.requests += 1

    def log_message(self, *args):
        pass


def relocated_launch(app, root):
    # No Node in the launch PATH, no inherited credentials and no writes to
    # existing application data. The temporary listener never serves content.
    with HTTPServer(('127.0.0.1', 0), Reuse) as server:
        server.requests = 0
        env = {'HOME': str(root), 'GUILD_DATA': str(root / 'unused'),
               'GUILD_PORT': str(server.server_port), 'PATH': '/usr/bin:/bin',
               'NODE_OPTIONS': '--require ./should-not-run.cjs'}
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            subprocess.run([app / 'Contents/MacOS/Xinghuo', '--no-open'], env=env,
                           cwd=root, timeout=15, check=True)
            assert server.requests >= 1
            assert not (root / 'unused').exists()
        finally:
            server.shutdown()
            thread.join()


def check_layout(volume):
    path = volume / '.DS_Store'
    # Determine expectations from the build environment, never from the image.
    if find_spec('ds_store') is None:
        assert not os.path.lexists(path), 'Default layout should have no Finder metadata'
        print('Mounted image uses the default Finder layout')
        return
    from ds_store import DSStore
    assert path.is_file() and not path.is_symlink(), 'Missing generated Finder layout'
    names = (NAME, GUIDE, 'Applications')
    with DSStore.open(str(path), 'r') as store:
        entries = {('.', code) for code in (b'vSrn', b'vstl', b'bwsp', b'icvp')}
        entries.update((name, b'Iloc') for name in names)
        assert {(entry.filename, entry.code) for entry in store} == entries
        assert store['.']['vstl'] == (b'type', b'icnv')
        assert store['.']['bwsp']['ShowSidebar'] is False
        assert store['.']['bwsp']['WindowBounds'] == '{{160, 180}, {600, 270}}'
        assert store['.']['icvp']['arrangeBy'] == 'none'
        positions = [store[name]['Iloc'] for name in names]
        assert positions == [(108, 115), (300, 115), (492, 115)]
        print('Mounted .DS_Store positions', dict(zip(names, positions)))


def exercise(root, node):
    alias = root / 'invalid'
    alias.mkdir()
    (alias / 'bin').symlink_to(node / 'bin')
    (alias / 'LICENSE').write_text('not a runtime')
    build('--node-dir', alias, '--check', reject=True)
    build('--output-dir', root, '--dmg', reject=True)
    assert not (root / NAME).exists()
    build('--output-dir', root, '--node-dir', node, '--dmg')
    image = next(root.glob(f'星火工坊-{VERSION}-*.dmg'))
    command = ['/usr/bin/hdiutil', 'attach', '-nobrowse', '-readonly', '-mountpoint',
               root / 'mounted', '-plist', image]
    attached = plistlib.loads(subprocess.check_output(command))
    try:
        entries = [e for e in attached['system-entities'] if 'mount-point' in e]
        assert len(entries) == 1
        volume = Path(entries[0]['mount-point'])
        assert os.readlink(volume / 'Applications') == '/Applications'
        assert {p.name for p in volume.iterdir() if not p.name.startswith('.')} == {
            NAME, 'Applications', GUIDE}
        check_layout(volume)
        installed = root / '移动后 Moved' / NAME
        shutil.copytree(volume / NAME, installed, symlinks=True)
    finally:
        subprocess.run(['/usr/bin/hdiutil', 'detach', root / 'mounted'], check=True)
    build('--verify', installed)
    contents = installed / 'Contents'
    metadata = plistlib.loads((contents / 'Info.plist').read_bytes())
    assert metadata['CFBundleShortVersionString'] == VERSION
    assert metadata['XinghuoNodeVersion']
    assert metadata['LSMinimumSystemVersion'] == '13.5'
    assert (contents / 'Resources/Node-LICENSE.txt').read_bytes() == (node / 'LICENSE').read_bytes()
    assert (contents / 'Helpers/node').read_bytes() == (node / 'bin/node').read_bytes()
    relocated_launch(installed, root)
    before = (root / NAME / 'Contents/Info.plist').read_bytes()
    build('--node-dir', node, '--output-dir', root, reject=True)
    assert (root / NAME / 'Contents/Info.plist').read_bytes() == before
    # Even a freshly ad hoc signed copy must not carry unlisted files.
    extra = contents / 'Resources/extra.txt'
    extra.write_text('unexpected')
    subprocess.run(['/usr/bin/codesign', '-s', '-', '--force', '--timestamp=none', installed], check=True)
    build('--verify', installed, reject=True)
    extra.unlink()
    (contents / 'Helpers/node').unlink()
    build('--verify', installed, reject=True)
    print('Mac image, relocation, isolated launch, no-overwrite and integrity checks passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--node-dir', type=Path, required=True)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='Xinghuo 发行验证 ') as folder:
        exercise(Path(folder), args.node_dir.resolve())
