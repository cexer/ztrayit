#include <zionjs.h>
#include <fstream>
#include <iostream>
#include <cassert>
#include <filesystem>

static std::string read(const char* file) {
    std::ifstream stream(file, std::ios::binary);
    assert(stream);
    return std::string(std::istreambuf_iterator<char>(stream), {});
}

int main(int argc, char** argv) {
    auto render = [](const std::string& xml,std::string& out,std::string& error) {
        auto html = zionjsParseTemplate(xml.c_str());
        out = html ? html : "";
        error = html ? "" : zionjsGetLastError();
        return html != nullptr;
    };
    std::string output,error;
    const auto dir = std::filesystem::path(argv[0]).parent_path() / "zionjs/components";
    std::ofstream(dir/"child.zut") << R"zut(<?xml version="1.0" encoding="UTF-8"?><zui><template name="child"><![CDATA[{{ place('scripts','once',function() }}JS{{ end) }}#{text()}:#{name}]]></template></zui>)zut";
    const auto demo = dir/"demo.zut";
    std::filesystem::copy_file("tools/everedit/demo.zut", demo, std::filesystem::copy_options::overwrite_existing);
    assert(render("<demo title='A &amp; B' locked='true' name='OK'><em>test</em></demo>",output,error));
    assert(output.find("<h2>A &amp; B</h2>") != std::string::npos);
    assert(output.find("<button disabled onclick=") != std::string::npos);
    assert(output.find("<em>test</em>") != std::string::npos);
    assert(output.find("<i>17</i>") != std::string::npos);
    std::filesystem::remove(demo);
    auto test = [&](std::string body, std::string xml, bool expected) {
        std::ofstream(dir/"fixture.zut") << R"zut(<?xml version="1.0" encoding="UTF-8"?><zui><template name="fixture"><![CDATA[)zut" << body << R"zut(]]></template></zui>)zut";
        bool ok = render(xml,output,error);
        if (ok != expected) std::cerr << error << std::endl;
        assert(ok == expected);
        if (!ok) assert(!error.empty() && output.empty());
    };
    test("{{ slot('scripts') }}{{for i=1,2 do}}#{i}{{end}}{{ children() }}",
         "<fixture><child name='&quot;'>&lt;a&gt;</child><child name='B'/></fixture>", true);
    assert(output == "JS12&lt;a&gt;:&quot;:B");
    test("{{ children() }}", "<fixture><zui-missing/></fixture>", false);
    test("@{fixture}", "<fixture/>", false);
    test("{{ slot('a') }}{{ slot('a') }}", "<fixture/>", false);
    test("{{ place('a','',function() }}x{{ end) }}", "<fixture/>", false);
    test("#{bad", "<fixture/>", false);
    test("{{io.open('x')}}", "<fixture/>", false);
    test("{{while true do end}}", "<fixture/>", false);
    test("X", "<fixture>", false);
    // Whole attributes and elements are conditional. Only nil/false are false in Lua.
    auto expect = [&](const char* body, const char* html) {
        test(body, "<fixture title='&lt;&amp;&quot;&apos;'/>", true);
        if (output != html) std::cerr << "Expected " << html << ", got " << output << std::endl;
        assert(output == html);
    };
    expect(R"zut(<input a="?{false}" b='?{nil}' c="?{missing}" d="?{null}" e="?{undefined}" f="?{0}" g="?{''}" h='?{title}'>)zut",
           R"zut(<input f="0" g="" h='&lt;&amp;&quot;&#39;'>)zut");
    expect(R"zut(<div a="?{missing()}" if="?{false}">#{missing()}<div>nested</div></div><i>ok</i>)zut", "<i>ok</i>");
    expect(R"zut(<b if="?{0}"><b if='?{nil}'>x</b><b if="?{true}">ok</b></b>)zut", "<b><b>ok</b></b>");
    expect(R"zut(<input if="?{false}"><br if='?{true}'/><img if="?{undefined}"><span>ok</span>)zut", "<br/><span>ok</span>");
    expect(R"zut({{ for i=1,3 do }}<p if="?{i > 1}" n="?{i}">#{i}</p>{{ end }})zut",
           R"zut(<p n="2">2</p><p n="3">3</p>)zut");
    expect(R"zut(<i if="?{({1,2})[2] == 2}" x="?{'a}b'}" y="?{this["title"]}"></i>)zut",
           R"zut(<i x="a}b" y="&lt;&amp;&quot;&#39;"></i>)zut");
    expect(R"zut(<script>var t='<i if="?{false}">';</script><!-- <b a="?{bad()}"> --><p a="x#{id}"></p>)zut",
           R"zut(<script>var t='<i if="?{false}">';</script><!-- <b a="?{bad()}"> --><p a="x"></p>)zut");
    expect(R"zut({{ local n=0; local function once() n=n+1; return n end }}<i a="?{once()}" if="?{once()}">#{n}</i>)zut",
           R"zut(<i a="2">2</i>)zut");
    for (auto invalid : {R"(<i if="?{true}">)", R"(<div if="?{false}"><b></div>)",
                         R"(<input a="?{}">)", R"(<i if="?{true}" if="?{false}"/>)", R"(<i a="?{bad"/> )"})
        test(invalid, "<fixture/>", false);
    std::filesystem::remove(dir/"fixture.zut");
    std::filesystem::remove(dir/"child.zut");
    for (std::string spec : {"<script language='vfl'>H:|[a]|</script>", "<script language='vfl'/>H:|[a]|"}) {
        assert(render(
            "<autolayout>" + spec + "<panel name='a'/></autolayout>", output, error));
        assert(output.find("H:|[a]|") != std::string::npos && output.find("<script") == std::string::npos);
    }
    for (const auto* bad : {"<hlayout layout='H:|[bad]|'/>", "<static labelWidth='30'/>",
                             "<autolayout spacing='5'/>", "<autolayout fallback='hlayout'/>", "<panel axis='vertical'/>", "<panel spacing='8'/>", "<panel distribute='between'/>",
                             "<window><titlebar/></window>", "<static win98-size='10'/>", "<zui-window/>", "<window><zui-pushbutton/></window>", "<gridbox><zui-gridcol/></gridbox>"}) {
        assert(!render( bad,output,error));
        assert(!error.empty());
    }
    assert(render(
        "<window buttons='min|max|close' title='A &amp; B'><static>hello</static></window>",output,error));
    assert(output.find("<!doctype html>") == 0 && output.find("</html>") != std::string::npos);
    assert(output.find("<title>A &amp; B</title>") != std::string::npos);
    auto title = output.find("id=\"titlebar\"");
    assert(title != std::string::npos && title == output.rfind("id=\"titlebar\""));
    assert(output.find("id=\"caption\">A &amp; B</span>", title) < output.find("hello"));
    assert(output.find("hello") != std::string::npos && output.find("zionjs/ui.css") != std::string::npos);
    for (auto file : {"style.css","app.js","view.js","solver.js"})
        assert(output.find(file) == std::string::npos);
    assert(render(
        "<window><autolayout layout='H:|[a]|'><static name='a'/></autolayout></window>",output,error));
    assert(output.find("solver.js") != std::string::npos);
    if (argc == 2 && std::string(argv[1]) == "--example") {
        assert(render( read("examples/autolayout/layout.xml"), output, error));
        std::cout << output;
        return 0;
    }
    assert(render(read("bin/ui/app.xml"),output,error));
    std::cout << output;
}
