"""One warm pair only. Use --audit alone for saved evidence, without launching."""
import argparse, csv, hashlib, json, os, re, subprocess, uuid
from decimal import Decimal as D
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT/'tmp/abc-functional-single2-20261215/evidence/owned-case/frames/warm-1-frame-0273.png'
GOLD = '97aa3d16da7b3e29380b73b1e3a1e26021b2a6cddcf71963ff3638912abc9f0d'

def check(condition, message):
    if not condition:
        raise ValueError(message)

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def save(p, data):
    p.write_text(json.dumps(data, indent=2, default=str), encoding='utf8')

def classify(im, reference):
    if im.size != reference.size:
        return 'wrong-size'
    if not ImageChops.difference(im, reference).getbbox():
        return 'complete'
    extrema = im.getextrema()
    if max(h for l,h in extrema)-min(l for l,h in extrema) <= 8:
        return 'gray-or-blank'
    return 'incomplete-or-different'

def audit(folder, reference):
    runs = json.loads((folder/'runs.json').read_bytes())
    check(len(runs)==1, 'expected one sample')
    r = runs[0]
    stem = r['tag']
    raw = (folder/'raw'/f'{stem}.txt').read_text(encoding='utf8')
    own = '\n'.join(l for l in raw.splitlines() if re.search(r'\[0*'+str(r['pid'])+':', l))
    native = D(re.search(r'native process_start tMs=\S+ epochMs=([\d.]+)',own)[1])
    origin = D(r['samplerReadyEpochMs'])
    frames = folder/'frames'
    rows = list(csv.DictReader((frames/f'{stem}-frames.csv').open(encoding='utf8')))
    seen, unknown, cursor = [], [], None
    for row in rows:
        if row['visible']=='1' and cursor is None:
            cursor = D(row['tMs']) if row['valid']=='0' else D(row['captureBeginMs'])
        if row['valid']!='1' or row['fg']!='1':
            if cursor is not None:
                unknown.append(dict(id=row['frame_id'], at=row['tMs'], reason=row['dropReason']))
            continue
        start,end = D(row['captureBeginMs']),D(row['captureEndMs'])
        check(cursor is not None and cursor<=start<=end and row['rawRetained']=='1','invalid retained interval')
        if start>cursor:
            unknown.append(dict(begin=cursor,end=start,reason='unsampled'))
        cursor=end
        p=frames/row['frameFile']
        check(digest(p)==row['pngSha256'], 'PNG hash')
        im=Image.open(p).convert('RGBA')
        check(hashlib.sha256(im.tobytes('raw','BGRA')).hexdigest()==row['pixelSha256'],'pixel hash')
        seen.append(dict(id=row['frame_id'], begin=start,end=end,file=p.name,state=classify(im.convert('RGB'),reference)))
    if cursor is not None and rows and D(rows[-1]['tMs'])>cursor:
        unknown.append(dict(begin=cursor,end=rows[-1]['tMs'],reason='trailing-gap'))
    good=next((x for x in seen if x['state']=='complete'),None)
    capture=re.findall(r'native show_gate_capture_(?:begin|end) tMs=([0-9.]+)',own)
    return dict(captureMs=D(capture[1])-D(capture[0]) if len(capture)==2 else None,frames=seen,unknown=unknown,firstComplete=good,
        firstAlreadyComplete=bool(seen and seen[0]==good),
        winMainToCompleteMs=[origin+good[k]-native for k in ('begin','end')] if good else None,
        firstReadEndToCompleteEndMs=good['end']-seen[0]['end'] if good else None,
        firstReadBeginToCompleteBeginMs=good['begin']-seen[0]['begin'] if good else None,
        visiblePollMs=r.get('tFirstVisibleMs'),
        firstReadBeginMs=seen[0]['begin'] if seen else None,
        visualFailures=[x for x in seen if x['state']!='complete'],
        skip=own.count('native show_gate_pushstrings_skip '),
        begin=own.count('native show_gate_capture_begin '),end=own.count('native show_gate_capture_end '),
        bypass=own.count('native show_gate_capture_bypassed '),run=r)

def freeze():
    files=[ROOT/'bin/ztrayit-d.exe',Path(__file__),ROOT/'tests/startup-whitescreen-real.ps1',ROOT/'tests/raw-frame-store.cs']
    for base in ['src','bin/ui','bin/lang','bin/settings']:
        files.extend(p for p in (ROOT/base).rglob('*') if p.is_file())
    return {str(p):digest(p) for p in files}

def main():
    parser=argparse.ArgumentParser()
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--audit',type=Path)
    group.add_argument('--pair',type=Path)
    parser.add_argument('--reference',type=Path,default=REFERENCE)
    args=parser.parse_args()
    check(digest(args.reference)==GOLD,'need reviewed 0273 PNG')
    ref=Image.open(args.reference).convert('RGB')
    if args.audit:
        print(json.dumps(audit(args.audit,ref),default=str))
        return
    out=args.pair.resolve()
    out.mkdir(parents=True)
    frozen=freeze()
    identity=uuid.uuid4().hex[:24]
    status=dict(success=False,identity=identity,reference=GOLD,p0=1,order=['prime','on','off'])
    save(out/'inputs.json',frozen)
    try:
        for name in status['order']:
            mode='off' if name=='off' else 'on'
            dest=out/name
            env=dict(os.environ,ZTRAYIT_P0_DEDUP='1',ZTRAYIT_TEST_SHOW_CAPTURE_GATE=mode)
            for key in ('ZTRAYIT_TEST_CAPTURE_FAIL','ZTRAYIT_SHOW_GATE_PNG'):
                env.pop(key,None)
            cmd=['powershell','-NoProfile','-File','tests/startup-whitescreen-real.ps1','-StrictExit',
                 '-IsolationId',identity,'-OutDir',str(dest),'-PrimeSamples','0','-WarmSamples','1',
                 '-ColdUiSamples','0','-ColdWvSamples','0','-ColdBothSamples','0']
            if name!='prime':
                cmd.append('-ReuseWarm')
            check(freeze()==frozen,'inputs changed before sample')
            with (out/(name+'.log')).open('wb') as log:
                result=subprocess.run(cmd,cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
            a=audit(dest,ref)
            save(out/(name+'.json'),a)
            r=a['run']
            check(result.returncode==0 and r['failed'] is False and freeze()==frozen,'helper/input failure')
            check(all(r[k] is True for k in ['clockOk','pixelGate','rawGate','verifyOk','isolationOk','exitGraceful','exitTrayShutdown','udfGone']),'unsafe run')
            check(r['suffix']==identity+'warm' and (name=='prime' or r['udfBeforeExists']),'warm reuse')
            check(r['cacheBeforeSha256']==r['cacheAfterSha256']==frozen[str(ROOT/'bin/ui/cache/components-cache-v4.json')],'cache drift')
            check((a['skip'],a['begin'],a['end'],a['bypass'])==((1,0,0,1) if mode=='off' else (1,1,1,0)),'wrong gate')
            check(not a['visualFailures'] and len(a['frames'])>=3,'transition failure or insufficient frames')
        status['success']=True
    except Exception as ex:
        status['error']=str(ex)
        raise
    finally:
        save(out/'status.json',status)

if __name__=='__main__':
    main()
