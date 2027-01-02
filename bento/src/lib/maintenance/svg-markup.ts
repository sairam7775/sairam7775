import type { ReactElement, ReactNode } from "react";

/** React's SVG prop names that aren't the attribute's own. */
const ATTR: Record<string, string> = {
  className: "class",
  fillOpacity: "fill-opacity",
  strokeOpacity: "stroke-opacity",
  strokeWidth: "stroke-width",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeDasharray: "stroke-dasharray",
};

const escapeAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** A small SVG drawn with React elements (the mascot's still, the logo's
 *  mark) as markup, without react-dom/server: the maintenance page is made
 *  in the proxy, which should stay small. Elements and plain attributes
 *  only, which is all those drawings use; `svg-markup.test.ts` compares it
 *  with React's own output. */
export function svgMarkup(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(svgMarkup).join("");
  if (typeof node === "string" || typeof node === "number") return escapeAttr(String(node));
  const el = node as ReactElement<Record<string, unknown>>;
  if (typeof el.type !== "string") throw new Error("svgMarkup draws plain SVG elements only");
  const { children, ...props } = el.props;
  const attrs = Object.entries(props)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${ATTR[k] ?? k}="${escapeAttr(String(v))}"`)
    .join("");
  return `<${el.type}${attrs}>${svgMarkup(children as ReactNode)}</${el.type}>`;
}
