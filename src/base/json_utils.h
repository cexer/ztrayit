#pragma once

#include "base_utils.h"
#include "cJSON.h"


class ZJsonOwned;
class ZJsonHandle
{
public:
    ZJsonHandle(cJSON* json = NULL);

    operator const cJSON*() const;
    operator cJSON*();

    bool isString() const;
    bool isObject() const;
    bool isNumber() const;
    bool isNull() const;
    bool isBoolean() const;
    bool isArray() const;

    ZJsonHandle field(const char* key) const;

    ZString name() const;
    const char* nameUtf8() const;

    ZString stringValue(const char* key, const ZString& defaultValue = ZTEXT("")) const;
	ZString stringValue(const ZChar* key, const ZString& defaultValue = ZTEXT("")) const;

    const char* stringValueUtf8(const char* key, const char* defaultValue = "") const;
    int intValue(const char* key, int defaultValue = 0) const;
    double floatValue(const char* key, double defaultValue = 0) const;
    
	bool boolValue(const char* key, bool defaultValue = false) const;
	bool boolValue(const ZChar* key, bool defaultValue = false) const;

    ZJsonHandle objectValue(const char* key) const;
    ZJsonHandle arrayValue(const char* key) const;

    ZString asString(const ZString& defaultValue = ZTEXT("")) const;
    const char* asStringUtf8(const char* defaultValue = "") const;
    int asInt(int defaultValue = 0) const;
    double asDouble(double defaultValue = 0) const;
    bool asBool(bool defaultValue = false) const;

    // Object
    ZJsonHandle& setString(const char* key, const ZString& value);
	ZJsonHandle& setString(const ZChar* key, const ZString& value);

    ZJsonHandle& setStringUtf8(const char* key, const std::string& value);
    ZJsonHandle& setInt(const char* key, int value);
    ZJsonHandle& setDouble(const char* key, double value);
    
	ZJsonHandle& setBool(const char* key, bool value);
	ZJsonHandle& setBool(const ZChar* key, bool value);

    ZJsonHandle& setNull(const char* key);
    ZJsonHandle& setField(const char* name, ZJsonHandle json);
    ZJsonHandle setObject(const char* key);
    ZJsonHandle setArray(const char* key);

    // Array
    ZJsonHandle& addString(const ZString& value);
    ZJsonHandle& addStringUtf8(const std::string& value);
    ZJsonHandle& addInt(int value);
    ZJsonHandle& addDouble(double value);
    ZJsonHandle& addBool(bool value);
    ZJsonHandle& addNull();
    ZJsonHandle& addField(ZJsonHandle json);
    ZJsonHandle addObject();
    ZJsonHandle addArray();

    // array
    //ZJsonHandle appendObject();
    //ZJsonHandle appendArray();

    ZJsonHandle firstChild() const;
    ZJsonHandle nextSibling() const;
    ZJsonHandle& remove(const char* name, ZJsonOwned* removed);
    ZJsonHandle& remove(ZJsonHandle json);

    std::string toStringUtf8() const;
    ZString toString() const;

protected:
    cJSON* m_json;
};


class ZJsonOwned
    : public ZJsonHandle
    , public ZNoncopyable
{
public:
    explicit ZJsonOwned(cJSON* json = NULL);
    ~ZJsonOwned();

    ZJsonOwned& fromStringUtf8(const std::string& s);
    ZJsonOwned& fromString(const ZChar* s);

    ZJsonOwned& createObjectIfNull();
    ZJsonOwned& createArrayIfNull();
    ZJsonOwned& owner();
    cJSON* detach();
    ZJsonOwned& attach(cJSON* json);
    ZJsonOwned& release();
};

namespace zjson_utils
{





};//namespace zjson_utils