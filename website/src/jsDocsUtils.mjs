import jsdocJson from '@src/../../doc.json'; // doc.json is built with `npm run jsdoc-json`
import { dict } from '@strudel/core';
import { codeToHtml } from "shiki";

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
  for (const doc of jsdocJson.docs) {
    if (!isValid(doc)) continue;
    if (seen.has(doc.name)) continue;

    // jsdoc also uses "tags" for when you use @something in the comments and it doesn't know what
    // @something is. We only want data from comments like `@tags superdough` here.
    // If nothing is specified, we default to "untagged" for debugging
    doc.tags = doc.tags?.filter((t) => t && typeof t === 'string') || ['untagged'];

    const synonyms = doc.synonyms || [];
    let names = [doc.name];
    seen.add(doc.name);
    for (const s of synonyms) {
      if (!s || seen.has(s)) continue;
      names.push(s);
      seen.add(s);
    }
    doc.allNames = names.join(' ');
    doc.synonyms = names.slice(1);
    doc.syntaxHtml = await syntaxHtmlFromJsDocEntity(doc)
    doc.paramsHtml = await paramsHtmlFromJsDocEntity(doc)
    functions[doc.longname] = doc;
  }
  console.log(functions)
  //functions.sort((a, b) => /* a.meta.filename.localeCompare(b.meta.filename) +  */ a.name.localeCompare(b.name));
  return functions
})();

export async function syntaxHtmlFromJsDocEntity(entity) {
  const kind = kindAsString(entity)
  const params = entity.params
    ?.filter(({ name }) => !name.includes('.'))
    ?.map(({ name }) => name)
    ?.join(", ")
    ?? ""
  const returns = returnsToString(entity)
  return await syntaxHighlighting(`${kind}${entity.name}(${params})${returns}`)
}

export async function paramsHtmlFromJsDocEntity(entity) {
  return await Promise.all(entity.params
    ?.map(({ name, type }) => {
      const objParamSeperator = entity.name.indexOf('.');
      const isObjectParam = objParamSeperator !== -1;
      const nameString = isObjectParam ? name.substring(objParamSeperator + 1) : name
      return syntaxHighlighting(`${nameString} : ${type?.names?.join(' | ')}`)
    }) ?? [])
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

async function syntaxHighlighting(string) {
  return await codeToHtml(string, { lang: "javascript", theme: 'vitesse-dark', class: 'display-inline' })
}
