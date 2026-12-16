"""Synthetic instrument checks, no launch or desktop access."""
import csv, json, runpy, tempfile, hashlib
from pathlib import Path
from PIL import Image

gate=runpy.run_path(str(Path(__file__).with_name('capture-gate-ab.py')))
ref=Image.new('RGB',(8,8),'white')
ref.putpixel((0,0),(0,0,0))
gray=Image.new('RGB',ref.size,'gray')
partial=ref.copy()
partial.putpixel((1,1),(0,0,0))
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    (root/'raw').mkdir()
    (root/'frames').mkdir()
    (root/'runs.json').write_text(json.dumps([dict(tag='a',pid=7,samplerReadyEpochMs=100)]))
    (root/'raw/a.txt').write_text('[007:1] native process_start tMs=0.1 epochMs=105.0')
    rows=[]
    for i,im in enumerate([None,gray,partial,ref,ref]):
        row=dict(visible=1,valid=int(i>0),fg=int(i>0),frame_id=i,tMs=10+i*4,dropReason='not-foreground',
                 captureBeginMs=10+i*4,captureEndMs=12+i*4,rawRetained=int(i>0),
                 frameFile=f'{i}.png',pngSha256='',pixelSha256='')
        if im:
            p=root/'frames'/row['frameFile']
            im.save(p)
            row.update(pngSha256=gate['digest'](p),pixelSha256=hashlib.sha256(im.convert('RGBA').tobytes('raw','BGRA')).hexdigest())
        rows.append(row)
    with (root/'frames/a-frames.csv').open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=rows[0])
        w.writeheader()
        w.writerows(rows)
    a=gate['audit'](root,ref)
    assert not a['firstAlreadyComplete'] and a['firstReadEndToCompleteEndMs']==8
    assert a['winMainToCompleteMs']==[17,19] and a['unknown'][0]['reason']=='not-foreground'
    assert [x['state'] for x in a['visualFailures']]==['gray-or-blank','incomplete-or-different']
    (root/'frames/1.png').write_bytes(b'bad')
    try:
        gate['audit'](root,ref)
        raise AssertionError('corrupt PNG accepted')
    except ValueError as e:
        assert 'hash' in str(e)
print('Transition checks passed, gray and partial frames remain failures despite matching final frames')
