#pragma once

#include <string>
#include <vector>
#include <sstream>
#include <map>

struct ZCommandLineWCharTraits
{
    static wchar_t space_char() { return L' '; }
    static wchar_t tab_char() { return L'\t'; }
    static wchar_t slash_char() { return L'/'; }
    static wchar_t back_slash_char() { return L'\\'; }
    static wchar_t assign_char() { return L'='; }
    static wchar_t minus_char() { return L'-'; }
    static wchar_t double_quot_char() { return L'"'; }
    static wchar_t single_quot_char() { return L'\''; }
    static const wchar_t* space_string() { return L" "; }
    static const wchar_t* empty_string() { return L""; }
    static const wchar_t* true_string() { return L"true"; }
    static const wchar_t* false_string() { return L"false"; }
    static const wchar_t* yes_string() { return L"yes"; }
    static const wchar_t* no_string() { return L"no"; }
    static const wchar_t* one_string() { return L"1"; }

    typedef std::wstring StringType;
};

template<class TChar, class TTraits>
class ZCommandLineT;

typedef ZCommandLineT<wchar_t, ZCommandLineWCharTraits> ZCommandLineW;


template<class TChar, class TTraits>
class ZCommandLineT
{
    typedef typename TTraits::StringType StringType;

public:
    ZCommandLineT()
    {
    }

    ZCommandLineT(const StringType& cmdline)
    {
        parseString(cmdline);
    }

    bool parseString(const StringType& cmdline, bool parse_quotted_kv = false)
    {
        int i = 0;
        int nSepPos = 0; 
        int nEqualPos = -1;
        int nCmdLineSize = (int)cmdline.length();

        bool bIsQuota = false;
        bool bIsParsed = false;

        wchar_t nLastChar = 0;
        for (i = 0; i < nCmdLineSize; ++i) {
            // 跳过空白区域
            if (cmdline[i] != TTraits::space_char()) {
                bool has_outter_quot = false;
                if (cmdline[i] == TTraits::double_quot_char()) {
                    has_outter_quot = true;
                }
                // 找到下一个分割点
                for (nSepPos = i; nSepPos < nCmdLineSize; ++nSepPos) {
                    if (cmdline[nSepPos] == TTraits::space_char()) {
                        if (!bIsQuota && (!parse_quotted_kv || !has_outter_quot || nLastChar == TTraits::double_quot_char())) {
                            _parseOption(cmdline, i, nSepPos - 1, nEqualPos, parse_quotted_kv);
                            bIsParsed = true;
                            break;
                        }
                    }
                    else if (nLastChar != TTraits::back_slash_char() && cmdline[nSepPos] == TTraits::double_quot_char()) {
                        if (bIsQuota) {
                            bIsQuota = false;
                        }
                        else {
                            bIsQuota = true;
                        }
                    }
                    else if (cmdline[nSepPos] == TTraits::assign_char() && nEqualPos == -1) {
                        nEqualPos = nSepPos;
                    }

                    nLastChar = cmdline[nSepPos];
                }

                if (!bIsParsed) {
                    _parseOption(cmdline, i, nCmdLineSize - 1, nEqualPos, parse_quotted_kv);
                }

                nEqualPos = -1;
                bIsParsed = false;

                i = nSepPos;
                nLastChar = cmdline[nSepPos];
            }
        }

        return true;
    }

    bool parseArguments(int argc, TChar** argv)
    {
        for (int i = 1; i < argc; ++i)
        {
            StringType arg = argv[i];
            if (arg.empty())
                continue;

            bool isOption = false;
            size_t keyBegin = 0;
            if (arg[0] == TTraits::minus_char() || arg[0] == TTraits::slash_char())
            {
                isOption = true;
                keyBegin = 1;
                if (keyBegin < arg.size() && arg[keyBegin] == TTraits::minus_char())
                    ++keyBegin;
            }

            if (!isOption)
            {
                m_extra_args.push_back(arg);
                continue;
            }

            size_t assignPos = arg.find(TTraits::assign_char(), keyBegin);
            StringType key;
            StringType value;
            if (assignPos == StringType::npos)
            {
                key = arg.substr(keyBegin);
                if (i + 1 < argc)
                {
                    StringType nextArg = argv[i + 1];
                    bool nextIsOption = !nextArg.empty()
                        && (nextArg[0] == TTraits::minus_char() || nextArg[0] == TTraits::slash_char());
                    if (!nextIsOption)
                    {
                        value = nextArg;
                        ++i;
                    }
                }
            }
            else
            {
                key = arg.substr(keyBegin, assignPos - keyBegin);
                value = arg.substr(assignPos + 1);
            }

            m_options[key] = value;
        }

        return true;
    }

    StringType toString(bool bAppendOtherArgs) const
    {
        try
        {
            wstringstream oss;
            std::map<StringType,StringType>::const_iterator oOptionIt = m_options.begin();
            while (oOptionIt != m_options.end()) {
                //oss << _T(" --") << oOptionIt->first << _T("=\"") << oOptionIt->second << _T("\"");
                oss << TTraits::space_char()
                    << TTraits::minus_char()
                    << TTraits::minus_char()
                    << oOptionIt->first
                    << TTraits::assign_char()
                    << TTraits::double_quot_char()
                    << oOptionIt->second
                    << TTraits::double_quot_char();
                ++oOptionIt;
            }

            if (bAppendOtherArgs)
            {
                for (vector<StringType>::const_iterator iter = m_extra_args.begin(); iter != m_extra_args.end(); ++iter)
                {
                    oss << TTraits::space_string() << *iter << TTraits::space_string();
                }
            }

            std::StringType strCmdLine = oss.str();
            return strCmdLine;
        }
        catch (std::bad_alloc&)
        {
            strCmdLine.clear();
            return L"";
        }
    }

    bool empty() const
    {
        return m_options.empty();
    }

    bool hasOption(const StringType& name) const
    {
        if (m_options.find(name) == m_options.end()) {
            return false;
        }

        return true;
    }

    bool getOption(const StringType& name, StringType* val) const
    {
        *val = TTraits::empty_string();

        std::map<StringType,StringType>::const_iterator oOptionIt = m_options.find(name);
        if (oOptionIt == m_options.end()) {
            return false;
        }

        *val = oOptionIt->second;
        return true;
    }

    StringType optionValue(const StringType& name, const StringType& defaultVal = TTraits::empty_string())
    {
        StringType val;
        if (!getOption(name, &val))
            return defaultVal;
        return val;
    }

    bool setOption(const StringType& name, const StringType& val)
    {
        m_options[name] = val;
        return true;
    }

    bool appendExtra(const StringType& arg)
    {
        try
        {
            m_extra_args.push_back(arg);
            return true;
        }
        catch (std::bad_alloc&)
        {
            return false;
        }
    }

    size_t extraCount() const
    {
        return m_extra_args.size();
    }

    StringType extraAt(size_t i) const
    {
        return i < m_extra_args.size() ? m_extra_args[i] : StringType();
    }

    bool getAllExtras(std::vector<StringType>* args) const
    {
        *args = m_extra_args;
        return true;
    }

    /*
    以下几种情况表示选项开
    --XXXX=true
    --XXXX=yes
    --XXXX
    */
    bool optionSwitch(const StringType& name, bool default_val) const
    {
        StringType optValue;
        bool hasOpt = false;
        if (hasOption(name))
        {
            hasOpt = true;
            getOption(name, &optValue);
        }

        if (!hasOpt)
            return default_val;

        if (optValue.empty() || optValue == TTraits::true_string() || optValue == TTraits::yes_string() || optValue == TTraits::one_string())
            return true;

        return false;
    }


protected:
    bool _parseOption(const StringType& cmdline, int beg, int end, int assign_char_pos, bool parse_quotted_kv)
    {
        // 支持"-"和"--"开头的参数，至少有两位长
        bool bIsCommand = false;
        StringType strKey, strValue;
        int nRealBegin = beg;
        bool has_outter_quot = false;

        if (beg < end) {
            while (nRealBegin < end && cmdline[nRealBegin] == TTraits::space_char()) {
                ++nRealBegin;
            }

            if (parse_quotted_kv && cmdline[nRealBegin] == TTraits::double_quot_char()) {
                has_outter_quot = true;
                ++nRealBegin;
            }

            while (nRealBegin < end && cmdline[nRealBegin] == TTraits::space_char()) {
                ++nRealBegin;
            }

            if (cmdline[nRealBegin] == TTraits::minus_char() || cmdline[nRealBegin] == TTraits::slash_char()) {
                bIsCommand = true;
                ++nRealBegin;
                if (cmdline[nRealBegin] == TTraits::minus_char()) {
                    ++nRealBegin;
                }
            }
        }

        // 只有控制字符，那么直接跳过
        if (nRealBegin > end) {
            return true;
        }

        if (!bIsCommand) {
            // 其他输入，放入其他参数中
            strValue.assign(&(cmdline[beg]), end - beg + 1);
            m_extra_args.push_back(strValue);
            return true;
        }

        // 输入为选项
        if (assign_char_pos == -1) {
            strKey.assign(&(cmdline[nRealBegin]), end - nRealBegin + 1);
        }
        else {
            strKey.assign(&(cmdline[nRealBegin]), assign_char_pos - nRealBegin);
            if (assign_char_pos == end) {
                //ASSERT(nEqualPos != nEnd) << "Option with equal symbol has no value.";
            }
            else {
                if (parse_quotted_kv && has_outter_quot && cmdline[end] == TTraits::double_quot_char()) {
                    --end;
                }

                int nValueStart = assign_char_pos + 1;
                if (cmdline[assign_char_pos + 1] == TTraits::double_quot_char() && cmdline[end] == TTraits::double_quot_char()) {
                    ++nValueStart;
                    --end;
                }

                strValue.assign(&(cmdline[nValueStart]), end - nValueStart + 1);
            }
        }

        m_options[strKey] = strValue;

        return true;
    }

    std::map<StringType,StringType> m_options;
    std::vector<StringType> m_extra_args;
};
