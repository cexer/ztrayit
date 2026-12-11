#include "xml_utils.h"

ZXmlNode zxml_utils::getOrCreateNode(ZXmlNode* parent, const ZChar* name)
{
  ZXmlNode node = parent->child(name);
  if (!node)
    node = parent->append_child(name);
  return node;
}

ZXmlNode zxml_utils::getOrCreateNodeById(ZXmlNode* parent, const ZChar* name, int id, bool* created /*= NULL*/)
{
    return getOrCreateNode(parent, name, ZTEXT("id"), id, created);
}

ZXmlNode zxml_utils::getOrCreateNode(ZXmlNode* parent, const ZChar* name, const ZChar* attr, int value, bool* created /*= NULL*/)
{
    ZChar valueString[100] = { 0 };
    zsnprintf(valueString, 100, ZTEXT("%d"), value);
    return getOrCreateNode(parent, name, attr, valueString, created);
}

ZXmlAttribute zxml_utils::getOrCreateAttribute(ZXmlNode* node, const ZChar* name)
{
  ZXmlAttribute attr = node->attribute(name);
  if (!attr)
    attr = node->append_attribute(name);
  return attr;
}

ZXmlNode zxml_utils::getValueNodeByNameAttr(const ZXmlNode& parent, const ZChar* name)
{
	ZXmlNode node = parent.child(ZTEXT("Value"));
	while (node)
	{
		const ZChar* s = node.attribute(ZTEXT("name")).as_string();
		if (s && 0 == zstrcmp(s, name))
			break;

		node = node.next_sibling(ZTEXT("Value"));
	}

	return node;
}

ZXmlNode zxml_utils::getOrCreateValueNodeByNameAttr(ZXmlNode* parent, const ZChar* name, bool* created /*= NULL*/)
{
	ZXmlNode node = getValueNodeByNameAttr(*parent, name);
	if (!node)
	{
		node = parent->append_child(ZTEXT("Value"));
		node.append_attribute(ZTEXT("name")).set_value(name);
		if (created)
			*created = true;
	}

	return node;
}

ZXmlNode zxml_utils::createValueNodeByNameAttr(ZXmlNode* parent, const ZChar* name)
{
	ZXmlNode node = parent->append_child(ZTEXT("Value"));
	node.append_child(ZTEXT("name")).set_value(name);
	return node;
}

ZXmlAttribute zxml_utils::createValueAttrByNameAttr(ZXmlNode* parent, const ZChar* name)
{
	return createValueNodeByNameAttr(parent, name).append_attribute(ZTEXT("value"));
}

ZXmlAttribute zxml_utils::getValueAttrByNameAttr(const ZXmlNode& parent, const ZChar* name)
{
	ZXmlAttribute attr;
	ZXmlNode node = getValueNodeByNameAttr(parent, name);
	if (node)
		attr = node.attribute(ZTEXT("value"));
	return attr;
}


ZXmlNode zxml_utils::getOrCreateNode(ZXmlNode* parent, const ZChar* name, const ZChar* attrName, const ZChar* value, bool* created)
{
  if (created)
    *created = false;

  ZXmlNode node = parent->child(name);
  for (; node; node = node.next_sibling(name))
  {
    ZXmlAttribute attr = node.attribute(attrName);
    if (0 == zstricmp(value, attr.value()))
      break;
  }

  if (!node)
  {
    node = parent->append_child(name);
    node.append_attribute(attrName).set_value(value);

    if (created)
      *created = true;
  }

  return node;
}
