import {
  type ElementEncoder,
  encodeNumber,
  encodeWholeNumber,
  parseArrayText,
} from './array-text.core';

const ARRAY_OIDS = {
  boolean: { bool: 1000 },
  json: { json: 199, jsonb: 3807 },
  number: { int2: 1005, int4: 1007, float4: 1021, float8: 1022, oid: 1028 },
  text: { name: 1003, text: 1009, bpchar: 1014, varchar: 1015, uuid: 2951 },
  wholeNumber: { int8: 1016 },
};

function buildArrayType(oids: Readonly<Record<string, number>>, encodeElement: ElementEncoder) {
  return {
    to: 0,
    from: Object.values(oids),
    serialize: String,
    parse: (text: string) => parseArrayText(text, encodeElement),
  };
}

// @FollowsBlueprint utils-pure-module
export const ARRAY_TYPES = {
  textArray: buildArrayType(ARRAY_OIDS.text, (element) => JSON.stringify(element)),
  numberArray: buildArrayType(ARRAY_OIDS.number, encodeNumber),
  wholeNumberArray: buildArrayType(ARRAY_OIDS.wholeNumber, encodeWholeNumber),
  booleanArray: buildArrayType(ARRAY_OIDS.boolean, (element) => String(element === 't')),
  jsonArray: buildArrayType(ARRAY_OIDS.json, (element) => element),
};
