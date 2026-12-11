#pragma once

#include <boost/shared_ptr.hpp>
#include "pugixml.hpp"
#include "base_utils.h"

typedef pugi::xml_node ZXmlNode;
typedef pugi::xml_document ZXmlDocument;
typedef pugi::xpath_node_set ZXmlXPathSet;
typedef pugi::xml_attribute ZXmlAttribute;
typedef pugi::xml_text ZXmlText;

typedef boost::shared_ptr<ZXmlDocument> ZXMLDocumentPtr;

namespace zxml_utils
{
    ZXmlNode getOrCreateNode(ZXmlNode* parent, const ZChar* name);
    ZXmlNode getOrCreateNode(ZXmlNode* parent, const ZChar* name, const ZChar* attr, const ZChar* value, bool* created = NULL);
    ZXmlNode getOrCreateNodeById(ZXmlNode* parent, const ZChar* name, int id, bool* created = NULL);
    ZXmlNode getOrCreateNode(ZXmlNode* parent, const ZChar* name, const ZChar* attr, int value, bool* created = NULL);
    ZXmlNode getOrCreateNode(ZXmlNode* parent, const ZChar* name, const ZChar* attr, const char* value, bool* created = NULL);
    ZXmlAttribute getOrCreateAttribute(ZXmlNode* node, const ZChar* name);

	ZXmlNode getValueNodeByNameAttr(const ZXmlNode& parent, const ZChar* name);
	ZXmlAttribute getValueAttrByNameAttr(const ZXmlNode& parent, const ZChar* name);
	ZXmlNode getOrCreateValueNodeByNameAttr(ZXmlNode* parent, const ZChar* name, bool* created = NULL);
	ZXmlNode createValueNodeByNameAttr(ZXmlNode* parent, const ZChar* name);
	ZXmlAttribute createValueAttrByNameAttr(ZXmlNode* parent, const ZChar* name);
};
