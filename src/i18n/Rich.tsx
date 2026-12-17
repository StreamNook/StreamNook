// Renders a translated message that marks words with simple tags (<b>…</b>, <kbd>…</kbd>, <br/>), so a sentence keeps its
// word order in every language while parts of it are still styled or interactive. Arguments are put in after the tags
// are read, so a stream title or a username containing "<b>" shows as plain text.
import { Fragment, type ReactNode } from 'react';
import { useT, type TranslateArgs } from './index';

export type RichTags = Record<string, (content: ReactNode) => ReactNode>;

const TOKEN = /<([a-zA-Z][\w-]*)>([\s\S]*?)<\/\1>|<br\s*\/?>/g;
const SLOT = /\u0001(\d+)\u0001/g;

function withArgs(text: string, values: string[]): ReactNode {
  if (!text.includes('\u0001')) return text;
  return text.replace(SLOT, (_, index: string) => values[Number(index)] ?? '');
}

function richNodes(message: string, tags: RichTags, values: string[]): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of message.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(withArgs(message.slice(last, start), values));
    if (match[1] === undefined) {
      nodes.push(<br key={`br-${index}`} />);
    } else {
      const render = tags[match[1]];
      const inner = withArgs(match[2], values);
      nodes.push(<Fragment key={`${match[1]}-${index}`}>{render ? render(inner) : inner}</Fragment>);
    }
    last = start + match[0].length;
    index += 1;
  }
  if (last < message.length) nodes.push(withArgs(message.slice(last), values));
  return nodes;
}

export function Rich({ id, args, tags = {} }: { id: string; args?: TranslateArgs; tags?: RichTags }) {
  const t = useT();
  const values: string[] = [];
  const slotted: TranslateArgs = {};
  for (const [name, value] of Object.entries(args ?? {})) {
    if (typeof value === 'string') {
      slotted[name] = `\u0001${values.length}\u0001`;
      values.push(value);
    } else {
      slotted[name] = value;
    }
  }
  return <>{richNodes(t(id, slotted), tags, values)}</>;
}
