import jsdocJson from '@src/../../doc.json'; // doc.json is built with `npm run jsdoc-json`
import { highlightCodeSnippet } from 'highlightCodeSnippet.mts';

const isValid = ({ name, description, tags = [] }) => {
  const isSuperdirtOnly = tags.includes('superdirt') && !tags.includes('superdough');
  return name && !name.startsWith('_') && !!description && !isSuperdirtOnly;
};

/**
 * computed onced during build time
 */
export const availableFunctions = await (async () => {
  const seen = new Set(); // avoid repetition
  let functions = {};
  for (const entity of jsdocJson.docs) {
    if (!isValid(entity)) continue;
    if (seen.has(entity.name)) continue;

    // jsdoc also uses "tags" for when you use @something in the comments and it doesn't know what
    // @something is. We only want data from comments like `@tags superdough` here.
    // If nothing is specified, we default to "untagged" for debugging
    entity.tags = entity.tags?.filter((t) => t && typeof t === 'string') || ['untagged'];

    const synonyms = entity.synonyms || [];
    let names = [entity.name];
    seen.add(entity.name);
    for (const s of synonyms) {
      if (!s || seen.has(s)) continue;
      names.push(s);
      seen.add(s);
    }
    entity.allNames = names.join(' ');
    entity.synonyms = names.slice(1);
    entity.syntaxHtml = await syntaxHtmlFromJsDocEntity(entity)
    entity.paramsHtml = await paramsHtmlFromJsDocEntity(entity)
    entity.returnsHtml = await returnsHtmlFromJsDocEntity(entity)
    entity.examplesHtml = await examplesHtmlFromJsDocEntity(entity)
    functions[entity.longname] = entity;
  }
  console.log(functions)
  //functions.sort((a, b) => /* a.meta.filename.localeCompare(b.meta.filename) +  */ a.name.localeCompare(b.name));
  return functions
})();

async function syntaxHtmlFromJsDocEntity(entity) {
  const kind = kindAsString(entity)
  const params = entity.params
    ?.filter(({ name }) => !name.includes('.'))
    ?.map(({ name }) => name)
    ?.join(", ")
    ?? ""
  return await highlightCodeSnippet(`${kind}${entity.name}(${params})`)
}

async function paramsHtmlFromJsDocEntity(entity) {
  return await Promise.all(entity.params
    ?.map((param) => {
      const objParamSeperator = param.name.indexOf('.');
      const isObjectParam = objParamSeperator !== -1;
      const nameString = isObjectParam ? param.name.substring(objParamSeperator + 1) : param.name
      const defaultValueString = param.defaultvalue ? ` = ${param.defaultvalue}` : ""
      return highlightCodeSnippet(`${nameString} : ${param.type?.names?.join(' | ')}${defaultValueString}`)
    }) ?? [])
}

async function returnsHtmlFromJsDocEntity(entity) {
  const types = entity.returns?.flatMap(({ type }) => type.names) ?? []
  console.log(types)
  return highlightCodeSnippet(types.join(" | "))
}

async function examplesHtmlFromJsDocEntity(entity) {
  return await Promise.all(entity?.examples?.map(highlightCodeSnippet) ?? [])
}


function kindAsString(entry) {
  if (entry.kind === "function" || entry.kind === "member") {
    if (entry.memberof) {
      return `${entry.memberof[0].toLowerCase()}${entry.memberof.slice(1)}.`
    } else {
      return ""
    }
  } else if (entry.kind === "constant") {
    return ""
  } else {
    console.log(`kind not supported:${entry.kind}`);
    return ""
  }
}

function returnsToString(entry) {
  const types = entry.returns?.flatMap(({ type }) => type.names) ?? []
  if (types.length === 0 || (types.length === 1 && types[0] === "void")) {
    return ""
  } else {
    return `: ${types.join(" | ")}`
  }
}


