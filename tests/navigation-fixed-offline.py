"""Compile/run verbatim P0 control flow against offline dependency doubles; no product instance."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TOKEN = re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"|\x27(?:\\.|[^\x27\\])*\x27|[{}]', re.S)

def block(source, start):
    opening = source.index('{', start)
    depth = 0
    for token in TOKEN.finditer(source, opening):
        if token[0] == '{': depth += 1
        elif token[0] == '}':
            depth -= 1
            if depth == 0: return source[start:token.end()]
    raise RuntimeError('Unbalanced source block')

def method(source, signature):
    return block(source, source.index(signature))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', default='tmp/navigation-fixed-offline')
    ns = parser.parse_args()
    out = Path(ns.out)
    if not out.is_absolute(): out = ROOT / out
    out.mkdir(parents=True, exist_ok=True)
    source_path = ROOT / 'src/ui/web_ui.cpp'
    source = source_path.read_text(encoding='utf-8-sig')
    template_path = ROOT / 'tests/p0-boundary-fixture.cpp'
    template = template_path.read_text(encoding='utf-8')
    signatures = [
        'void WebUi::_onNavigationStarting()',
        'void WebUi::processPendingShow()',
        'void WebUi::_invalidateBootstrapStrings()',
        'bool WebUi::_consumeBootstrapStrings()',
        'void WebUi::pushStrings(bool force)',
        'void WebUi::_pushToJs(',
        'void WebUi::_flushPendingJsCalls()',
        'bool WebUi::_cmdSetLanguage(',
        'void WebUi::_redeemShow(',
        'void WebUi::show(bool show)',
        'void WebUi::shutdown()',
        'const wchar_t* WebUi::_showPolicyName() const',
    ]
    methods = [method(source, signature) for signature in signatures]
    window_command = method(source, 'bool WebUi::_cmdWindowCommand(')
    prefix = window_command[:window_command.index('    if (m_wke && hwnd)')]
    assert all(('command == ZTEXT("' + c + '")') in prefix for c in ['setShowPolicy','contentReady','showLoadError'])
    methods.append(prefix + '    return false;\n}')
    bootstrap = method(source, 'bool WebUi::_cmdGetBootstrap(')
    candidate = block(bootstrap, bootstrap.index('if (!m_showRedeemed && !m_contentReady && !m_bootConsumed'))
    nav = re.search(r'm_window->setNavigationStartingCallback\(\[this\]\(\) \{ _onNavigationStarting\(\); \}\);', source)
    assert nav, 'Navigation wiring changed; review extraction'
    from navigation_fixed_adapter import adapt
    template = adapt(template, methods, method, ROOT)
    generated = template.replace('/* CANDIDATE */', candidate).replace('/* NAVIGATION */',nav[0]).replace('/* PRODUCTION_METHODS */','\n\n'.join(methods))
    assert not any(t in generated for t in ['/* CANDIDATE */','/* NAVIGATION */','/* PRODUCTION_METHODS */'])
    (out/'generated.cpp').write_bytes(generated.encode('utf-8'))
    project = r'''<?xml version="1.0" encoding="utf-8"?>
<Project DefaultTargets="Build" xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
<ItemGroup Label="ProjectConfigurations"><ProjectConfiguration Include="Release|x64"><Configuration>Release</Configuration><Platform>x64</Platform></ProjectConfiguration></ItemGroup>
<PropertyGroup Label="Globals"><VCProjectVersion>17.0</VCProjectVersion><WindowsTargetPlatformVersion>10.0</WindowsTargetPlatformVersion></PropertyGroup>
<Import Project="$(VCTargetsPath)\Microsoft.Cpp.Default.props"/>
<PropertyGroup Label="Configuration"><ConfigurationType>Application</ConfigurationType><PlatformToolset>v143</PlatformToolset><CharacterSet>Unicode</CharacterSet></PropertyGroup>
<Import Project="$(VCTargetsPath)\Microsoft.Cpp.props"/>
<PropertyGroup><OutDir>$(ProjectDir)bin\</OutDir><IntDir>$(ProjectDir)obj\</IntDir><TargetName>p0-boundary-offline</TargetName></PropertyGroup>
<ItemDefinitionGroup><ClCompile><LanguageStandard>stdcpp17</LanguageStandard><PrecompiledHeader>NotUsing</PrecompiledHeader><AdditionalOptions>/utf-8 %(AdditionalOptions)</AdditionalOptions></ClCompile><Link><SubSystem>Console</SubSystem></Link></ItemDefinitionGroup>
<ItemGroup><ClCompile Include="generated.cpp"/></ItemGroup>
<Import Project="$(VCTargetsPath)\Microsoft.Cpp.targets"/>
</Project>'''
    (out/'offline.vcxproj').write_bytes(project.encode())
    vswhere = Path(os.environ.get('ProgramFiles(x86)',r'C:\Program Files (x86)'))/'Microsoft Visual Studio/Installer/vswhere.exe'
    found = subprocess.check_output([str(vswhere),'-latest','-products','*','-requires','Microsoft.Component.MSBuild','-find',r'MSBuild\**\Bin\MSBuild.exe'], text=True).splitlines()
    if not found: raise RuntimeError('MSBuild not found')
    manifest = {'runnerSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                'sourceSha256':hashlib.sha256(source_path.read_bytes()).hexdigest(),
                'fixtureSha256':hashlib.sha256(template_path.read_bytes()).hexdigest(),
                'generatedSha256':hashlib.sha256((out/'generated.cpp').read_bytes()).hexdigest(),
                'verbatimMethods':signatures,'partialCommandBranches':['setShowPolicy','contentReady','showLoadError'],
                'evidenceLevel':'offline extracted native control flow; mocked platform/language/JSON; not product integration'}
    (out/'manifest.json').write_bytes(json.dumps(manifest,indent=2).encode())
    with (out/'build.log').open('wb') as log:
        build = subprocess.run([found[0],str(out/'offline.vcxproj'),'/p:Configuration=Release','/p:Platform=x64','/nologo','/v:minimal'],stdout=log,stderr=subprocess.STDOUT)
    if build.returncode:
        print((out/'build.log').read_bytes().decode('utf-8',errors='replace'))
        return build.returncode
    run = subprocess.run([str(out/'bin/p0-boundary-offline.exe')],capture_output=True,text=True,timeout=30)
    (out/'run.log').write_bytes((run.stdout+run.stderr).encode())
    print(run.stdout,end=''); print(run.stderr,end='',file=sys.stderr)
    return run.returncode

if __name__ == '__main__':
    sys.exit(main())