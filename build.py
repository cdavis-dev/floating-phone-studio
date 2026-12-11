"""Rebuild the standalone editor from ordered source fragments; no dependencies."""
from pathlib import Path
import argparse
ROOT = Path(__file__).resolve().parent
PARTS = ('shell-start.html','assets.js','startup.html','scene.js','screen.js','background.js','playback.js','timeline.js','preview.js','project.js','frame-export.js','video-export.js','shell-end.html')

def build():
    return b''.join((ROOT/'src'/name).read_bytes() for name in PARTS)

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='Check index.html without rewriting it')
    args=parser.parse_args()
    target=ROOT/'index.html'
    data=build()
    if args.check:
        if target.read_bytes()!=data: raise SystemExit('FAIL: index.html is out of sync with src/')
        print('PASS: standalone build exactly matches index.html')
    else:
        target.write_bytes(data)
        print(f'Built {target.name}: {len(data):,} bytes')
