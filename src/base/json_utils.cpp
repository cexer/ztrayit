#include "json_utils.h"


ZJsonHandle::ZJsonHandle(cJSON* json)
{
    m_json = json;
}

ZJsonHandle::operator const cJSON*() const
{
    return m_json;
}

ZJsonHandle::operator cJSON*()
{
    return m_json;
}

bool ZJsonHandle::isString() const
{
    return m_json ? m_json->type == cJSON_String : false;
}

bool ZJsonHandle::isObject() const
{
    return m_json ? m_json->type == cJSON_Object: false;
}

bool ZJsonHandle::isNumber() const
{
    return m_json ? m_json->type == cJSON_Number: false;
}

bool ZJsonHandle::isNull() const
{
    return m_json ? m_json->type == cJSON_NULL: false;
}

bool ZJsonHandle::isBoolean() const
{
    if (m_json)
        return m_json->type == cJSON_True || m_json->type == cJSON_False;
    else
        return false;
}

bool ZJsonHandle::isArray() const
{
    return m_json ? m_json->type == cJSON_Array: false;
}

ZString ZJsonHandle::stringValue(const char* key, const ZString& defaultValue) const
{
    const char* u = stringValueUtf8(key, NULL);
    if (!u)
        return defaultValue;

    return zbase_utils::codePageToWstring(u, CP_UTF8);
}

ZString ZJsonHandle::stringValue(const ZChar* key, const ZString& defaultValue /*= ZTEXT("")*/) const
{
	return stringValue(zbase_utils::wstringToCodePage(key, CP_UTF8).c_str(), defaultValue);
}

const char* ZJsonHandle::stringValueUtf8(const char* key, const char* defaultValue) const
{
    ZJsonHandle f = field(key);
    
    if (!f.isString())
        return defaultValue;

    return f.m_json->valuestring;
}

int ZJsonHandle::intValue(const char* key, int defaultValue) const
{
    return floatValue(key, defaultValue);
}

double ZJsonHandle::floatValue(const char* key, double defaultValue) const
{
    ZJsonHandle f = field(key);
    
    if (!f.isNumber())
        return defaultValue;

    return f.m_json->valuedouble;
}

bool ZJsonHandle::boolValue(const char* key, bool defaultValue) const
{
    ZJsonHandle f = field(key);
    
    if (!f.isBoolean())
        return defaultValue;

    if (f.m_json->type == cJSON_True)
        return true;
    else
        return false;
}

bool ZJsonHandle::boolValue(const ZChar* key, bool defaultValue /*= false*/) const
{
	return boolValue(zbase_utils::wstringToCodePage(key,CP_UTF8).c_str(), defaultValue);
}

ZJsonHandle ZJsonHandle::objectValue(const char* key) const
{
    ZJsonHandle f = field(key);
    
    if (!f.isObject())
        return NULL;
    else
        return f;
}

ZJsonHandle ZJsonHandle::arrayValue(const char* key) const
{
    ZJsonHandle f = field(key);
    
    if (!f.isArray())
        return NULL;
    else
        return f;
}

ZString ZJsonHandle::asString(const ZString& defaultValue) const
{
  if (!m_json)
    return defaultValue;

  if (m_json->type != cJSON_String)
    return defaultValue;
  
  return zbase_utils::codePageToWstring(m_json->valuestring, CP_UTF8);
}

const char* ZJsonHandle::asStringUtf8(const char* defaultValue) const
{
  if (!m_json)
    return defaultValue;

  if (m_json->type != cJSON_String)
    return defaultValue;

  return m_json->valuestring;
}

int ZJsonHandle::asInt(int defaultValue) const
{
  if (!m_json)
    return defaultValue;

  if (m_json->type != cJSON_Number)
    return defaultValue;

  return m_json->valuedouble;
}

double ZJsonHandle::asDouble(double defaultValue) const
{
  if (!m_json)
    return defaultValue;

  if (m_json->type != cJSON_Number)
    return defaultValue;

  return m_json->valuedouble;
}

bool ZJsonHandle::asBool(bool defaultValue) const
{
  if (!m_json)
    return defaultValue;

  if (m_json->type == cJSON_True)
    return true;

  if (m_json->type == cJSON_False)
    return false;

  return defaultValue;
}

ZJsonHandle& ZJsonHandle::setString(const char* key, const ZString& value)
{
    std::string valueUtf8 = zbase_utils::wstringToCodePage(value, CP_UTF8);
    return setStringUtf8(key, valueUtf8);
}

ZJsonHandle& ZJsonHandle::setString(const ZChar* key, const ZString& value)
{
	return setString(zbase_utils::wstringToCodePage(key, CP_UTF8).c_str(), value);
}

ZJsonHandle& ZJsonHandle::setStringUtf8(const char* key, const std::string& value)
{
    ZJsonHandle f = field(key);
    if (f)
        remove(f);
    
    f = cJSON_CreateString(value.c_str());
    return setField(key, f);
}

ZJsonHandle& ZJsonHandle::setInt(const char* key, int value)
{
    return setDouble(key, value);
}

ZJsonHandle& ZJsonHandle::setDouble(const char* key, double value)
{
    ZJsonHandle f = field(key);
    
    if (f && f.isNumber())
    {
        f.m_json->valuedouble = value;
        return *this;
    }

    if (f)
        remove(f);

    f = cJSON_CreateNumber(value);
    return setField(key, f);
}

ZJsonHandle& ZJsonHandle::setBool(const char* key, bool value)
{
    ZJsonHandle f = field(key);
    
    if (f && f.isBoolean())
    {
        f.m_json->type = value ? cJSON_True : cJSON_False;
        f.m_json->valueint = value ? 1 : 0;
        f.m_json->valuedouble = value ? 1.0 : 0.0;
        return *this;
    }

    if (f)
        remove(f);

    f = cJSON_CreateBool(value);
    return setField(key, f);
}

ZJsonHandle& ZJsonHandle::setBool(const ZChar* key, bool value)
{
	return setBool(zbase_utils::wstringToCodePage(key, CP_UTF8).c_str(), value);
}

ZJsonHandle& ZJsonHandle::setNull(const char* key)
{
    ZJsonHandle f = field(key);
    
    if (f && f.isNull())
        return *this;
    if (f)
        remove(f);

    f = cJSON_CreateNull();
    return setField(key, f);
}

ZJsonHandle& ZJsonHandle::setField(const char* name, ZJsonHandle json)
{
    cJSON_AddItemToObject(m_json, name, json);
    return *this;
}

ZJsonHandle ZJsonHandle::setObject(const char* key)
{
    ZJsonHandle f = field(key);
    if (f && f.isObject())
        return f;

    if (f)
        remove(f);

    f = cJSON_CreateObject();
    setField(key, f);

    return f;
}

ZJsonHandle ZJsonHandle::setArray(const char* key)
{
    ZJsonHandle f = field(key);
    if (f && f.isObject())
        return f;

    if (f)
        remove(f);

    f = cJSON_CreateArray();
    setField(key, f);

    return f;
}

ZJsonHandle& ZJsonHandle::addString(const ZString& value)
{
    std::string valueU = zbase_utils::wstringToCodePage(value, CP_UTF8);
    cJSON_AddItemToArray(m_json, cJSON_CreateString(valueU.c_str()));
    return *this;
}

ZJsonHandle& ZJsonHandle::addStringUtf8(const std::string& value)
{
    cJSON_AddItemToArray(m_json, cJSON_CreateString(value.c_str()));
    return *this;
}

ZJsonHandle& ZJsonHandle::addInt(int value)
{
    cJSON_AddItemToArray(m_json, cJSON_CreateNumber(value));
    return *this;
}

ZJsonHandle& ZJsonHandle::addDouble(double value)
{
    cJSON_AddItemToArray(m_json, cJSON_CreateNumber(value));
    return *this;
}

ZJsonHandle& ZJsonHandle::addBool(bool value)
{
    cJSON_AddItemToArray(m_json, cJSON_CreateBool(value));
    return *this;
}

ZJsonHandle& ZJsonHandle::addNull()
{
    cJSON_AddItemToArray(m_json, cJSON_CreateNull());
    return *this;
}

ZJsonHandle& ZJsonHandle::addField(ZJsonHandle json)
{
    cJSON_AddItemToArray(m_json, json);
    return *this;
}

ZJsonHandle ZJsonHandle::addObject()
{
    ZJsonHandle json = cJSON_CreateObject();
    cJSON_AddItemToArray(m_json, json);
    return json;
}

ZJsonHandle ZJsonHandle::addArray()
{
    ZJsonHandle json = cJSON_CreateArray();
    cJSON_AddItemToArray(m_json, json);
    return json;
}

//ZJsonHandle ZJsonHandle::appendObject()
//{
//    ZJsonHandle f = cJSON_CreateObject();
//    cJSON_AddItemToArray(m_json, f);
//    return f;
//}
//
//ZJsonHandle ZJsonHandle::appendArray()
//{
//    ZJsonHandle f = cJSON_CreateArray();
//    cJSON_AddItemToArray(m_json, f);
//    return f;
//}

ZJsonHandle ZJsonHandle::firstChild() const
{
  return m_json ? ZJsonHandle(m_json->child) : ZJsonHandle();
}

ZJsonHandle ZJsonHandle::field(const char* key) const
{
    return cJSON_GetObjectItem(m_json, key);
}

ZString ZJsonHandle::name() const
{
  if (!m_json || !m_json->string)
    return ZTEXT("");
 
  return zbase_utils::codePageToWstring(m_json->string, CP_UTF8);
}

const char* ZJsonHandle::nameUtf8() const
{
    return m_json && m_json->string ? m_json->string : "";
}

ZJsonHandle ZJsonHandle::nextSibling() const
{
    if (m_json)
        return m_json->next;
    else
        return NULL;
}

ZJsonHandle& ZJsonHandle::remove(const char* name, ZJsonOwned* removed)
{
    ZJsonHandle f = cJSON_DetachItemFromObject(m_json, name);
    removed->attach(f);
    return *this;
}

ZJsonHandle& ZJsonHandle::remove(ZJsonHandle json)
{
    cJSON_DetachItemViaPointer(m_json, json);
    return *this;
}

std::string ZJsonHandle::toStringUtf8() const
{
    std::string s;
    if (char* p = cJSON_Print(m_json))
    {
        s = p;
        cJSON_free(p);
    }
    return s;
}

ZString ZJsonHandle::toString() const
{
    ZString s;
    if (char* p = cJSON_Print(m_json))
    {
        s = zbase_utils::codePageToWstring(p, CP_UTF8);
        cJSON_free(p);
    }
    return s;
}

ZJsonOwned::ZJsonOwned(cJSON* json)
    :ZJsonHandle(json)
{

}

ZJsonOwned::~ZJsonOwned()
{
    release();
}

ZJsonOwned& ZJsonOwned::createObjectIfNull()
{
    if (!m_json)
        m_json = cJSON_CreateObject();

    return *this;
}

cJSON* ZJsonOwned::detach()
{
    cJSON* p = m_json;
    m_json = NULL;
    return p;
}

ZJsonOwned& ZJsonOwned::attach(cJSON* json)
{
    if (m_json != json)
    {
        release();
        m_json = json;
    }
    return *this;
}

ZJsonOwned& ZJsonOwned::fromStringUtf8(const std::string& s)
{
    cJSON* p = cJSON_Parse(s.c_str());
    return attach(p);
}


ZJsonOwned& ZJsonOwned::fromString(const ZChar* s)
{
    std::string sU = zbase_utils::wstringToCodePage(s, CP_UTF8);
    return fromStringUtf8(sU);
}

ZJsonOwned& ZJsonOwned::createArrayIfNull()
{
    if (!m_json)
        m_json = cJSON_CreateArray();

    return *this;
}

ZJsonOwned& ZJsonOwned::release()
{
    if (m_json)
    {
        cJSON_Delete(m_json);
        m_json = NULL;
    }
    return *this;
}

