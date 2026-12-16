"""Reproduce known navigation gaps in the already generated offline native fixture.
This is defect reproduction, not acceptance, and never launches ztrayit or a GUI.
"""
import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline',default='tmp/p0-boundary-review-20261215')
    p.add_argument('--out',default='tmp/p0-navigation-repro-20261215')
    a=p.parse_args()
    baseline=(ROOT/a.baseline).resolve(); out=(ROOT/a.out).resolve()
    if out==baseline: raise RuntimeError('Reproduction must use a separate output directory')
    m=json.loads((baseline/'manifest.json').read_bytes())
    assert sha(ROOT/'src/ui/web_ui.cpp')==m['sourceSha256'], 'Production source changed; regenerate reviewed baseline'
    assert sha(ROOT/'tests/p0-boundary-fixture.cpp')==m['fixtureSha256'], 'Fixture changed'
    assert sha(baseline/'generated.cpp')==m['generatedSha256'], 'Generated fixture hash changed'
    generated=(baseline/'generated.cpp').read_text(encoding='utf-8')
    insertion=r'''
    // These assertions intentionally describe current wrong behavior. Never treat PASS as fixed.
    test("KNOWN_GAP_old_ready_after_navigation",[]{
        WebUi u;u.wireNavigation();candidateReady(u);unsigned oldId=u.m_showPolicyId;
        u.m_window->navigation();command(u,L"setShowPolicy",oldId,L"fullloaded");
        auto r=command(u,L"contentReady",oldId);
        require(u.m_showPolicyId==oldId&&u.m_contentReady&&r.bools["accepted"]&&r.bools["duplicate"],"expected current stale-token/ready gap did not reproduce");
        require(!u.m_bootCandidate&&!u.m_bootConfirmed,"P0 candidate must still be conservatively invalidated");
        std::cout<<"REPRO old policy="<<oldId<<" remains accepted after navigation; P0 invalidation alone is insufficient\n";
    });
    test("KNOWN_GAP_inflight_redeem_crosses_navigation",[]{
        WebUi u;u.wireNavigation();candidateReady(u);auto w=u.m_window;
        w->onCapture=[&]{w->navigation();};u._redeemShow(false);
        require(w->shown==1&&u.m_showRedeemed&&u.m_captureGate==L"ok","expected current cross-navigation redeem gap did not reproduce");
        std::cout<<"REPRO captured old redeem still shows after NavigationStarting\n";
    });
    test("KNOWN_GAP_shown_window_navigation_retains_ready",[]{
        WebUi u;u.wireNavigation();candidateReady(u);u._redeemShow(false);auto w=u.m_window;
        unsigned oldId=u.m_showPolicyId;w->navigation();
        require(u.m_visible&&u.m_showRedeemed&&u.m_contentReady&&u.m_showPolicyId==oldId,"expected current shown-window ready gap did not reproduce");
        std::cout<<"REPRO shown window keeps old show policy/ready across navigation\n";
    });
    std::cout<<"UNFIXED_NAVIGATION_GAPS_REPRODUCED=3 (not acceptance)\n";
'''
    marker='    std::cout<<"P0_BOUNDARY_OFFLINE_PASS cases="'
    assert generated.count(marker)==1
    generated=generated.replace(marker,insertion+marker)
    generated=generated.replace('P0_BOUNDARY_OFFLINE_PASS cases=', 'BASELINE_PLUS_KNOWN_DEFECT_REPRO_ASSERTIONS cases=')
    out.mkdir(parents=True,exist_ok=True)
    (out/'generated.cpp').write_bytes(generated.encode())
    (out/'offline.vcxproj').write_bytes((baseline/'offline.vcxproj').read_bytes())
    vswhere=Path(os.environ.get('ProgramFiles(x86)',r'C:\Program Files (x86)'))/'Microsoft Visual Studio/Installer/vswhere.exe'
    msbuild=subprocess.check_output([str(vswhere),'-latest','-products','*','-requires','Microsoft.Component.MSBuild','-find',r'MSBuild\**\Bin\MSBuild.exe'],text=True).splitlines()[0]
    with (out/'build.log').open('wb') as log:
        build=subprocess.run([msbuild,str(out/'offline.vcxproj'),'/p:Configuration=Release','/p:Platform=x64','/nologo','/v:minimal'],stdout=log,stderr=subprocess.STDOUT)
    if build.returncode: print((out/'build.log').read_bytes().decode(errors='replace')); return build.returncode
    run=subprocess.run([str(out/'bin/p0-boundary-offline.exe')],capture_output=True,text=True,timeout=30)
    (out/'run.log').write_bytes((run.stdout+run.stderr).encode())
    (out/'manifest.json').write_bytes(json.dumps({'evidenceLevel':'three current defects reproduced in extracted native control flow with mocked dependencies; NOT a fix/acceptance','sourceSha256':m['sourceSha256'],'baselineGeneratedSha256':m['generatedSha256'],'baselineProjectSha256':sha(baseline/'offline.vcxproj'),'generatedSha256':sha(out/'generated.cpp'),'runnerSha256':sha(Path(__file__)),'productChanged':False,'ztrayitLaunched':False},indent=2).encode())
    print(run.stdout,end=''); print(run.stderr,end='',file=sys.stderr)
    return run.returncode
if __name__=='__main__': sys.exit(main())