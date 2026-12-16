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
    const std::filesystem::path dir = "tmp/ZuiTemplate/zionjs/components";
    std::ofstream(dir/"child.zut") << "<zui-child><template><![CDATA[{{placeto scripts #once}}JS{{/placeto}}{{text()}}:{{name}}]]></template></zui-child>";
    auto test = [&](std::string body, std::string xml, bool expected) {
        std::ofstream(dir/"root.zut") << "<zui-root><template><![CDATA[" << body << "]]></template></zui-root>";
        bool ok = render(xml,output,error);
        if (ok != expected) std::cerr << error << std::endl;
        assert(ok == expected);
        if (!ok) assert(!error.empty() && output.empty());
    };
    test("{{placeholder scripts}}{%for i=1,2 do%}{{i}}{%end%}{{children()}}",
         "<zui-root><zui-child name='&quot;'>&lt;a&gt;</zui-child><zui-child name='B'/></zui-root>", true);
    assert(output == "JS12&lt;a&gt;:&quot;:B");
    test("{{children()}}", "<zui-root><zui-missing/></zui-root>", false);
    test("{{include zui-root}}", "<zui-root/>", false);
    test("{{placeholder a}}{{placeholder a}}", "<zui-root/>", false);
    test("{{placeto a}}x{{/placeto}}", "<zui-root/>", false);
    test("{{bad", "<zui-root/>", false);
    test("{{io.open('x')}}", "<zui-root/>", false);
    test("{%while true do end%}", "<zui-root/>", false);
    test("X", "<zui-root>", false);
    // Whole attributes and elements are conditional. Only nil/false are false in Lua.
    auto expect = [&](const char* body, const char* html) {
        test(body, "<zui-root title='&lt;&amp;&quot;&apos;'/>", true);
        if (output != html) std::cerr << "Expected " << html << ", got " << output << std::endl;
        assert(output == html);
    };
    expect(R"zut(<input a="${false}" b='${nil}' c="${missing}" d="${null}" e="${undefined}" f="${0}" g="${''}" h='${title}'>)zut",
           R"zut(<input f="0" g="" h='&lt;&amp;&quot;&#39;'>)zut");
    expect(R"zut(<div a="${missing()}" if="#{false}">{{missing()}}<div>nested</div></div><i>ok</i>)zut", "<i>ok</i>");
    expect(R"zut(<b if="#{0}"><b if='#{nil}'>x</b><b if="#{true}">ok</b></b>)zut", "<b><b>ok</b></b>");
    expect(R"zut(<input if="#{false}"><br if='#{true}'/><img if="#{undefined}"><span>ok</span>)zut", "<br/><span>ok</span>");
    expect(R"zut({% for i=1,3 do %}<p if="#{i > 1}" n="${i}">{{i}}</p>{% end %})zut",
           R"zut(<p n="2">2</p><p n="3">3</p>)zut");
    expect(R"zut(<i if="#{({1,2})[2] == 2}" x="${'a}b'}" y="${this["title"]}"></i>)zut",
           R"zut(<i x="a}b" y="&lt;&amp;&quot;&#39;"></i>)zut");
    expect(R"zut(<script>var t='<i if="#{false}">';</script><!-- <b a="${bad()}"> --><p a="x${id}"></p>)zut",
           R"zut(<script>var t='<i if="#{false}">';</script><!-- <b a="${bad()}"> --><p a="x${id}"></p>)zut");
    expect(R"zut({% local n=0; local function once() n=n+1; return n end %}<i a="${once()}" if="#{once()}">{{n}}</i>)zut",
           R"zut(<i a="2">2</i>)zut");
    for (auto invalid : {R"(<i if="#{true}">)", R"(<div if="#{false}"><b></div>)",
                         R"(<input a="${}">)", R"(<i if="#{true}" if="#{false}"/>)", R"(<i a="${bad"/> )"})
        test(invalid, "<zui-root/>", false);
    std::filesystem::remove(dir/"root.zut");
    std::filesystem::remove(dir/"child.zut");
    for (std::string spec : {"<script language='vfl'>H:|[a]|</script>", "<script language='vfl'/>H:|[a]|"}) {
        assert(render(
            "<zui-autolayout>" + spec + "<zui-panel name='a'/></zui-autolayout>", output, error));
        assert(output.find("H:|[a]|") != std::string::npos && output.find("<script") == std::string::npos);
    }
    for (const auto* bad : {"<zui-hlayout layout='H:|[bad]|'/>", "<zui-label labelWidth='30'/>",
                             "<zui-autolayout spacing='5'/>", "<zui-autolayout fallback='hlayout'/>", "<zui-panel axis='vertical'/>", "<zui-panel spacing='8'/>", "<zui-panel distribute='between'/>",
                             "<zui-window><zui-titlebar/></zui-window>", "<zui-label win98-size='10'/>", "<zui-tabpage/>", "<zui-auto-layout/>"}) {
        assert(!render( bad,output,error));
        assert(!error.empty());
    }
    assert(render(
        "<zui-window buttons='min|max|close' title='A &amp; B'><zui-label>hello</zui-label></zui-window>",output,error));
    assert(output.find("<!doctype html>") == 0 && output.find("</html>") != std::string::npos);
    assert(output.find("<title>A &amp; B</title>") != std::string::npos);
    auto title = output.find("id=\"titlebar\"");
    assert(title != std::string::npos && title == output.rfind("id=\"titlebar\""));
    assert(output.find("id=\"caption\">A &amp; B</span>", title) < output.find("hello"));
    assert(output.find("hello") != std::string::npos && output.find("zionjs/ui.css") != std::string::npos);
    for (auto file : {"style.css","app.js","view.js","solver.js"})
        assert(output.find(file) == std::string::npos);
    assert(render(
        "<zui-window><zui-autolayout layout='H:|[a]|'><zui-label name='a'/></zui-autolayout></zui-window>",output,error));
    assert(output.find("solver.js") != std::string::npos);
    if (argc == 2 && std::string(argv[1]) == "--example") {
        assert(render( read("examples/autolayout/layout.xml"), output, error));
        std::cout << output;
        return 0;
    }
    assert(render(read("bin/ui/app.xml"),output,error));
    std::cout << output;
}
