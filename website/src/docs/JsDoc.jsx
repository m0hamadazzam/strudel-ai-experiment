import { MiniRepl } from './MiniRepl';

/**
 *
 * @param {Object} arguments
 * @param {number} [arguments.h] Adds a heading (like 3 for h3). Deprecated, add the heading in MDX instead.
 * @returns
 */
export function JsDoc({ entity, h = undefined, hideDescription, punchcard, canvasHeight, hideMiniRepl }) {

  const item = entity;
  if (!item) {
    console.warn(`JsDoc not found`);
    return <div className='bg-red-500'>Could not load docs</div>;
  }
  const name = entity.name;
  const CustomHeading = h ? `h${h}` : undefined;
  const description = parseAndReplaceLink(item.description ?? '');

  return (
    <>
      {!!h && <CustomHeading id={name}>{item.longname}</CustomHeading>}
      {!hideDescription && (
        <>
          {!!item.synonyms_text && (
            <span>
              Synonyms: <code>{item.synonyms_text}</code>
            </span>
          )}
          <div dangerouslySetInnerHTML={{ __html: description }} />
        </>
      )}
      <h4>Syntax</h4>
      <div dangerouslySetInnerHTML={{ __html: item.syntaxHtml }} />
      {item.params && item.params.length > 0 && <h4>Arguments</h4>}
      <ul>
        {item.params?.map(({ name, type, description }, i) => {
          // Check if the param is actually the parameter of an object
          const objParamSeperator = name.indexOf('.');
          const isObjectParam = objParamSeperator !== -1;

          return (
            <li key={i} className={isObjectParam ? 'list-none' : ''}>
              {<span dangerouslySetInnerHTML={{ __html: item.paramsHtml[i] }} className={"inline"} />}{' '}
              {description ? <> - {removeHtmlTags(description)}</> : ''}
            </li>
          );
        })}
      </ul>
      {item.returns && (
        <>
          <h4>Returns</h4>
          <dl>
            <dt>{<span dangerouslySetInnerHTML={{ __html: item.returnsHtml }} className={"inline"} />}</dt>
            <dd>
              {item.returns
                .map((returnValue) => {
                  const description = returnValue.description ? removeHtmlTags(returnValue.description) : '';
                  return `${description}`;
                })
                .join(' ')}
            </dd>
          </dl>
        </>
      )}

      {item.examples?.length ? (
        <>
          <h4>Examples</h4>
          <div className="space-y-2">
            {item.examples?.map((example, k) => {
              const key = `${item.longname}_example_${k}`;
              return hideMiniRepl ? (
                <div dangerouslySetInnerHTML={{ __html: item.examplesHtml[k] }}></div>
              ) : (
                <MiniRepl tune={example} key={key} {...{ punchcard, canvasHeight }} />
              );
            })}
          </div>
        </>
      ) : (
        <div />
      )}
    </>
  );
}

/**
 * Replaces the jsDocs link with something else.
 * @param {string} string
 * @param {(name:string,longname: string) => string} [replaceWith]
 */
export const parseAndReplaceLink = (string, replaceWith) => {
  const jsDocsLinkRegex = /\{@link ([a-zA-Z\.#]+)\}/g;
  const fun = replaceWith ?? ((name, longname) => `<a target="_blank" href="/reference#${longname}">${name}</a>`);

  return string.replaceAll(jsDocsLinkRegex, (_, longname) => {
    const name = [...longname.matchAll(/[a-zA-Z]*[\.#]?([a-zA-Z]+)/g)].at(0)?.at(1); //take the string after . or #
    return fun(name ?? longname, longname);
  });
};

const removeHtmlTags = (string) => string.replace(/(<([^>]+)>)/gi, '');

const typeToString = (type) =>
  type
    ?.names
    ?.map(name => name === "*" ? "any" : name)
    ?.join(" | ")
const paramToString = (name, optional, type) => `${name}${optional ? "?" : ""}:${type}`
const paramsToStrings = (params) => {
  const paramToType = new Map()

  params.forEach((param, index) => {
    const objectParamSeperator = param.name.indexOf(".")
    const isObjectParam = objectParamSeperator !== -1
    const type = typeToString(param.type)
    const optional = param.optional ?? false
    if (isObjectParam) {
      const objectName = param.name.substring(0, objectParamSeperator)
      const paramName = param.name.substring(objectParamSeperator + 1)
      const paramObject = paramToType.get(objectName)
      paramObject.parameters.push({
        name: paramName,
        type: type,
        optional: optional
      })
    } else {
      paramToType.set(
        param.name,
        {
          type: type,
          index: index,
          optional: optional,
          parameters: []
        }
      )
    }
  })

  return [...paramToType]
    .sort(([_, { index }]) => index)
    .map(([name, param]) => {

      const type = param.type === "Object"
        ? `{${param.parameters.map((p) => paramToString(p.name, p.optional, p.type)).join(", ")}}`
        : param.type

      return paramToString(name, param.optional, type)
    }
    )
    ?? []
}